import React, {useState, useMemo, useEffect} from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  Share,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {format, parseISO} from 'date-fns';
import {
  useActiveTimetable,
  useToggleSlot,
  useAdaptTimetable,
  useArchiveTimetable,
  useTimetableHistory,
} from '@/hooks/useTimetable';
import {moveStudySession, exportTimetableIcs} from '@/api/timetable.api';
import {getErrorMessage} from '@/utils/errorHandler';
import {useProfile, useSubjects} from '@/hooks/useStudent';
import {useAuthStore} from '@/stores/authStore';
import {useThemeColors} from '@/stores/themeStore';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {FONTS} from '@/constants/typography';
import {DaySelector, DaySelectorItem} from '@/components/timetable/DaySelector';
import {SlotCard} from '@/components/timetable/SlotCard';
import {MobileSlotDetailModal} from '@/components/timetable/MobileSlotDetailModal';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {EmptyState} from '@/components/common/EmptyState';
import {ErrorState} from '@/components/common/ErrorState';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {SmokedGlassSurface} from '@/components/common/SmokedGlassSurface';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {SPACING, RADIUS} from '@/constants/theme';
import {
  getTodayDayOfWeek,
  getDayLabel,
  getDayShort,
  computeDayStudyCapacityMobile,
  formatHoursAndMinutes,
  formatDate,
  formatTimeRange,
} from '@/utils/dateUtils';
import type {
  SlotResponse,
  TimetableResponse,
  AdaptationResponse,
} from '@/types/timetable.types';
import type {SubjectResponse} from '@/types/student.types';

