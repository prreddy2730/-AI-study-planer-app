import React, {useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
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
import {useSubjects} from '@/hooks/useStudent';
import {focusApi, type FocusAnalytics} from '@/api/features.api';
import {
  MOBILE_SOUNDSCAPES,
  setMobileSoundscapeVolume,
  startMobileSoundscape,
  stopMobileSoundscape,
  type MobileSoundscapePreset,
} from '@/utils/nativeStudyTools';
import {SPACING, RADIUS} from '@/constants/theme';
import type {SubjectResponse} from '@/types/student.types';

const PRESETS = [
  {id: 'POMODORO_25', label: '25m Pomodoro', focusMin: 25, breakMin: 5},
  {id: 'DEEP_50', label: '50m Deep Block', focusMin: 50, breakMin: 10},
  {id: 'SPRINT_15', label: '15m Sprint', focusMin: 15, breakMin: 3},
];

export function SmartFocusScreen() {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const {data: subjects = []} = useSubjects();
  const {data: analytics, isLoading} = useQuery<FocusAnalytics>({
    queryKey: ['focus-analytics'],
    queryFn: focusApi.getAnalytics,
  });

  const [preset, setPreset] = useState(PRESETS[0]);
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].focusMin * 60);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [topic, setTopic] = useState('');
  const [distractions, setDistractions] = useState(0);
  const [soundscape, setSoundscape] = useState<MobileSoundscapePreset>('off');
  const [volume, setVolume] = useState(0.5);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editSessionTopic, setEditSessionTopic] = useState('');
  const startRef = useRef<number>(Date.now());

  const updateSessionMut = useMutation({
    mutationFn: ({id, topicStr}: {id: string; topicStr: string}) =>
      focusApi.updateSession(id, {topic: topicStr}),
    onSuccess: () => {
      setEditingSessionId(null);
      qc.invalidateQueries({queryKey: ['focus-analytics']});
    },
  });

  const deleteSessionMut = useMutation({
    mutationFn: focusApi.deleteSession,
    onSuccess: () => {
      qc.invalidateQueries({queryKey: ['focus-analytics']});
    },
  });

  const logMutation = useMutation({
    mutationFn: focusApi.logSession,
    onSuccess: () => {
      qc.invalidateQueries({queryKey: ['focus-analytics']});
      qc.invalidateQueries({queryKey: ['student', 'profile']});
      qc.invalidateQueries({queryKey: ['analytics']});
    },
  });

  useEffect(() => {
    return () => {
      stopMobileSoundscape();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft(prev => {
        if (prev <= 1) {
          setRunning(false);
          if (phase === 'focus') {
            logMutation.mutate({
              subjectId: selectedSubjectId || undefined,
              topic: topic.trim() || 'Smart Pomodoro Block',
              mode: preset.id,
              focusMinutes: preset.focusMin,
              breakMinutes: preset.breakMin,
              distractionCount: distractions,
              soundscape,
              completed: true,
            });
            setPhase('break');
            return preset.breakMin * 60;
          }
          setPhase('focus');
          return preset.focusMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, phase, preset, selectedSubjectId, topic, distractions, soundscape, logMutation]);

  const handleSound = async (next: MobileSoundscapePreset) => {
    if (soundscape === next || next === 'off') {
      setSoundscape('off');
      await stopMobileSoundscape();
    } else {
      setSoundscape(next);
      await startMobileSoundscape(next, volume);
    }
  };

  const handleLogEarly = () => {
    const targetSec = (phase === 'focus' ? preset.focusMin : preset.breakMin) * 60;
    const elapsedMin = Math.max(1, Math.round((targetSec - secondsLeft) / 60));
    logMutation.mutate({
      subjectId: selectedSubjectId || undefined,
      topic: topic.trim() || 'Smart Pomodoro Block',
      mode: preset.id,
      focusMinutes: elapsedMin,
      breakMinutes: preset.breakMin,
      distractionCount: distractions,
      soundscape,
      completed: true,
    });
    setRunning(false);
    setSecondsLeft(preset.focusMin * 60);
    setPhase('focus');
    setDistractions(0);
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <SafeAreaView style={[styles.safe, {backgroundColor: colors.BG_DEEP}]} edges={['top']}>
      <ScreenHeader
        title="Smart Focus & Breaks"
        subtitle="Pomodoro timer, ambient soundscapes & readiness sync"
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.presetRow}>
            {PRESETS.map(p => {
              const active = preset.id === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  onPress={() => {
                    setPreset(p);
                    setPhase('focus');
                    setRunning(false);
                    setSecondsLeft(p.focusMin * 60);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.PRIMARY + '1F' : colors.BG_ELEVATED,
                      borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.chipTxt, {color: active ? colors.PRIMARY : colors.TEXT_SECONDARY}]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.timerBox}>
            <Text style={[styles.phaseLabel, {color: phase === 'focus' ? colors.PRIMARY : colors.SUCCESS}]}>
              {phase === 'focus' ? 'DEEP FOCUS BLOCK' : 'RECOVERY BREAK'}
            </Text>
            <Text style={[styles.timerDigits, {color: colors.TEXT_PRIMARY}]}>{mm}:{ss}</Text>
            <View style={styles.timerActions}>
              <TouchableOpacity
                onPress={() => {
                  if (!running) startRef.current = Date.now();
                  setRunning(r => !r);
                }}
                style={[styles.primaryBtn, {backgroundColor: colors.PRIMARY}]}>
                <AppIcon name={running ? 'pause' : 'play'} size={16} color="#FFF" />
                <Text style={styles.primaryBtnTxt}>{running ? 'Pause' : 'Start Focus'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setDistractions(d => d + 1)}
                style={[styles.secondaryBtn, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                <AppIcon name="alert-circle" size={15} color={colors.WARNING} />
                <Text style={[styles.secondaryBtnTxt, {color: colors.TEXT_PRIMARY}]}>Interrupt ({distractions})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleLogEarly}
                disabled={logMutation.isPending}
                style={[styles.secondaryBtn, {backgroundColor: colors.SUCCESS + '1E', borderColor: colors.SUCCESS}]}>
                <AppIcon name="check" size={15} color={colors.SUCCESS} />
                <Text style={[styles.secondaryBtnTxt, {color: colors.SUCCESS}]}>Save & Sync</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>Focus Topic</Text>
          <TextInput
            value={topic}
            onChangeText={setTopic}
            placeholder="e.g., Normalization & Functional Dependencies"
            placeholderTextColor={colors.TEXT_MUTED}
            style={[styles.input, {color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
          />

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop: SPACING.SM}}>
            {subjects.map((sub: SubjectResponse) => {
              const selected = selectedSubjectId === sub.id;
              return (
                <TouchableOpacity
                  key={sub.id}
                  onPress={() => setSelectedSubjectId(selected ? '' : sub.id)}
                  style={[
                    styles.chip,
                    {
                      marginRight: 8,
                      backgroundColor: selected ? colors.PRIMARY + '1F' : colors.BG_ELEVATED,
                      borderColor: selected ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.chipTxt, {color: selected ? colors.PRIMARY : colors.TEXT_SECONDARY}]}>
                    {sub.subjectName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionHead}>
            <AppIcon name="volume-2" size={16} color={colors.PRIMARY} />
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>Ambient Soundscapes (Native Audio)</Text>
          </View>
          <View style={styles.soundGrid}>
            {MOBILE_SOUNDSCAPES.map(sc => {
              const active = soundscape === sc.id;
              return (
                <TouchableOpacity
                  key={sc.id}
                  onPress={() => handleSound(sc.id)}
                  style={[
                    styles.soundCard,
                    {
                      backgroundColor: active ? colors.PRIMARY + '1F' : colors.BG_ELEVATED,
                      borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text style={[styles.soundTitle, {color: active ? colors.PRIMARY : colors.TEXT_PRIMARY}]}>
                    {sc.label}
                  </Text>
                  <Text style={[styles.soundSub, {color: colors.TEXT_MUTED}]}>{sc.subtitle}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {soundscape !== 'off' && (
            <View style={styles.volumeRow}>
              <Text style={[styles.soundSub, {color: colors.TEXT_SECONDARY}]}>
                Volume {Math.round(volume * 100)}%
              </Text>
              <View style={styles.volBtns}>
                {[0.25, 0.5, 0.8].map(v => (
                  <TouchableOpacity
                    key={v}
                    onPress={() => {
                      setVolume(v);
                      setMobileSoundscapeVolume(v);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: Math.abs(volume - v) < 0.05 ? colors.PRIMARY + '1F' : colors.BG_ELEVATED,
                        borderColor: colors.BG_BORDER,
                      },
                    ]}>
                    <Text style={[styles.chipTxt, {color: colors.TEXT_PRIMARY}]}>{Math.round(v * 100)}%</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}
        </Card>

        <Card style={styles.card}>
          <View style={styles.sectionHead}>
            <AppIcon name="activity" size={16} color={colors.PRIMARY} />
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>Focus & Break Analytics</Text>
          </View>
          {isLoading ? (
            <ActivityIndicator color={colors.PRIMARY} />
          ) : (
            <>
              <View style={styles.kpiGrid}>
                <View style={[styles.kpiBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <Text style={[styles.kpiVal, {color: colors.TEXT_PRIMARY}]}>{analytics?.totalFocusMinutes ?? 0}m</Text>
                  <Text style={[styles.kpiLbl, {color: colors.TEXT_MUTED}]}>Total Focus</Text>
                </View>
                <View style={[styles.kpiBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <Text style={[styles.kpiVal, {color: colors.TEXT_PRIMARY}]}>{analytics?.completedBlocks ?? 0}</Text>
                  <Text style={[styles.kpiLbl, {color: colors.TEXT_MUTED}]}>Blocks Logged</Text>
                </View>
                <View style={[styles.kpiBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <Text style={[styles.kpiVal, {color: colors.SUCCESS}]}>{analytics?.focusEfficiencyScore ?? 0}%</Text>
                  <Text style={[styles.kpiLbl, {color: colors.TEXT_MUTED}]}>Focus Efficiency</Text>
                </View>
              </View>
              {(analytics?.recentSessions ?? []).slice(0, 6).map((s: FocusAnalytics['recentSessions'][number], sIdx: number) => (
                <View key={s.id || `fs-${sIdx}`} style={[styles.rowItem, {borderColor: colors.BG_BORDER}]}>
                  {editingSessionId === s.id ? (
                    <View style={{flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8}}>
                      <TextInput
                        value={editSessionTopic}
                        onChangeText={setEditSessionTopic}
                        style={[styles.input, {flex: 1, paddingVertical: 6, color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
                      />
                      <TouchableOpacity
                        onPress={() => editSessionTopic.trim() && updateSessionMut.mutate({id: s.id, topicStr: editSessionTopic.trim()})}
                        style={[styles.chip, {backgroundColor: colors.PRIMARY, borderColor: colors.PRIMARY}]}>
                        <Text style={[styles.chipTxt, {color: '#FFF'}]}>Save</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => setEditingSessionId(null)}>
                        <AppIcon name="x" size={16} color={colors.TEXT_MUTED} />
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <>
                      <View style={{flex: 1}}>
                        <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>{s.topic || 'Focus Block'}</Text>
                        <Text style={[styles.rowSub, {color: colors.TEXT_MUTED}]}>
                          {s.focusMinutes}m focus · {s.breakMinutes}m break · {s.distractionCount} interrupts
                        </Text>
                      </View>
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                        <TouchableOpacity
                          onPress={() => {
                            setEditingSessionId(s.id);
                            setEditSessionTopic(s.topic || '');
                          }}>
                          <AppIcon name="edit-2" size={14} color={colors.PRIMARY} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => deleteSessionMut.mutate(s.id)}>
                          <AppIcon name="trash-2" size={14} color={colors.DANGER} />
                        </TouchableOpacity>
                      </View>
                    </>
                  )}
                </View>
              ))}
            </>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1},
  content: {padding: SPACING.MD, gap: SPACING.MD, paddingBottom: 40},
  card: {padding: SPACING.MD},
  presetRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center'},
  chip: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.FULL, borderWidth: 1},
  chipTxt: {fontSize: 12, fontWeight: '700'},
  timerBox: {alignItems: 'center', paddingVertical: SPACING.LG},
  phaseLabel: {fontSize: 11, fontWeight: '800', letterSpacing: 1.2},
  timerDigits: {fontSize: 52, fontWeight: '800', marginVertical: 8},
  timerActions: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 8},
  primaryBtn: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.FULL},
  primaryBtnTxt: {color: '#FFF', fontWeight: '700', fontSize: 13},
  secondaryBtn: {flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: RADIUS.FULL, borderWidth: 1},
  secondaryBtnTxt: {fontWeight: '700', fontSize: 12},
  label: {fontSize: 12, fontWeight: '600', marginBottom: 6},
  input: {borderWidth: 1, borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14},
  sectionHead: {flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: SPACING.SM},
  sectionTitle: {fontSize: 15, fontWeight: '700'},
  soundGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  soundCard: {width: '48%', padding: 12, borderRadius: RADIUS.MD, borderWidth: 1},
  soundTitle: {fontSize: 13, fontWeight: '700'},
  soundSub: {fontSize: 11, marginTop: 2},
  volumeRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACING.SM},
  volBtns: {flexDirection: 'row', gap: 6},
  kpiGrid: {flexDirection: 'row', gap: 8, marginBottom: SPACING.SM},
  kpiBox: {flex: 1, padding: 10, borderRadius: RADIUS.MD, borderWidth: 1, alignItems: 'center'},
  kpiVal: {fontSize: 18, fontWeight: '800'},
  kpiLbl: {fontSize: 11, marginTop: 2},
  rowItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1},
  rowTitle: {fontSize: 13, fontWeight: '700'},
  rowSub: {fontSize: 11, marginTop: 2},
  badge: {fontSize: 11, fontWeight: '700'},
});
