import React, {useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {useThemeColors} from '@/stores/themeStore';
import {calendarApi, type CalendarSyncInfo} from '@/api/features.api';
import {CONFIG} from '@/constants/config';
import {
  cancelPhoneStudyReminder,
  schedulePhoneStudyReminder,
  triggerPhoneStudyNotification,
} from '@/utils/nativeStudyTools';
import {SPACING, RADIUS} from '@/constants/theme';

export function CalendarSyncScreen() {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const {data: syncInfo, isLoading, isError, error, refetch} = useQuery<CalendarSyncInfo>({
    queryKey: ['calendar-sync-info'],
    queryFn: calendarApi.getSyncInfo,
  });

  const [remTitle, setRemTitle] = useState('');
  const [remMinutes, setRemMinutes] = useState('30');
  const [editingRemId, setEditingRemId] = useState<string | null>(null);
  const [editRemTitle, setEditRemTitle] = useState('');
  const [icsInput, setIcsInput] = useState('');
  const [importNote, setImportNote] = useState('');
  const [exportingIcs, setExportingIcs] = useState(false);
  const [busyEvents, setBusyEvents] = useState<
    Array<{summary: string; start: string; end: string; conflict?: string}>
  >([]);

  const clientTz = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  }, []);

  const isLocalBackend = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(CONFIG.BACKEND_URL);

  const showMutationError = (label: string) => (err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Request failed. Please check your connection.';
    Alert.alert(label, msg);
  };

  const updateRemMut = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {title?: string; isEnabled?: boolean};
    }) => calendarApi.updateReminder(id, payload),
    onSuccess: async updated => {
      setEditingRemId(null);
      qc.invalidateQueries({queryKey: ['calendar-sync-info']});
      if (updated.isEnabled === false) {
        await cancelPhoneStudyReminder(updated.id);
      } else if (updated.remindAt) {
        const triggerMs = new Date(updated.remindAt).getTime();
        if (!Number.isNaN(triggerMs) && triggerMs > Date.now()) {
          await schedulePhoneStudyReminder(
            updated.id,
            `Study Reminder: ${updated.title}`,
            `Scheduled study alert (${updated.reminderType || 'CUSTOM'})`,
            triggerMs,
          );
        }
      }
    },
    onError: showMutationError('Update Reminder Failed'),
  });

  const rotateMut = useMutation({
    mutationFn: calendarApi.rotateToken,
    onSuccess: () => qc.invalidateQueries({queryKey: ['calendar-sync-info']}),
    onError: showMutationError('Rotate Token Failed'),
  });

  const createRemMut = useMutation({
    mutationFn: calendarApi.createReminder,
    onSuccess: async created => {
      qc.invalidateQueries({queryKey: ['calendar-sync-info']});
      const targetMs = new Date(created.remindAt).getTime();
      const scheduled = await schedulePhoneStudyReminder(
        created.id,
        `Study Reminder: ${created.title}`,
        `Time for "${created.title}"!`,
        Number.isNaN(targetMs) ? Date.now() + 60000 : targetMs,
      );
      if (scheduled) {
        await triggerPhoneStudyNotification(
          `Reminder Armed: ${created.title}`,
          `Phone notification scheduled for ${new Date(created.remindAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}`,
        );
      } else {
        Alert.alert(
          'Notification Permission Needed',
          'Reminder saved in your account, but phone notifications are disabled for AI Study Planner. Enable notifications in App Settings to receive alerts.',
        );
      }
      setRemTitle('');
    },
    onError: showMutationError('Create Reminder Failed'),
  });

  const deleteRemMut = useMutation({
    mutationFn: calendarApi.deleteReminder,
    onSuccess: async (_res, deletedId) => {
      await cancelPhoneStudyReminder(deletedId);
      qc.invalidateQueries({queryKey: ['calendar-sync-info']});
    },
    onError: showMutationError('Delete Reminder Failed'),
  });

  const importMut = useMutation({
    mutationFn: calendarApi.importExternalIcs,
    onSuccess: rows => {
      setBusyEvents(rows);
      if (!rows.length) {
        setImportNote('No VEVENT blocks detected in that .ics snippet.');
      } else {
        const conflicts = rows.filter(r => Boolean(r.conflict)).length;
        setImportNote(
          conflicts > 0
            ? `Parsed ${rows.length} event(s), ${conflicts} conflict(s) with your active timetable.`
            : `Parsed ${rows.length} event(s) with no timetable conflicts.`,
        );
      }
    },
    onError: showMutationError('Import .ics Failed'),
  });

  const fullFeedUrl = syncInfo?.feedPath
    ? `${CONFIG.BACKEND_URL}${syncInfo.feedPath}${clientTz ? `?tz=${encodeURIComponent(clientTz)}` : ''}`
    : '';

  const subscribeGoogleCalendarFeed = () => {
    if (!fullFeedUrl) return;
    if (isLocalBackend) {
      Alert.alert(
        'Localhost Feed URL',
        'Google Calendar servers cannot subscribe to a http://localhost:8080 feed directly. Use "Quick Add to Google Calendar" or "Export .ics" below, or use the Render cloud URL.',
      );
      return;
    }
    const cidUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(
      fullFeedUrl.replace(/^https?:\/\//i, 'webcal://'),
    )}`;
    Linking.openURL(cidUrl).catch(() => Alert.alert('Unable to open browser'));
  };

  const exportIcsShare = async () => {
    setExportingIcs(true);
    try {
      const icsText = await calendarApi.exportIcsText(clientTz || undefined);
      await Share.share({
        title: 'AI Study Planner (.ics)',
        message: icsText,
      });
    } catch (err) {
      showMutationError('Export .ics Failed')(err);
    } finally {
      setExportingIcs(false);
    }
  };

  const openQuickGoogleEvent = (url: string) => {
    Linking.openURL(url).catch(() => Alert.alert('Unable to open Google Calendar'));
  };

  const sendTestAlert = async () => {
    const ok = await triggerPhoneStudyNotification(
      'AI Study Planner Alert Test',
      'Phone notifications are active for your study sessions & exams!',
    );
    if (!ok) {
      Alert.alert(
        'Notifications Blocked',
        'Please allow notifications for AI Study Planner in Android Settings -> Apps -> Notifications.',
      );
    }
  };

  return (
    <SafeAreaView style={[styles.safe, {backgroundColor: colors.BG_DEEP}]} edges={['top']}>
      <ScreenHeader
        title="Calendar Sync & Reminders"
        subtitle="2-way .ics feed, Google Calendar & phone alerts"
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {isError && (
          <Card style={[styles.card, {borderColor: colors.DANGER, borderWidth: 1}]}>
            <Text style={[styles.rowTitle, {color: colors.DANGER}]}>Failed to load Calendar Sync</Text>
            <Text style={[styles.rowSub, {color: colors.TEXT_SECONDARY, marginTop: 4}]}>
              {error instanceof Error ? error.message : 'Check backend connection and retry.'}
            </Text>
            <TouchableOpacity
              onPress={() => refetch()}
              style={[styles.secBtn, {marginTop: 10, alignSelf: 'flex-start', borderColor: colors.PRIMARY}]}>
              <AppIcon name="refresh-cw" size={14} color={colors.PRIMARY} />
              <Text style={[styles.secTxt, {color: colors.PRIMARY}]}>Retry</Text>
            </TouchableOpacity>
          </Card>
        )}

        <Card style={styles.card}>
          <View style={styles.headRow}>
            <AppIcon name="calendar" size={17} color={colors.PRIMARY} />
            <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>Live .ics Subscription Feed</Text>
          </View>
          {isLoading ? (
            <ActivityIndicator color={colors.PRIMARY} />
          ) : (
            <>
              <Text style={[styles.sub, {color: colors.TEXT_SECONDARY}]}>
                {syncInfo?.activeSlotsCount ?? 0} study slots + {syncInfo?.upcomingExamsCount ?? 0} exam alarms included
                {clientTz ? ` (${clientTz})` : ''}.
              </Text>
              <View style={[styles.urlBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                <Text style={[styles.urlTxt, {color: colors.TEXT_PRIMARY}]} numberOfLines={2}>
                  {fullFeedUrl || 'Feed URL unavailable'}
                </Text>
              </View>
              {isLocalBackend && (
                <Text style={[styles.rowSub, {color: '#F59E0B', marginBottom: 8}]}>
                  Connected to local dev server: use Quick Add or Export .ics below (Google remote URL subscribe requires Render cloud URL).
                </Text>
              )}
              <View style={styles.btnRow}>
                <TouchableOpacity
                  onPress={subscribeGoogleCalendarFeed}
                  style={[styles.primaryBtn, {backgroundColor: colors.PRIMARY}]}>
                  <AppIcon name="external-link" size={15} color="#FFF" />
                  <Text style={styles.primaryTxt}>Subscribe Feed</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={exportIcsShare}
                  disabled={exportingIcs}
                  style={[styles.secBtn, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <AppIcon name="download" size={15} color={colors.PRIMARY} />
                  <Text style={[styles.secTxt, {color: colors.TEXT_PRIMARY}]}>
                    {exportingIcs ? 'Exporting...' : 'Export .ics'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    fullFeedUrl &&
                    Share.share({
                      message: `Subscribe to my AI Study Planner Live Calendar Feed:\n${fullFeedUrl}`,
                    })
                  }
                  style={[styles.secBtn, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <AppIcon name="share-2" size={15} color={colors.PRIMARY} />
                  <Text style={[styles.secTxt, {color: colors.TEXT_PRIMARY}]}>Share URL</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => rotateMut.mutate()}
                  disabled={rotateMut.isPending}
                  style={[styles.secBtn, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <AppIcon name="refresh-cw" size={15} color={colors.TEXT_SECONDARY} />
                  <Text style={[styles.secTxt, {color: colors.TEXT_PRIMARY}]}>Rotate</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </Card>

        <Card style={styles.card}>
          <View style={styles.headRow}>
            <AppIcon name="external-link" size={17} color={colors.PRIMARY} />
            <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>Quick Add to Google Calendar</Text>
          </View>
          {!(syncInfo?.upcomingGoogleEvents?.length) ? (
            <Text style={[styles.sub, {color: colors.TEXT_MUTED, marginBottom: 0}]}>
              Generate a timetable or add upcoming exams to see 1-tap Google Calendar events here.
            </Text>
          ) : (
            (syncInfo?.upcomingGoogleEvents ?? []).map(
              (ev: NonNullable<CalendarSyncInfo['upcomingGoogleEvents']>[number]) => (
                <TouchableOpacity
                key={ev.id}
                onPress={() => openQuickGoogleEvent(ev.googleCalendarUrl)}
                style={[styles.rowItem, {borderColor: colors.BG_BORDER}]}>
                <View style={{flex: 1}}>
                  <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]} numberOfLines={1}>
                    {ev.title}
                  </Text>
                  <Text style={[styles.rowSub, {color: colors.TEXT_MUTED}]}>
                    {ev.type} · {ev.startLabel}
                  </Text>
                </View>
                <Text style={[styles.secTxt, {color: colors.PRIMARY}]}>+ Add</Text>
              </TouchableOpacity>
            ))
          )}
        </Card>

        <Card style={styles.card}>
          <View style={[styles.headRow, {justifyContent: 'space-between'}]}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
              <AppIcon name="bell" size={17} color={colors.PRIMARY} />
              <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>Phone Study Reminders</Text>
            </View>
            <TouchableOpacity
              onPress={sendTestAlert}
              style={[styles.secBtn, {paddingVertical: 5, paddingHorizontal: 10, borderColor: colors.PRIMARY}]}>
              <Text style={[styles.secTxt, {fontSize: 11, color: colors.PRIMARY}]}>Test Alert</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            value={remTitle}
            onChangeText={setRemTitle}
            placeholder="Reminder title (e.g., Revise Calculus Chapter 4)"
            placeholderTextColor={colors.TEXT_MUTED}
            style={[styles.input, {color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
          />
          <View style={styles.inlineRow}>
            <TextInput
              value={remMinutes}
              onChangeText={setRemMinutes}
              keyboardType="numeric"
              placeholder="Mins"
              placeholderTextColor={colors.TEXT_MUTED}
              style={[styles.input, {width: 90, color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
            />
            <TouchableOpacity
              disabled={createRemMut.isPending}
              onPress={() => {
                if (!remTitle.trim()) {
                  Alert.alert('Missing Title', 'Enter a reminder title first.');
                  return;
                }
                const parsedMins = parseInt(remMinutes.trim(), 10);
                const mins = Number.isFinite(parsedMins) && parsedMins > 0 ? parsedMins : 30;
                const remindAt = new Date(Date.now() + mins * 60000).toISOString();
                createRemMut.mutate({
                  title: remTitle.trim(),
                  reminderType: 'STUDY_SESSION',
                  remindAt,
                  leadMinutes: mins,
                });
              }}
              style={[styles.primaryBtn, {backgroundColor: colors.PRIMARY, flex: 1, justifyContent: 'center'}]}>
              <AppIcon name="plus" size={15} color="#FFF" />
              <Text style={styles.primaryTxt}>
                {createRemMut.isPending ? 'Saving...' : 'Schedule Reminder'}
              </Text>
            </TouchableOpacity>
          </View>

          {(syncInfo?.reminders ?? []).map((r: CalendarSyncInfo['reminders'][number], rIdx: number) => (
            <View key={r.id || `rem-${rIdx}`} style={[styles.rowItem, {borderColor: colors.BG_BORDER}]}>
              {editingRemId === r.id ? (
                <View style={{flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8}}>
                  <TextInput
                    value={editRemTitle}
                    onChangeText={setEditRemTitle}
                    style={[styles.input, {flex: 1, marginBottom: 0, paddingVertical: 6, color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
                  />
                  <TouchableOpacity
                    onPress={() => editRemTitle.trim() && updateRemMut.mutate({id: r.id, payload: {title: editRemTitle.trim()}})}
                    style={[styles.primaryBtn, {backgroundColor: colors.PRIMARY, paddingVertical: 7, paddingHorizontal: 12}]}>
                    <Text style={styles.primaryTxt}>Save</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setEditingRemId(null)}>
                    <AppIcon name="x" size={16} color={colors.TEXT_MUTED} />
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <View style={{flex: 1}}>
                    <Text
                      style={[
                        styles.rowTitle,
                        {color: r.isEnabled === false ? colors.TEXT_MUTED : colors.TEXT_PRIMARY},
                      ]}>
                      {r.title} {r.isEnabled === false ? '(Paused)' : ''}
                    </Text>
                    <Text style={[styles.rowSub, {color: colors.TEXT_MUTED}]}>
                      {new Date(r.remindAt).toLocaleString()} · {r.reminderType}
                    </Text>
                  </View>
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                    <TouchableOpacity
                      onPress={() => updateRemMut.mutate({id: r.id, payload: {isEnabled: r.isEnabled === false}})}>
                      <AppIcon
                        name={r.isEnabled === false ? 'play' : 'pause'}
                        size={16}
                        color={colors.PRIMARY}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingRemId(r.id);
                        setEditRemTitle(r.title);
                      }}>
                      <AppIcon name="edit-2" size={15} color={colors.PRIMARY} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deleteRemMut.mutate(r.id)}>
                      <AppIcon name="trash-2" size={16} color={colors.DANGER} />
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          ))}
        </Card>

        <Card style={styles.card}>
          <View style={styles.headRow}>
            <AppIcon name="upload-cloud" size={17} color={colors.PRIMARY} />
            <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>2-Way .ics Busy-Slot Import</Text>
          </View>
          <TextInput
            value={icsInput}
            onChangeText={setIcsInput}
            multiline
            numberOfLines={4}
            placeholder="Paste exported Google/Apple .ics VEVENT lines to detect conflicts..."
            placeholderTextColor={colors.TEXT_MUTED}
            style={[styles.input, {minHeight: 88, textAlignVertical: 'top', color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
          />
          <TouchableOpacity
            disabled={importMut.isPending}
            onPress={() => icsInput.trim() && importMut.mutate(icsInput)}
            style={[styles.secBtn, {marginTop: 10, alignSelf: 'flex-start', backgroundColor: colors.PRIMARY + '1F', borderColor: colors.PRIMARY}]}>
            <AppIcon name="check-circle" size={15} color={colors.PRIMARY} />
            <Text style={[styles.secTxt, {color: colors.PRIMARY}]}>
              {importMut.isPending ? 'Checking...' : 'Check Busy Conflicts'}
            </Text>
          </TouchableOpacity>
          {Boolean(importNote) && (
            <Text style={[styles.rowSub, {color: colors.PRIMARY, marginTop: 8, fontWeight: '600'}]}>
              {importNote}
            </Text>
          )}
          {busyEvents.map((ev, i) => (
            <View key={`${ev.summary}-${i}`} style={[styles.rowItem, {borderColor: colors.BG_BORDER}]}>
              <View style={{flex: 1}}>
                <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>{ev.summary}</Text>
                <Text style={[styles.rowSub, {color: colors.TEXT_MUTED}]}>
                  {ev.start}{ev.end ? ` - ${ev.end}` : ''}
                </Text>
                {Boolean(ev.conflict) && (
                  <Text style={[styles.rowSub, {color: '#F59E0B', fontWeight: '700'}]}>
                    {ev.conflict}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1},
  content: {padding: SPACING.MD, gap: SPACING.MD, paddingBottom: 40},
  card: {padding: SPACING.MD},
  headRow: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8},
  title: {fontSize: 15, fontWeight: '700'},
  sub: {fontSize: 12, marginBottom: 10},
  urlBox: {padding: 10, borderRadius: RADIUS.MD, borderWidth: 1, marginBottom: 10},
  urlTxt: {fontSize: 11, fontFamily: 'monospace'},
  btnRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  primaryBtn: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: RADIUS.FULL},
  primaryTxt: {color: '#FFF', fontSize: 12, fontWeight: '700'},
  secBtn: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: RADIUS.FULL, borderWidth: 1},
  secTxt: {fontSize: 12, fontWeight: '700'},
  input: {borderWidth: 1, borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 8},
  inlineRow: {flexDirection: 'row', gap: 8, alignItems: 'center'},
  rowItem: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, gap: 10},
  rowTitle: {fontSize: 13, fontWeight: '700'},
  rowSub: {fontSize: 11, marginTop: 2},
});