export function TimetableScreen() {
  const navigation = useNavigation<any>();
  const colors = useThemeColors();
  const storedStudent = useAuthStore(s => s.student);
  const {data: profile} = useProfile();
  const student = profile ?? storedStudent;
  const todayIndex = getTodayDayOfWeek();
  const [now,setNow] = useState(()=>new Date());
  useEffect(()=>{
    const id=setInterval(()=>setNow(new Date()),30000);
    return ()=>clearInterval(id);
  },[]);
  const todayIso = format(now, 'yyyy-MM-dd');

  const [viewMode, setViewMode] = useState<'plan' | 'history'>('plan');
  const [isMenuVisible, setIsMenuVisible] = useState<boolean>(false);
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [selectedDateIso, setSelectedDateIso] = useState<string>(todayIso);
  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(0);
  const [hasUserSelectedWeek, setHasUserSelectedWeek] = useState<boolean>(false);
  const [selectedSlot, setSelectedSlot] = useState<SlotResponse | null>(null);
  const [viewingArchivedPlan, setViewingArchivedPlan] =
    useState<TimetableResponse | null>(null);
  const [adaptationResult, setAdaptationResult] =
    useState<AdaptationResponse | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const {
    data: timetable,
    isLoading,
    error,
    refetch,
  } = useActiveTimetable();

  const {data: archivedTimetables = []} = useTimetableHistory();
  const {data: subjects = []} = useSubjects();

  const {
    mutate: toggleSlot,
    isPending: isToggling,
    variables: togglingSlotId,
  } = useToggleSlot();
  const {mutate: adaptTimetable, isPending: isAdapting} = useAdaptTimetable();
  const {mutate: archiveTimetable, isPending: isArchiving} =
    useArchiveTimetable();

  const hasActiveTimetable = Boolean(
    timetable &&
      timetable.isActive !== false &&
      timetable.slots &&
      timetable.slots.length > 0,
  );

  const slots = useMemo(() => timetable?.slots ?? [], [timetable?.slots]);

  const calendarDays = useMemo(() => {
    if (!slots.length) return [];
    const dateSet = new Set<string>();
    slots.forEach((s: SlotResponse) => {
      if (s.date) {
        dateSet.add(s.date.split('T')[0]);
      }
    });

    const sorted = Array.from(dateSet).sort();
    if (sorted.length === 0 && timetable?.weekStartDate) {
      const start = parseISO(timetable.weekStartDate);
      return Array.from({length: 7}, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return format(d, 'yyyy-MM-dd');
      });
    }

    if (sorted.length > 0) {
      const first = parseISO(sorted[0]);
      const last = parseISO(sorted[sorted.length - 1]);
      const totalDays = Math.max(
        1,
        Math.round((last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24)) +
          1,
      );
      const contiguous: string[] = [];
      for (let i = 0; i < totalDays; i++) {
        const curr = new Date(first);
        curr.setDate(first.getDate() + i);
        contiguous.push(format(curr, 'yyyy-MM-dd'));
      }
      return contiguous;
    }
    return sorted;
  }, [slots, timetable?.weekStartDate]);

  const weeks = useMemo(() => {
    if (!calendarDays.length) return [];
    const chunks: DaySelectorItem[][] = [];
    for (let i = 0; i < calendarDays.length; i += 7) {
      const daySlice = calendarDays.slice(i, i + 7);
      const weekItems: DaySelectorItem[] = daySlice.map(dateStr => {
        const d = parseISO(dateStr);
        const jsDay = d.getDay();
        const dayIdx = jsDay === 0 ? 6 : jsDay - 1;
        const hasSlotForDay = slots.some(
          (s: SlotResponse) => s.date && s.date.split('T')[0] === dateStr,
        );
        return {
          dayIndex: dayIdx,
          dateIso: dateStr,
          dayShort: getDayShort(dayIdx),
          dayNum: d.getDate(),
          isToday: dateStr === todayIso,
          hasSlots: hasSlotForDay,
        };
      });
      chunks.push(weekItems);
    }
    return chunks;
  }, [calendarDays, slots, todayIso]);

  const activeWeekIndex = useMemo(() => {
    if (!weeks.length) return 0;
    const idx = weeks.findIndex(w => w.some(item => item.dateIso === todayIso));
    return idx >= 0 ? idx : 0;
  }, [weeks, todayIso]);

  useEffect(() => {
    if (!hasUserSelectedWeek && weeks.length > 0) {
      setSelectedWeekIndex(activeWeekIndex);
      const selected =
        weeks[activeWeekIndex].find(d => d.dateIso === todayIso) ??
        weeks[activeWeekIndex][0];
      setSelectedDateIso(selected.dateIso || todayIso);
      setSelectedDay(selected.dayIndex);
    }
  }, [activeWeekIndex, weeks, hasUserSelectedWeek, todayIso]);

  const currentWeekItems = weeks[selectedWeekIndex] || [];

  const activeDays: number[] = Array.from(
    new Set(slots.map((s: SlotResponse) => s.dayOfWeek)),
  );

  const daySlots: SlotResponse[] = slots
    .filter((s: SlotResponse) => {
      if (selectedDateIso && s.date) {
        return s.date.split('T')[0] === selectedDateIso;
      }
      return s.dayOfWeek === selectedDay;
    })
    .sort((a: SlotResponse, b: SlotResponse) =>
      a.startTime.localeCompare(b.startTime),
    );

  const [moving,setMoving]=useState<SlotResponse|null>(null);
  const [destination,setDestination]=useState('');
  const [clock,setClock]=useState('');
  const [saving,setSaving]=useState(false);
  async function commitMove(){
    if(!moving||saving)return;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(destination)||isNaN(parseISO(destination).getTime())||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)){
      Alert.alert('Check date and time','Enter a date like 2027-03-15 and a 24-hour time like 17:30.');return;
    }
    setSaving(true);
    try{
      await moveStudySession(moving.id,destination,clock);
      await refetch();
      const first=calendarDays[0];
      const base=first&&first<destination?first:destination;
      const dayIndex=Math.round((Date.parse(destination)-Date.parse(base))/86400000);
      setSelectedWeekIndex(Math.floor(dayIndex/7));
      handleSelectDay((parseISO(destination).getDay()+6)%7,destination);
      setMoving(null);
      Alert.alert('Session moved',destination+' at '+clock);
    }catch(e){Alert.alert('Could not move session',getErrorMessage(e))}
    finally{setSaving(false)}
  }
  const completedCount = daySlots.filter(
    (s: SlotResponse) => s.isCompleted,
  ).length;

  const pastSlots = useMemo(() => {
    return slots
      .filter((s: SlotResponse) => {
        if (!s.date) return false;
        return s.date.split('T')[0] < todayIso;
      })
      .sort((a: SlotResponse, b: SlotResponse) =>
        (a.date || '').localeCompare(b.date || ''),
      );
  }, [slots, todayIso]);

  const pastCompletedSlots = useMemo(() => {
    return pastSlots.filter(
      (s: SlotResponse) => s.isCompleted || s.status === 'completed',
    );
  }, [pastSlots]);

  const pastMissedSlots = useMemo(() => {
    return pastSlots.filter(
      (s: SlotResponse) => !s.isCompleted && s.status !== 'completed',
    );
  }, [pastSlots]);

  const configuredHours = student?.availableHoursPerDay ?? 2;
  const studyPeriod = calcStudyPeriod(
    student?.preferredStudyTime,
    configuredHours,
  );
  const capacityStats = computeDayStudyCapacityMobile(
    configuredHours,
    daySlots,
  );

  const jumpToWeek = (weekIdx: number) => {
    if (weekIdx < 0 || weekIdx >= weeks.length) return;
    setHasUserSelectedWeek(true);
    setSelectedWeekIndex(weekIdx);
    const preferred =
      weeks[weekIdx].find(d => d.dateIso === todayIso) ?? weeks[weekIdx][0];
    if (preferred) {
      setSelectedDay(preferred.dayIndex);
      setSelectedDateIso(preferred.dateIso || todayIso);
    }
  };

  const handleSelectDay = (day: number, dateIso?: string) => {
    setHasUserSelectedWeek(true);
    setSelectedDay(day);
    if (dateIso) {
      setSelectedDateIso(dateIso);
    }
  };

  const handleSlotToggle = (slot: SlotResponse) => {
    if (!slot.isCompleted && slot.evidenceStatus !== 'APPROVED') {
      setSelectedSlot(slot);
      return;
    }
    toggleSlot(slot.id, {
      onError: (err: any) =>
        Alert.alert('Could not update session', getErrorMessage(err)),
    });
  };

  const handleReplan = () => {
    const promptMsg =
      pastMissedSlots.length > 0
        ? `Rebuild upcoming sessions and fit ${pastMissedSlots.length} missed session${pastMissedSlots.length === 1 ? '' : 's'} into your ${studyPeriod.label} window before exams?`
        : `Re-optimize your upcoming sessions within your configured ${studyPeriod.label} window?`;

    Alert.alert('Re-plan with Adaptive AI', promptMsg, [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Re-plan',
        onPress: () => {
          adaptTimetable(
            pastMissedSlots.length > 0 ? 'MISSED_SESSIONS' : 'MANUAL',
            {
              onSuccess: (res: AdaptationResponse) => {
                setAdaptationResult(res);
                setHasUserSelectedWeek(false);
              },
              onError: (err: any) => {
                Alert.alert('Error', getErrorMessage(err));
              },
            },
          );
        },
      },
    ]);
  };

  const handleDeleteCurrentTimetable = () => {
    Alert.alert(
      'Archive current timetable?',
      'Your current active study plan will be moved to History. Completed sessions and verified proof remain preserved.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Archive Timetable',
          style: 'destructive',
          onPress: () => {
            archiveTimetable(undefined, {
              onSuccess: () => {
                setAdaptationResult(null);
                Alert.alert(
                  'Timetable Archived',
                  'Active study timetable moved to History.',
                );
              },
              onError: (err: any) => {
                Alert.alert('Error', getErrorMessage(err));
              },
            });
          },
        },
      ],
    );
  };

  const handleGenerate = () => {
    const activeSubjects = subjects.filter(
      (s: SubjectResponse) => !s.isCompleted,
    );
    if (activeSubjects.length === 0) {
      Alert.alert(
        'No Subjects Found',
        'Please add at least one subject before generating your AI timetable.',
        [
          {text: 'Cancel', style: 'cancel'},
          {
            text: 'Go to Subjects',
            onPress: () => navigation.navigate('Home', {screen: 'Subjects'}),
          },
        ],
      );
      return;
    }
    navigation.navigate('TimetableGenerate');
  };

  const handleExportIcs = async () => {
    setIsExporting(true);
    try {
      const ics = await exportTimetableIcs();
      await Share.share({
        title: timetable?.title || 'AI Study Planner Schedule (.ics)',
        message: ics,
      });
    } catch (err: any) {
      Alert.alert('Export Failed', getErrorMessage(err));
    } finally {
      setIsExporting(false);
    }
  };

  if (isAdapting || isArchiving) {
    return (
      <LoadingSpinner
        fullScreen
        message={
          isAdapting
            ? 'Adjusting your upcoming study sessions…'
            : 'Archiving active timetable…'
        }
      />
    );
  }
  if (isLoading) {
    return <LoadingSpinner fullScreen message="Loading timetable…" />;
  }

  if (error && !timetable && archivedTimetables.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="My Timetable"
        subtitle={
          viewMode === 'history'
            ? 'Preserved archive of past sessions & plans'
            : 'Adaptive material-driven study schedule'
        }
        rightElement={
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
            <TouchableOpacity
              style={[
                styles.menuTrigger,
                {
                  backgroundColor: colors.PRIMARY + '1F',
                  borderColor: colors.PRIMARY,
                },
              ]}
              onPress={() => navigation.navigate('CalendarSync')}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityLabel="Calendar Sync and Reminders"
              accessibilityRole="button">
              <AppIcon name="calendar" size={18} color={colors.PRIMARY} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.menuTrigger,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}
              onPress={() => setIsMenuVisible(true)}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}
              accessibilityLabel="Timetable actions"
              accessibilityRole="button">
              <AppIcon
                name="more-vertical"
                size={18}
                color={colors.TEXT_PRIMARY}
              />
            </TouchableOpacity>
          </View>
        }
      />

      {viewMode === 'plan' &&
        (!hasActiveTimetable ? (
          <View style={styles.emptyPlanWrap}>
            <EmptyState
              icon="calendar"
              title="No active timetable yet"
              subtitle="Build a schedule driven by your uploaded materials, upcoming exams, and daily study preferences."
              actionLabel="Generate AI Timetable"
              onAction={handleGenerate}
            />
          </View>
        ) : (
          <View style={{flex: 1}}>
            {/* Primary Action Strip */}
            <View style={styles.actionStrip}>
              <TouchableOpacity
                style={[
                  styles.actionChipPrimary,
                  {backgroundColor: colors.PRIMARY},
                ]}
                onPress={handleReplan}
                activeOpacity={0.85}>
                <AppIcon name="zap" size={14} color={colors.TEXT_INVERSE} />
                <Text
                  style={[
                    styles.actionChipPrimaryText,
                    {color: colors.TEXT_INVERSE},
                  ]}>
                  Adapt & Re-plan
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.actionChipSecondary,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}
                onPress={handleGenerate}
                activeOpacity={0.85}>
                <AppIcon name="sliders" size={14} color={colors.PRIMARY} />
                <Text
                  style={[
                    styles.actionChipSecondaryText,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  New Plan
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.actionChipIcon,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}
                onPress={handleExportIcs}
                disabled={isExporting}
                activeOpacity={0.85}
                accessibilityLabel="Export ICS calendar">
                <AppIcon name="download" size={15} color={colors.TEXT_SECONDARY} />
              </TouchableOpacity>
            </View>

            {/* Inline Adaptation Explanation Banner */}
            {adaptationResult && (
              <View
                style={[
                  styles.adaptCard,
                  {
                    backgroundColor: colors.PRIMARY + '14',
                    borderColor: colors.PRIMARY + '44',
                  },
                ]}>
                <View style={styles.adaptHeader}>
                  <View style={styles.adaptTitleRow}>
                    <AppIcon name="refresh-cw" size={14} color={colors.PRIMARY} />
                    <Text style={[styles.adaptTitle, {color: colors.PRIMARY}]}>
                      Schedule Adapted
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setAdaptationResult(null)}
                    hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                    <AppIcon name="x" size={14} color={colors.TEXT_MUTED} />
                  </TouchableOpacity>
                </View>
                {adaptationResult.summary ? (
                  <Text
                    style={[styles.adaptSummary, {color: colors.TEXT_PRIMARY}]}>
                    {adaptationResult.summary}
                  </Text>
                ) : null}
                <View style={styles.adaptMetricsRow}>
                  {typeof adaptationResult.missedSessionsRescheduled ===
                    'number' && (
                    <Text
                      style={[
                        styles.adaptMetricPill,
                        {
                          color: colors.WARNING,
                          backgroundColor: colors.WARNING + '1C',
                        },
                      ]}>
                      {adaptationResult.missedSessionsRescheduled} Catch-up
                    </Text>
                  )}
                  {typeof adaptationResult.slotsCreated === 'number' && (
                    <Text
                      style={[
                        styles.adaptMetricPill,
                        {
                          color: colors.PRIMARY,
                          backgroundColor: colors.PRIMARY + '1C',
                        },
                      ]}>
                      {adaptationResult.slotsCreated} New Slots
                    </Text>
                  )}
                  {typeof adaptationResult.slotsPreserved === 'number' && (
                    <Text
                      style={[
                        styles.adaptMetricPill,
                        {
                          color: colors.SUCCESS,
                          backgroundColor: colors.SUCCESS + '1C',
                        },
                      ]}>
                      {adaptationResult.slotsPreserved} Preserved
                    </Text>
                  )}
                </View>
                {adaptationResult.changes &&
                  adaptationResult.changes.slice(0, 3).map((change, idx) => (
                    <Text
                      key={idx}
                      style={[styles.adaptChangeLine, {color: colors.TEXT_SECONDARY}]}>
                      • {change}
                    </Text>
                  ))}
              </View>
            )}

            {/* Missed Sessions Urgent Alert Banner */}
            {pastMissedSlots.length > 0 && (
              <View
                style={[
                  styles.missedAlertBanner,
                  {
                    backgroundColor: colors.DANGER + '14',
                    borderColor: colors.DANGER + '44',
                    borderLeftColor: colors.DANGER,
                  },
                ]}>
                <View style={styles.missedAlertTop}>
                  <AppIcon
                    name="alert-circle"
                    size={15}
                    color={colors.DANGER}
                  />
                  <Text
                    style={[styles.missedAlertTitle, {color: colors.DANGER}]}>
                    {pastMissedSlots.length} Missed Session
                    {pastMissedSlots.length === 1 ? '' : 's'} from Past Days
                  </Text>
                </View>
                <Text
                  style={[
                    styles.missedAlertSubtitle,
                    {color: colors.TEXT_SECONDARY},
                  ]}>
                  Incomplete work is preserved and ready to be scheduled into
                  your next available study window.
                </Text>
                <View style={styles.missedAlertActions}>
                  <TouchableOpacity
                    style={[
                      styles.missedViewBtn,
                      {
                        backgroundColor: colors.BG_SURFACE,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}
                    onPress={() => setViewMode('history')}
                    activeOpacity={0.8}>
                    <Text
                      style={[
                        styles.missedViewBtnText,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      View History ({pastMissedSlots.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.missedReplanBtn,
                      {backgroundColor: colors.DANGER},
                    ]}
                    onPress={handleReplan}
                    activeOpacity={0.8}>
                    <Text
                      style={[
                        styles.missedReplanBtnText,
                        {color: colors.TEXT_INVERSE},
                      ]}>
                      Reschedule with AI
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Multi-Week Pager + Quick Jump */}
            {weeks.length > 1 && (
              <View style={styles.weekNavSection}>
                <View style={styles.weekPagerRow}>
                  <TouchableOpacity
                    disabled={selectedWeekIndex === 0}
                    onPress={() => jumpToWeek(selectedWeekIndex - 1)}
                    style={[
                      styles.weekPagerBtn,
                      {
                        backgroundColor: colors.BG_SURFACE,
                        borderColor: colors.BG_BORDER,
                      },
                      selectedWeekIndex === 0 && styles.weekPagerBtnDisabled,
                    ]}>
                    <AppIcon
                      name="chevron-left"
                      size={14}
                      color={colors.TEXT_PRIMARY}
                    />
                  </TouchableOpacity>

                  <Text
                    style={[styles.weekPagerTitle, {color: colors.PRIMARY}]}>
                    Week {selectedWeekIndex + 1} of {weeks.length}
                  </Text>

                  <TouchableOpacity
                    disabled={selectedWeekIndex === weeks.length - 1}
                    onPress={() => jumpToWeek(selectedWeekIndex + 1)}
                    style={[
                      styles.weekPagerBtn,
                      {
                        backgroundColor: colors.BG_SURFACE,
                        borderColor: colors.BG_BORDER,
                      },
                      selectedWeekIndex === weeks.length - 1 &&
                        styles.weekPagerBtnDisabled,
                    ]}>
                    <AppIcon
                      name="chevron-right"
                      size={14}
                      color={colors.TEXT_PRIMARY}
                    />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.weekJumpScroll}>
                  <TouchableOpacity
                    onPress={() => jumpToWeek(activeWeekIndex)}
                    style={[
                      styles.weekJumpChip,
                      {
                        backgroundColor:
                          selectedWeekIndex === activeWeekIndex
                            ? colors.PRIMARY
                            : colors.BG_SURFACE,
                        borderColor:
                          selectedWeekIndex === activeWeekIndex
                            ? colors.PRIMARY
                            : colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.weekJumpText,
                        {
                          color:
                            selectedWeekIndex === activeWeekIndex
                              ? colors.TEXT_INVERSE
                              : colors.TEXT_SECONDARY,
                        },
                      ]}>
                      Today's Week
                    </Text>
                  </TouchableOpacity>
                  {weeks.map((_, idx) => (
                    <TouchableOpacity
                      key={idx}
                      onPress={() => jumpToWeek(idx)}
                      style={[
                        styles.weekJumpChip,
                        {
                          backgroundColor:
                            selectedWeekIndex === idx
                              ? colors.PRIMARY
                              : colors.BG_SURFACE,
                          borderColor:
                            selectedWeekIndex === idx
                              ? colors.PRIMARY
                              : colors.BG_BORDER,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.weekJumpText,
                          {
                            color:
                              selectedWeekIndex === idx
                                ? colors.TEXT_INVERSE
                                : colors.TEXT_SECONDARY,
                          },
                        ]}>
                        Wk {idx + 1}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Day selector */}
            <DaySelector
              selectedDay={selectedDay}
              selectedDateIso={selectedDateIso}
              onSelectDay={handleSelectDay}
              activeDays={activeDays}
              dayItems={
                currentWeekItems.length > 0 ? currentWeekItems : undefined
              }
            />

            {/* Daily Study Capacity & Configured Preference Window Card */}
            {timetable && (
              <View
                style={[
                  styles.capacityCard,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <View style={styles.capacityTopRow}>
                  <View style={styles.capacityTitleGroup}>
                    <AppIcon name="clock" size={13} color={colors.PRIMARY} />
                    <Text
                      style={[
                        styles.capacityTitle,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {studyPeriod.label}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('Settings')}
                    style={[
                      styles.prefsBadge,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <AppIcon
                      name="settings"
                      size={11}
                      color={colors.PRIMARY}
                    />
                    <Text
                      style={[styles.prefsBadgeText, {color: colors.PRIMARY}]}>
                      {configuredHours}h/day Prefs
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.capacityStatsGrid}>
                  <View
                    style={[
                      styles.capacityStatItem,
                      {
                        backgroundColor: colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.capacityStatLabel,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      Target
                    </Text>
                    <Text
                      style={[
                        styles.capacityStatValue,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {capacityStats.capacityFormatted}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.capacityStatItem,
                      {
                        borderColor: colors.PRIMARY + '55',
                        backgroundColor: colors.PRIMARY + '12',
                      },
                    ]}>
                    <Text
                      style={[
                        styles.capacityStatLabel,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      Scheduled
                    </Text>
                    <Text
                      style={[
                        styles.capacityStatValue,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {capacityStats.scheduledFormatted}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.capacityStatItem,
                      {
                        backgroundColor: capacityStats.isOverAllocated
                          ? colors.DANGER + '12'
                          : colors.BG_ELEVATED,
                        borderColor: capacityStats.isOverAllocated
                          ? colors.DANGER + '55'
                          : colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.capacityStatLabel,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      {capacityStats.isOverAllocated ? 'Over' : 'Remaining'}
                    </Text>
                    <Text
                      style={[
                        styles.capacityStatValue,
                        {
                          color: capacityStats.isOverAllocated
                            ? colors.DANGER
                            : colors.TEXT_PRIMARY,
                        },
                      ]}>
                      {capacityStats.isOverAllocated
                        ? `+${formatHoursAndMinutes(capacityStats.scheduledMinutes - capacityStats.capacityMinutes)}`
                        : capacityStats.remainingFormatted}
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.capacityTrack,
                    {backgroundColor: colors.BG_ELEVATED},
                  ]}>
                  <View
                    style={[
                      styles.capacityFill,
                      {
                        backgroundColor: capacityStats.isOverAllocated
                          ? colors.DANGER
                          : colors.PRIMARY,
                        width: `${Math.min(100, capacityStats.utilizationPercent)}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            )}

            {/* Day Header + Completion Badge */}
            <View style={styles.dayHeader}>
              <Text style={[styles.dayTitle, {color: colors.TEXT_PRIMARY}]}>
                {getDayLabel(selectedDay)}
                {selectedDateIso ? ` · ${formatDate(selectedDateIso)}` : ''}
                {selectedDateIso === todayIso ? ' · Now '+format(now,'h:mm a') : ''}
              </Text>
              {daySlots.length > 0 && (
                <View
                  style={[
                    styles.progressBadge,
                    {backgroundColor: colors.PRIMARY + '22'},
                  ]}>
                  <Text
                    style={[styles.progressText, {color: colors.PRIMARY}]}>
                    {completedCount}/{daySlots.length} done
                  </Text>
                </View>
              )}
            </View>

            {daySlots.length === 0 ? (
              <View style={styles.emptyDay}>
                <Card>
                  <Text
                    style={[
                      styles.emptyDayText,
                      {color: colors.TEXT_SECONDARY},
                    ]}>
                    No sessions scheduled for {getDayLabel(selectedDay)}.
                  </Text>
                </Card>
              </View>
            ) : (
              <FlatList
                data={daySlots}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.list}
                ListHeaderComponent={daySlots.some((slot,i)=>i>0&&slot.startTime<daySlots[i-1].endTime)?<Text style={{color:colors.WARNING,padding:12}}>Overlapping sessions. Move one to avoid a clash.</Text>:null}
                renderItem={({item}) => (
                 <View>
                  <SlotCard
                    slot={item}
                    onToggle={() => handleSlotToggle(item)}
                    isToggling={isToggling && togglingSlotId === item.id}
                    onPress={() => setSelectedSlot(item)}
                  />
                  {!item.isCompleted&&<TouchableOpacity onPress={()=>{setMoving(item);setClock(item.startTime.slice(0,5));setDestination(selectedDateIso<todayIso?todayIso:selectedDateIso)}}>
                    <Text style={{padding:11,textAlign:'right',fontWeight:'700',color:colors.PRIMARY}}>Move session</Text>
                  </TouchableOpacity>}
                 </View>
                )}
              />
            )}
          </View>
        ))}

      {moving&&<Modal transparent visible onRequestClose={()=>{if(!saving)setMoving(null)}} animationType="fade">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,justifyContent:'center',padding:22,backgroundColor:'#061c2499'}}>
          <View style={{padding:22,gap:14,borderRadius:26,backgroundColor:colors.BG_SURFACE}}>
            <Text style={{color:colors.TEXT_PRIMARY,fontSize:23,fontWeight:'800'}}>Move session</Text>
            <Text style={{color:colors.TEXT_SECONDARY}}>Date (YYYY-MM-DD)</Text>
            <TextInput value={destination} accessibilityLabel="Session date" onChangeText={setDestination} style={{color:colors.TEXT_PRIMARY,padding:12,backgroundColor:colors.BG_DEEP,borderRadius:14}}/>
            <Text style={{color:colors.TEXT_SECONDARY}}>Start time (24-hour)</Text>
            <TextInput value={clock} accessibilityLabel="Start time" onChangeText={setClock} style={{color:colors.TEXT_PRIMARY,padding:12,backgroundColor:colors.BG_DEEP,borderRadius:14}}/>
            <TouchableOpacity disabled={saving} onPress={commitMove}><Text style={{backgroundColor:colors.PRIMARY,color:colors.TEXT_INVERSE,textAlign:'center',padding:14,borderRadius:16,fontWeight:'700'}}>{saving?'Saving…':'Confirm move'}</Text></TouchableOpacity>
            <TouchableOpacity disabled={saving} onPress={()=>setMoving(null)}><Text style={{color:colors.TEXT_PRIMARY,textAlign:'center',padding:8}}>Cancel</Text></TouchableOpacity>
          </View>
        </ScrollView>
      </Modal>}
      {viewMode === 'history' && (
        <ScrollView contentContainerStyle={styles.historyContainer}>
          <TouchableOpacity
            style={[
              styles.historyBackBtn,
              {
                backgroundColor: colors.BG_ELEVATED,
                borderColor: colors.BG_BORDER,
              },
            ]}
            onPress={() => setViewMode('plan')}
            activeOpacity={0.8}>
            <AppIcon name="arrow-left" size={14} color={colors.PRIMARY} />
            <Text
              style={[styles.historyBackBtnText, {color: colors.PRIMARY}]}>
              Back to Current Timetable
            </Text>
          </TouchableOpacity>

          <View
            style={[
              styles.historySummaryBox,
              {
                backgroundColor: colors.BG_SURFACE,
                borderColor: colors.BG_BORDER,
              },
            ]}>
            <Text
              style={[
                styles.historySummaryTitle,
                {color: colors.TEXT_PRIMARY},
              ]}>
              Historical Study Record
            </Text>
            <Text
              style={[
                styles.historySummarySubtitle,
                {color: colors.TEXT_MUTED},
              ]}>
              Preserved log of past study sessions and archived plans.
            </Text>

            <View style={styles.historyStatsGrid}>
              <View
                style={[
                  styles.historyStatPill,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[styles.historyStatLabel, {color: colors.TEXT_MUTED}]}>
                  Past Total
                </Text>
                <Text
                  style={[
                    styles.historyStatNum,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  {pastSlots.length}
                </Text>
              </View>
              <View
                style={[
                  styles.historyStatPill,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[styles.historyStatLabel, {color: colors.TEXT_MUTED}]}>
                  Done
                </Text>
                <Text
                  style={[styles.historyStatNum, {color: colors.SUCCESS}]}>
                  {pastCompletedSlots.length}
                </Text>
              </View>
              <View
                style={[
                  styles.historyStatPill,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[styles.historyStatLabel, {color: colors.TEXT_MUTED}]}>
                  Missed
                </Text>
                <Text style={[styles.historyStatNum, {color: colors.DANGER}]}>
                  {pastMissedSlots.length}
                </Text>
              </View>
              <View
                style={[
                  styles.historyStatPill,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[styles.historyStatLabel, {color: colors.TEXT_MUTED}]}>
                  Archived
                </Text>
                <Text
                  style={[
                    styles.historyStatNum,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  {archivedTimetables.length}
                </Text>
              </View>
            </View>

            {hasActiveTimetable && pastMissedSlots.length > 0 && (
              <TouchableOpacity
                style={[
                  styles.historyReplanActionBtn,
                  {backgroundColor: colors.PRIMARY},
                ]}
                onPress={handleReplan}
                activeOpacity={0.8}>
                <AppIcon name="zap" size={14} color={colors.TEXT_INVERSE} />
                <Text
                  style={[
                    styles.historyReplanActionText,
                    {color: colors.TEXT_INVERSE},
                  ]}>
                  Re-plan {pastMissedSlots.length} Missed with AI
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.historySection}>
            <Text
              style={[styles.historySectionHeader, {color: colors.PRIMARY}]}>
              Archived Study Plans ({archivedTimetables.length})
            </Text>
            {archivedTimetables.length === 0 ? (
              <Card>
                <Text
                  style={[
                    styles.historyEmptyText,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  No archived study plans yet.
                </Text>
              </Card>
            ) : (
              archivedTimetables.map((archivedPlan: TimetableResponse) => {
                const title = archivedPlan.title || 'Archived AI Study Plan';
                const range = `${archivedPlan.weekStartDate || 'Start'} – ${archivedPlan.endDate || 'End'}`;
                const total =
                  archivedPlan.totalSessions ?? archivedPlan.slots?.length ?? 0;
                const completed =
                  archivedPlan.completedSessions ??
                  archivedPlan.slots?.filter(
                    s => s.isCompleted || s.status === 'completed',
                  ).length ??
                  0;
                const missed = archivedPlan.missedSessions ?? total - completed;

                return (
                  <Card key={archivedPlan.id} style={styles.archivedCard}>
                    <View style={styles.archivedCardTop}>
                      <View style={{flex: 1}}>
                        <Text
                          style={[
                            styles.archivedCardTitle,
                            {color: colors.TEXT_PRIMARY},
                          ]}>
                          {title}
                        </Text>
                        <Text
                          style={[
                            styles.archivedCardDates,
                            {color: colors.TEXT_MUTED},
                          ]}>
                          {range}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.viewPlanBtn,
                          {
                            backgroundColor: colors.BG_ELEVATED,
                            borderColor: colors.BG_BORDER,
                          },
                        ]}
                        onPress={() => setViewingArchivedPlan(archivedPlan)}
                        activeOpacity={0.8}>
                        <Text
                          style={[
                            styles.viewPlanBtnText,
                            {color: colors.PRIMARY},
                          ]}>
                          View Plan
                        </Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.archivedStatsRow}>
                      <View
                        style={[
                          styles.archivedPill,
                          {
                            backgroundColor: colors.BG_ELEVATED,
                            borderColor: colors.BG_BORDER,
                          },
                        ]}>
                        <Text
                          style={[
                            styles.archivedPillText,
                            {color: colors.TEXT_PRIMARY},
                          ]}>
                          {total} Sessions
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.archivedPill,
                          {
                            backgroundColor: colors.SUCCESS + '1F',
                            borderColor: colors.SUCCESS + '44',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.archivedPillText,
                            {color: colors.SUCCESS},
                          ]}>
                          {completed} Done
                        </Text>
                      </View>
                      {missed > 0 && (
                        <View
                          style={[
                            styles.archivedPill,
                            {
                              backgroundColor: colors.DANGER + '1F',
                              borderColor: colors.DANGER + '44',
                            },
                          ]}>
                          <Text
                            style={[
                              styles.archivedPillText,
                              {color: colors.DANGER},
                            ]}>
                            {missed} Missed
                          </Text>
                        </View>
                      )}
                    </View>
                  </Card>
                );
              })
            )}
          </View>

          <View style={styles.historySection}>
            <Text
              style={[styles.historySectionHeader, {color: colors.DANGER}]}>
              Missed Sessions from Past Days ({pastMissedSlots.length})
            </Text>
            {pastMissedSlots.length === 0 ? (
              <Card>
                <Text
                  style={[
                    styles.historyEmptyText,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  No missed sessions in your history.
                </Text>
              </Card>
            ) : (
              pastMissedSlots.map((slot: SlotResponse) => (
                <TouchableOpacity
                  key={slot.id}
                  style={[
                    styles.historyItemRow,
                    {
                      backgroundColor: colors.BG_SURFACE,
                      borderColor: colors.BG_BORDER,
                      borderLeftColor: colors.DANGER,
                    },
                  ]}
                  onPress={() => setSelectedSlot(slot)}
                  activeOpacity={0.7}>
                  <View style={styles.historyItemContent}>
                    <Text
                      style={[
                        styles.historyItemDate,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      {slot.date ? formatDate(slot.date) : 'Past Date'} ·{' '}
                      {formatTimeRange(slot.startTime, slot.endTime)}
                    </Text>
                    <Text
                      style={[
                        styles.historyItemSubject,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {slot.subject?.subjectName || 'Study Session'}
                    </Text>
                    {slot.topic ? (
                      <Text
                        style={[
                          styles.historyItemTopic,
                          {color: colors.TEXT_SECONDARY},
                        ]}
                        numberOfLines={1}>
                        {slot.topic}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.historyStatusBadge,
                      {backgroundColor: colors.DANGER + '20'},
                    ]}>
                    <Text
                      style={[
                        styles.historyStatusBadgeText,
                        {color: colors.DANGER},
                      ]}>
                      MISSED
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>

          <View style={styles.historySection}>
            <Text
              style={[styles.historySectionHeader, {color: colors.SUCCESS}]}>
              Completed Past Sessions ({pastCompletedSlots.length})
            </Text>
            {pastCompletedSlots.length === 0 ? (
              <Card>
                <Text
                  style={[
                    styles.historyEmptyText,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  No completed sessions recorded from past days yet.
                </Text>
              </Card>
            ) : (
              pastCompletedSlots.map((slot: SlotResponse) => (
                <TouchableOpacity
                  key={slot.id}
                  style={[
                    styles.historyItemRow,
                    {
                      backgroundColor: colors.BG_SURFACE,
                      borderColor: colors.BG_BORDER,
                      borderLeftColor: colors.SUCCESS,
                    },
                  ]}
                  onPress={() => setSelectedSlot(slot)}
                  activeOpacity={0.7}>
                  <View style={styles.historyItemContent}>
                    <Text
                      style={[
                        styles.historyItemDate,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      {slot.date ? formatDate(slot.date) : 'Past Date'} ·{' '}
                      {formatTimeRange(slot.startTime, slot.endTime)}
                    </Text>
                    <Text
                      style={[
                        styles.historyItemSubject,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {slot.subject?.subjectName || 'Study Session'}
                    </Text>
                    {slot.topic ? (
                      <Text
                        style={[
                          styles.historyItemTopic,
                          {color: colors.TEXT_SECONDARY},
                        ]}
                        numberOfLines={1}>
                        {slot.topic}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.historyStatusBadge,
                      {backgroundColor: colors.SUCCESS + '20'},
                    ]}>
                    <Text
                      style={[
                        styles.historyStatusBadgeText,
                        {color: colors.SUCCESS},
                      ]}>
                      DONE
                    </Text>
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* Rich Session Detail + Study Proof Verification + Focus Studio Modal */}
      <MobileSlotDetailModal
        slot={selectedSlot}
        isOpen={Boolean(selectedSlot)}
        onClose={() => setSelectedSlot(null)}
        onAskTutor={slot => {
          setSelectedSlot(null);
          navigation.navigate('AI', {
            materialId: slot.materialId,
            subjectId: slot.subject?.id,
            slotId: slot.id,
            prompt:
              'Help me prepare for ' +
              (slot.topic || slot.subject?.subjectName || 'this session') +
              ' on ' +
              (slot.date || selectedDateIso),
            contextKey: Date.now(),
          });
        }}
        onSlotApproved={() => setSelectedSlot(null)}
        onToggleStatus={id =>
          toggleSlot(id, {
            onError: err =>
              Alert.alert('Could not update session', getErrorMessage(err)),
          })
        }
        isToggling={isToggling}
      />

      {/* Archived Plan Detail Modal — Smoked Glass Sheet */}
      <Modal
        visible={Boolean(viewingArchivedPlan)}
        animationType="fade"
        transparent
        onRequestClose={() => setViewingArchivedPlan(null)}>
        <View style={styles.archivedModalOverlay}>
          <SmokedGlassSurface
            borderRadius={RADIUS.XL}
            intensity="sheet"
            padding={0}
            style={styles.archivedModalContainer}>
            <View
              style={[
                styles.archivedModalHeader,
                {
                  backgroundColor: 'transparent',
                  borderBottomColor: colors.BG_BORDER,
                },
              ]}>
              <View style={{flex: 1}}>
                <Text
                  style={[
                    styles.archivedModalTitle,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  {viewingArchivedPlan?.title || 'Archived Study Plan'}
                </Text>
                <Text
                  style={[
                    styles.archivedModalSubtitle,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  {viewingArchivedPlan?.weekStartDate} to{' '}
                  {viewingArchivedPlan?.endDate || ''} ·{' '}
                  {viewingArchivedPlan?.slots?.length ?? 0} sessions
                </Text>
              </View>
              <TouchableOpacity
                style={styles.archivedModalCloseBtn}
                onPress={() => setViewingArchivedPlan(null)}>
                <AppIcon name="x" size={18} color={colors.TEXT_MUTED} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.archivedModalBody}>
              {!viewingArchivedPlan?.slots ||
              viewingArchivedPlan.slots.length === 0 ? (
                <Text
                  style={[styles.historyEmptyText, {color: colors.TEXT_MUTED}]}>
                  No sessions in this plan.
                </Text>
              ) : (
                viewingArchivedPlan.slots.map((slot: SlotResponse) => {
                  const isDone =
                    slot.isCompleted || slot.status === 'completed';
                  return (
                    <View
                      key={slot.id}
                      style={[
                        styles.historyItemRow,
                        {
                          backgroundColor: colors.BG_ELEVATED,
                          borderColor: colors.BG_BORDER,
                          borderLeftColor: isDone
                            ? colors.SUCCESS
                            : colors.DANGER,
                        },
                      ]}>
                      <View style={styles.historyItemContent}>
                        <Text
                          style={[
                            styles.historyItemDate,
                            {color: colors.TEXT_MUTED},
                          ]}>
                          {slot.date
                            ? formatDate(slot.date)
                            : `Day ${(slot.dayOfWeek ?? 0) + 1}`}{' '}
                          · {formatTimeRange(slot.startTime, slot.endTime)}
                        </Text>
                        <Text
                          style={[
                            styles.historyItemSubject,
                            {color: colors.TEXT_PRIMARY},
                          ]}>
                          {slot.subject?.subjectName || 'Study Session'}
                        </Text>
                        {slot.topic ? (
                          <Text
                            style={[
                              styles.historyItemTopic,
                              {color: colors.TEXT_SECONDARY},
                            ]}
                            numberOfLines={1}>
                            {slot.topic}
                          </Text>
                        ) : null}
                      </View>
                      <View
                        style={[
                          styles.historyStatusBadge,
                          {
                            backgroundColor: isDone
                              ? colors.SUCCESS + '20'
                              : colors.DANGER + '20',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.historyStatusBadgeText,
                            {color: isDone ? colors.SUCCESS : colors.DANGER},
                          ]}>
                          {isDone ? 'DONE' : 'INCOMPLETE'}
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </SmokedGlassSurface>
        </View>
      </Modal>

      {/* Three-dot Floating Smoked-Glass Popover Menu */}
      <Modal
        visible={isMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsMenuVisible(false)}>
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setIsMenuVisible(false)}>
          <SmokedGlassSurface
            borderRadius={22}
            intensity="popover"
            padding={10}
            style={styles.menuPopover}
            contentStyle={styles.menuPopoverContent}>
            <View
              onStartShouldSetResponder={() => true}
              style={styles.menuInnerGap}>
              <Text style={[styles.menuSheetTitle, {color: colors.TEXT_MUTED}]}>
                TIMETABLE OPTIONS
              </Text>

            <TouchableOpacity
              style={[
                styles.menuSheetItem,
                viewMode === 'plan' && {backgroundColor: colors.PRIMARY + '14'},
              ]}
              onPress={() => {
                setViewMode('plan');
                setIsMenuVisible(false);
              }}>
              <AppIcon
                name="calendar"
                size={18}
                color={
                  viewMode === 'plan' ? colors.PRIMARY : colors.TEXT_SECONDARY
                }
              />
              <View style={styles.menuSheetTextContainer}>
                <Text
                  style={[
                    styles.menuSheetItemText,
                    {
                      color:
                        viewMode === 'plan'
                          ? colors.PRIMARY
                          : colors.TEXT_PRIMARY,
                    },
                  ]}>
                  Current Timetable
                </Text>
                <Text
                  style={[
                    styles.menuSheetItemSubtext,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  Active multi-week study schedule
                </Text>
              </View>
              {viewMode === 'plan' && (
                <AppIcon name="check" size={16} color={colors.PRIMARY} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuSheetItem}
              onPress={() => {
                setIsMenuVisible(false);
                handleGenerate();
              }}>
              <AppIcon name="sliders" size={18} color={colors.PRIMARY} />
              <View style={styles.menuSheetTextContainer}>
                <Text
                  style={[
                    styles.menuSheetItemText,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  Generate New Timetable
                </Text>
                <Text
                  style={[
                    styles.menuSheetItemSubtext,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  Configure subjects, style & exam deadlines
                </Text>
              </View>
            </TouchableOpacity>

            {hasActiveTimetable && (
              <TouchableOpacity
                style={styles.menuSheetItem}
                onPress={() => {
                  setIsMenuVisible(false);
                  handleExportIcs();
                }}>
                <AppIcon
                  name="download"
                  size={18}
                  color={colors.TEXT_SECONDARY}
                />
                <View style={styles.menuSheetTextContainer}>
                  <Text
                    style={[
                      styles.menuSheetItemText,
                      {color: colors.TEXT_PRIMARY},
                    ]}>
                    Export Calendar (.ics)
                  </Text>
                  <Text
                    style={[
                      styles.menuSheetItemSubtext,
                      {color: colors.TEXT_MUTED},
                    ]}>
                    Share schedule to Google or Apple Calendar
                  </Text>
                </View>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.menuSheetItem,
                viewMode === 'history' && {
                  backgroundColor: colors.PRIMARY + '14',
                },
              ]}
              onPress={() => {
                setViewMode('history');
                setIsMenuVisible(false);
              }}>
              <AppIcon
                name="archive"
                size={18}
                color={
                  viewMode === 'history'
                    ? colors.PRIMARY
                    : colors.TEXT_SECONDARY
                }
              />
              <View style={styles.menuSheetTextContainer}>
                <Text
                  style={[
                    styles.menuSheetItemText,
                    {
                      color:
                        viewMode === 'history'
                          ? colors.PRIMARY
                          : colors.TEXT_PRIMARY,
                    },
                  ]}>
                  History & Archive
                </Text>
                <Text
                  style={[
                    styles.menuSheetItemSubtext,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  Past sessions and archived plans
                </Text>
              </View>
              {pastMissedSlots.length > 0 ? (
                <View
                  style={[
                    styles.menuBadge,
                    {backgroundColor: colors.DANGER + '22'},
                  ]}>
                  <Text
                    style={[styles.menuBadgeText, {color: colors.DANGER}]}>
                    {pastMissedSlots.length}
                  </Text>
                </View>
              ) : archivedTimetables.length > 0 ? (
                <View
                  style={[
                    styles.menuBadge,
                    {backgroundColor: colors.BG_ELEVATED},
                  ]}>
                  <Text
                    style={[
                      styles.menuBadgeText,
                      {color: colors.TEXT_SECONDARY},
                    ]}>
                    {archivedTimetables.length}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuSheetItem}
              onPress={() => {
                setIsMenuVisible(false);
                navigation.navigate('Settings');
              }}>
              <AppIcon
                name="settings"
                size={18}
                color={colors.TEXT_SECONDARY}
              />
              <View style={styles.menuSheetTextContainer}>
                <Text
                  style={[
                    styles.menuSheetItemText,
                    {color: colors.TEXT_PRIMARY},
                  ]}>
                  Study Window Preferences
                </Text>
                <Text
                  style={[
                    styles.menuSheetItemSubtext,
                    {color: colors.TEXT_MUTED},
                  ]}>
                  {studyPeriod.label} ({configuredHours}h/day)
                </Text>
              </View>
            </TouchableOpacity>

            {hasActiveTimetable && (
              <>
                <View
                  style={[
                    styles.menuDivider,
                    {backgroundColor: colors.BG_BORDER},
                  ]}
                />
                <Text style={[styles.menuSheetTitle, {color: colors.TEXT_MUTED}]}>
                  PLAN LIFECYCLE
                </Text>
                <TouchableOpacity
                  style={styles.menuSheetItem}
                  onPress={() => {
                    setIsMenuVisible(false);
                    handleDeleteCurrentTimetable();
                  }}>
                  <AppIcon name="trash-2" size={18} color={colors.DANGER} />
                  <View style={styles.menuSheetTextContainer}>
                    <Text
                      style={[styles.menuSheetItemText, {color: colors.DANGER}]}>
                      Archive Current Timetable
                    </Text>
                    <Text
                      style={[
                        styles.menuSheetItemSubtext,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      Safely move active plan to history archive
                    </Text>
                  </View>
                </TouchableOpacity>
              </>
            )}
            </View>
          </SmokedGlassSurface>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  emptyPlanWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: SPACING.MD,
  },
  menuTrigger: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.FULL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.MD,
    paddingTop: SPACING.SM,
    gap: SPACING.SM,
  },
  actionChipPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: RADIUS.FULL,
  },
  actionChipPrimaryText: {
    fontFamily: FONTS.BOLD,
    fontSize: 13,
  },
  actionChipSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: RADIUS.FULL,
  },
  actionChipSecondaryText: {
    fontFamily: FONTS.BOLD,
    fontSize: 13,
  },
  actionChipIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.FULL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adaptCard: {
    marginHorizontal: SPACING.MD,
    marginTop: SPACING.SM,
    padding: SPACING.SM + 4,
    borderRadius: RADIUS.LG,
    gap: 6,
  },
  adaptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  adaptTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adaptTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 11.5,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  adaptSummary: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
    lineHeight: 17,
  },
  adaptMetricsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  adaptMetricPill: {
    fontFamily: FONTS.BOLD,
    fontSize: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.FULL,
    overflow: 'hidden',
  },
  adaptChangeLine: {
    fontFamily: FONTS.REGULAR,
    fontSize: 11,
    lineHeight: 16,
  },
  missedAlertBanner: {
    borderLeftWidth: 3.5,
    marginHorizontal: SPACING.MD,
    marginTop: SPACING.SM,
    padding: SPACING.SM + 4,
    borderRadius: RADIUS.LG,
    gap: 6,
  },
  missedAlertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  missedAlertTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 12.5,
  },
  missedAlertSubtitle: {
    fontFamily: FONTS.REGULAR,
    fontSize: 11.5,
    lineHeight: 16,
  },
  missedAlertActions: {
    flexDirection: 'row',
    gap: SPACING.SM,
    marginTop: 4,
  },
  missedViewBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.FULL,
    alignItems: 'center',
  },
  missedViewBtnText: {
    fontFamily: FONTS.BOLD,
    fontSize: 11.5,
  },
  missedReplanBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.FULL,
    alignItems: 'center',
  },
  missedReplanBtnText: {
    fontFamily: FONTS.BOLD,
    fontSize: 11.5,
  },
  weekNavSection: {
    paddingTop: SPACING.SM,
    gap: 6,
  },
  weekPagerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
  },
  weekPagerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.FULL,
  },
  weekPagerBtnDisabled: {
    opacity: 0.4,
  },
  weekPagerTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  weekJumpScroll: {
    paddingHorizontal: SPACING.MD,
    gap: 6,
  },
  weekJumpChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.FULL,
  },
  weekJumpText: {
    fontFamily: FONTS.BOLD,
    fontSize: 11,
  },
  capacityCard: {
    marginHorizontal: SPACING.MD,
    marginTop: SPACING.XS,
    marginBottom: SPACING.XS,
    padding: SPACING.SM + 4,
    borderRadius: RADIUS.LG,
    gap: 8,
  },
  capacityTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  capacityTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  capacityTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  prefsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  prefsBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  capacityStatsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  capacityStatItem: {
    flex: 1,
    borderRadius: RADIUS.SM,
    paddingVertical: 5,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
  },
  capacityStatLabel: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  capacityStatValue: {
    fontSize: 12,
    fontWeight: '800',
    marginTop: 1,
  },
  capacityTrack: {
    height: 4,
    borderRadius: RADIUS.FULL,
    overflow: 'hidden',
  },
  capacityFill: {
    height: '100%',
    borderRadius: RADIUS.FULL,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingTop: SPACING.SM,
    paddingBottom: SPACING.XS,
  },
  dayTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  progressBadge: {
    borderRadius: 20,
    paddingHorizontal: SPACING.SM,
    paddingVertical: 4,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '700',
  },
  list: {padding: SPACING.MD, paddingBottom: 112},
  emptyDay: {padding: SPACING.MD},
  emptyDayText: {
    textAlign: 'center',
    fontSize: 14,
    paddingVertical: SPACING.SM,
  },
  historyContainer: {
    padding: SPACING.MD,
    paddingBottom: 112,
    gap: SPACING.MD,
  },
  historyBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    paddingVertical: SPACING.SM,
    paddingHorizontal: SPACING.MD,
  },
  historyBackBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  historySummaryBox: {
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    padding: SPACING.MD,
    gap: SPACING.SM,
  },
  historySummaryTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  historySummarySubtitle: {
    fontSize: 11,
    lineHeight: 16,
  },
  historyStatsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  historyStatPill: {
    flex: 1,
    borderRadius: RADIUS.SM,
    padding: 8,
    alignItems: 'center',
    borderWidth: 1,
  },
  historyStatLabel: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  historyStatNum: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  historyReplanActionBtn: {
    flexDirection: 'row',
    gap: 6,
    borderRadius: RADIUS.SM,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  historyReplanActionText: {
    fontSize: 12,
    fontWeight: '800',
  },
  historySection: {gap: SPACING.SM},
  historySectionHeader: {fontSize: 13, fontWeight: '800'},
  historyEmptyText: {
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: SPACING.SM,
  },
  archivedCard: {padding: SPACING.MD, gap: SPACING.SM},
  archivedCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: SPACING.SM,
  },
  archivedCardTitle: {fontSize: 13, fontWeight: '700'},
  archivedCardDates: {fontSize: 11, marginTop: 2},
  viewPlanBtn: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.SM,
  },
  viewPlanBtnText: {fontSize: 11, fontWeight: '700'},
  archivedStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  archivedPill: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  archivedPillText: {fontSize: 10, fontWeight: '600'},
  historyItemRow: {
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: SPACING.SM + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyItemContent: {flex: 1, gap: 2},
  historyItemDate: {fontSize: 10, fontWeight: '600'},
  historyItemSubject: {fontSize: 13, fontWeight: '700'},
  historyItemTopic: {fontSize: 11},
  historyStatusBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.SM,
  },
  historyStatusBadgeText: {fontSize: 9, fontWeight: '800'},
  archivedModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.34)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.MD,
  },
  archivedModalContainer: {
    width: '100%',
    maxHeight: '80%',
  },
  archivedModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.MD,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  archivedModalTitle: {fontFamily: FONTS.BOLD, fontSize: 15},
  archivedModalSubtitle: {fontFamily: FONTS.REGULAR, fontSize: 11, marginTop: 2},
  archivedModalCloseBtn: {padding: 6, borderRadius: RADIUS.SM},
  archivedModalBody: {padding: SPACING.MD, gap: SPACING.SM},
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 102,
    paddingRight: SPACING.MD,
  },
  menuPopover: {
    width: '84%',
    maxWidth: 326,
  },
  menuPopoverContent: {
    gap: 2,
  },
  menuInnerGap: {
    gap: 2,
  },
  menuSheetTitle: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 10.5,
    letterSpacing: 0.7,
    marginTop: 4,
    marginBottom: 4,
    paddingHorizontal: SPACING.SM,
  },
  menuSheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: SPACING.SM,
    borderRadius: RADIUS.MD,
    gap: SPACING.SM + 2,
  },
  menuSheetTextContainer: {flex: 1, gap: 1},
  menuSheetItemText: {fontFamily: FONTS.SEMIBOLD, fontSize: 14},
  menuSheetItemSubtext: {fontFamily: FONTS.REGULAR, fontSize: 11},
  menuBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.FULL,
  },
  menuBadgeText: {fontFamily: FONTS.BOLD, fontSize: 10},
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 6,
    marginHorizontal: SPACING.SM,
  },
});
