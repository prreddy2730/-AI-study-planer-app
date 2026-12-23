import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AppState,
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {SlotResponse} from '@/types/timetable.types';
import {SPACING, RADIUS} from '@/constants/theme';
import {useThemeColors} from '@/stores/themeStore';
import {AppIcon} from '@/components/common/AppIcon';
import {focusApi} from '@/api/features.api';
import {
  MOBILE_SOUNDSCAPES,
  startMobileSoundscape,
  stopMobileSoundscape,
  type MobileSoundscapePreset,
} from '@/utils/nativeStudyTools';

interface MobileFocusStudioModalProps {
  visible: boolean;
  slot: SlotResponse | null;
  onClose: () => void;
  onFinishAndSubmitProof: () => void;
  onAskAiTutor?: (materialId?: string, prompt?: string) => void;
}

export function MobileFocusStudioModal({
  visible,
  slot,
  onClose,
  onFinishAndSubmitProof,
  onAskAiTutor,
}: MobileFocusStudioModalProps) {
  const colors = useThemeColors();
  const durationMinutes = slot?.durationMinutes || 60;
  const totalSeconds = durationMinutes * 60;

  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [distractions, setDistractions] = useState(0);
  const [soundscape, setSoundscape] = useState<MobileSoundscapePreset>('off');
  const endAtMsRef = useRef<number>(0);

  const syncRemainingFromClock = useCallback(() => {
    if (!endAtMsRef.current) return;
    const remaining = Math.max(0, Math.ceil((endAtMsRef.current - Date.now()) / 1000));
    setSecondsLeft(remaining);
    if (remaining <= 0) {
      setIsRunning(false);
    }
  }, []);

  useEffect(() => {
    if (visible && slot) {
      const initialSeconds = (slot.durationMinutes || 60) * 60;
      endAtMsRef.current = Date.now() + initialSeconds * 1000;
      setSecondsLeft(initialSeconds);
      setIsRunning(true);
      setCheckedItems({});
      setDistractions(0);
    } else {
      endAtMsRef.current = 0;
      setIsRunning(false);
      stopMobileSoundscape();
      setSoundscape('off');
    }
  }, [visible, slot]);

  useEffect(() => {
    if (!visible || !isRunning) return;
    if (!endAtMsRef.current) {
      endAtMsRef.current = Date.now() + totalSeconds * 1000;
    }
    syncRemainingFromClock();
    const timer = setInterval(syncRemainingFromClock, 500);
    const appStateSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        syncRemainingFromClock();
      }
    });
    return () => {
      clearInterval(timer);
      appStateSub.remove();
    };
  }, [visible, isRunning, totalSeconds, syncRemainingFromClock]);

  if (!slot) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const elapsedPct = totalSeconds > 0
    ? Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100))
    : 0;

  const subjectName = slot.subject?.subjectName || 'Study Session';
  const topicName = slot.topic || 'Core Study Objectives';
  const items =
    slot.whatToStudy && slot.whatToStudy.length > 0
      ? slot.whatToStudy
      : [
          `Review core definitions and theory for ${subjectName}`,
          `Solve representative problems from ${topicName}`,
          `Write concise summary notes to verify understanding`,
        ];

  const completedCount = Object.values(checkedItems).filter(Boolean).length;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, {backgroundColor: colors.BG_DEEP}]}>
        {/* Top bar */}
        <View style={[styles.topBar, {borderBottomColor: colors.BG_BORDER}]}>
          <View style={styles.brandRow}>
            <View style={[styles.liveDot, {backgroundColor: colors.PRIMARY}]} />
            <Text style={[styles.brandLabel, {color: colors.PRIMARY_LIGHT}]}>
              STUDY FOCUS STUDIO
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.exitBtn, {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER}]}>
            <AppIcon name="x" size={16} color={colors.TEXT_SECONDARY} />
            <Text style={[styles.exitText, {color: colors.TEXT_SECONDARY}]}>Exit</Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body}>
          {/* Subject & Topic */}
          <View style={styles.subjectWrap}>
            <Text style={[styles.subjectPill, {color: colors.PRIMARY_LIGHT}]}>
              {subjectName.toUpperCase()}
            </Text>
            <Text style={[styles.topicTitle, {color: colors.TEXT_PRIMARY}]}>
              {topicName}
            </Text>
            {slot.materialTitle && (
              <View style={styles.sourceRow}>
                <AppIcon name="book-open" size={13} color={colors.TEXT_MUTED} />
                <Text style={[styles.sourceText, {color: colors.TEXT_MUTED}]}>
                  {slot.materialTitle}
                </Text>
              </View>
            )}
          </View>

          {/* Timer Card */}
          <View
            style={[
              styles.timerCard,
              {backgroundColor: colors.BG_SURFACE, borderColor: colors.PRIMARY + '44'},
            ]}>
            <Text style={[styles.timerDigits, {color: colors.TEXT_PRIMARY}]}>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </Text>
            <Text style={[styles.timerCaption, {color: colors.TEXT_SECONDARY}]}>
              {secondsLeft === 0
                ? 'Target session complete — ready to verify proof'
                : isRunning
                ? 'Deep focus active'
                : 'Timer paused'}
            </Text>

            <View style={[styles.progressTrack, {backgroundColor: colors.BG_ELEVATED}]}>
              <View
                style={[
                  styles.progressFill,
                  {width: `${elapsedPct}%`, backgroundColor: colors.PRIMARY},
                ]}
              />
            </View>

            <View style={styles.timerActions}>
              <TouchableOpacity
                onPress={() => {
                  if (isRunning) {
                    syncRemainingFromClock();
                    setIsRunning(false);
                  } else {
                    const resumeFrom = secondsLeft > 0 ? secondsLeft : totalSeconds;
                    if (secondsLeft <= 0) {
                      setSecondsLeft(totalSeconds);
                    }
                    endAtMsRef.current = Date.now() + resumeFrom * 1000;
                    setIsRunning(true);
                  }
                }}
                style={[styles.timerPrimaryBtn, {backgroundColor: colors.PRIMARY}]}>
                <AppIcon name={isRunning ? 'pause' : 'play'} size={16} color="#FFFFFF" />
                <Text style={styles.timerPrimaryText}>
                  {isRunning ? 'Pause' : secondsLeft === 0 ? 'Restart' : 'Resume'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  endAtMsRef.current = 0;
                  setIsRunning(false);
                  setSecondsLeft(totalSeconds);
                }}
                style={[
                  styles.timerResetBtn,
                  {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
                ]}>
                <AppIcon name="rotate-ccw" size={16} color={colors.TEXT_PRIMARY} />
                <Text style={[styles.timerResetText, {color: colors.TEXT_PRIMARY}]}>
                  Reset
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setDistractions(d => d + 1)}
                style={[
                  styles.timerResetBtn,
                  {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER},
                ]}>
                <AppIcon name="alert-circle" size={15} color={colors.WARNING} />
                <Text style={[styles.timerResetText, {color: colors.TEXT_PRIMARY}]}>
                  Interrupt ({distractions})
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop: SPACING.MD}} contentContainerStyle={{gap: 8}}>
              {MOBILE_SOUNDSCAPES.map(sc => {
                const active = soundscape === sc.id;
                return (
                  <TouchableOpacity
                    key={sc.id}
                    onPress={() => {
                      if (active) {
                        setSoundscape('off');
                        stopMobileSoundscape();
                      } else {
                        setSoundscape(sc.id);
                        startMobileSoundscape(sc.id, 0.5);
                      }
                    }}
                    style={[
                      styles.timerResetBtn,
                      {
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        backgroundColor: active ? colors.PRIMARY + '1F' : colors.BG_ELEVATED,
                        borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                      },
                    ]}>
                    <AppIcon name={active ? 'volume-2' : 'play'} size={13} color={active ? colors.PRIMARY : colors.TEXT_SECONDARY} />
                    <Text style={{fontSize: 12, fontWeight: '700', color: active ? colors.PRIMARY : colors.TEXT_SECONDARY}}>
                      {sc.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Interactive Study Checklist */}
          <View
            style={[
              styles.checklistCard,
              {backgroundColor: colors.BG_SURFACE, borderColor: colors.BG_BORDER},
            ]}>
            <View style={styles.checklistHeader}>
              <Text style={[styles.checklistTitle, {color: colors.TEXT_PRIMARY}]}>
                Session Objectives
              </Text>
              <Text style={[styles.checklistProgress, {color: colors.PRIMARY}]}>
                {completedCount}/{items.length} checked
              </Text>
            </View>

            {items.map((item, idx) => {
              const cleaned = item.replace(/^[•\-*\d.)]+\s*/, '').trim();
              const checked = Boolean(checkedItems[idx]);
              return (
                <TouchableOpacity
                  key={idx}
                  onPress={() =>
                    setCheckedItems(prev => ({...prev, [idx]: !prev[idx]}))
                  }
                  style={[
                    styles.checkRow,
                    {
                      backgroundColor: checked ? colors.SUCCESS + '12' : colors.BG_ELEVATED,
                      borderColor: checked ? colors.SUCCESS + '44' : colors.BG_BORDER,
                    },
                  ]}>
                  <View
                    style={[
                      styles.checkbox,
                      {
                        borderColor: checked ? colors.SUCCESS : colors.TEXT_MUTED,
                        backgroundColor: checked ? colors.SUCCESS : 'transparent',
                      },
                    ]}>
                    {checked && <AppIcon name="check" size={12} color="#FFFFFF" />}
                  </View>
                  <Text
                    style={[
                      styles.checkText,
                      {color: checked ? colors.TEXT_MUTED : colors.TEXT_PRIMARY},
                      checked && styles.checkTextDone,
                    ]}>
                    {cleaned}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {onAskAiTutor && (
            <TouchableOpacity
              onPress={() => {
                onClose();
                onAskAiTutor(
                  slot.materialId,
                  `Explain "${topicName}" in ${subjectName} step-by-step and give me 2 practice questions.`,
                );
              }}
              style={[
                styles.tutorBtn,
                {backgroundColor: colors.BG_SURFACE, borderColor: colors.PRIMARY + '55'},
              ]}>
              <AppIcon name="message-square" size={16} color={colors.PRIMARY_LIGHT} />
              <Text style={[styles.tutorBtnText, {color: colors.PRIMARY_LIGHT}]}>
                Ask AI Tutor for help on this topic
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Bottom CTA */}
        <View
          style={[
            styles.footer,
            {borderTopColor: colors.BG_BORDER, backgroundColor: colors.BG_SURFACE},
          ]}>
          <TouchableOpacity
            onPress={() => {
              stopMobileSoundscape();
              const elapsedMin = Math.max(1, Math.round((totalSeconds - secondsLeft) / 60));
              focusApi.logSession({
                subjectId: slot.subject?.id,
                topic: topicName,
                mode: durationMinutes >= 45 ? 'DEEP_50' : 'POMODORO_25',
                focusMinutes: elapsedMin,
                breakMinutes: 5,
                distractionCount: distractions,
                soundscape,
                completed: true,
              }).catch(() => {});
              onFinishAndSubmitProof();
            }}
            style={[styles.finishBtn, {backgroundColor: colors.SUCCESS}]}>
            <AppIcon name="upload-cloud" size={18} color="#FFFFFF" />
            <Text style={styles.finishBtnText}>Finish Session & Submit Proof</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM + 4,
    borderBottomWidth: 1,
  },
  brandRow: {flexDirection: 'row', alignItems: 'center', gap: 8},
  liveDot: {width: 8, height: 8, borderRadius: 4},
  brandLabel: {fontSize: 12, fontWeight: '800', letterSpacing: 0.8},
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.FULL,
    borderWidth: 1,
  },
  exitText: {fontSize: 12, fontWeight: '700'},
  body: {padding: SPACING.MD, paddingBottom: 32, gap: SPACING.MD},
  subjectWrap: {alignItems: 'center', paddingVertical: SPACING.SM},
  subjectPill: {fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 6},
  topicTitle: {fontSize: 20, fontWeight: '800', textAlign: 'center', lineHeight: 27},
  sourceRow: {flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6},
  sourceText: {fontSize: 12},
  timerCard: {
    borderRadius: RADIUS.XL,
    borderWidth: 1,
    padding: SPACING.LG,
    alignItems: 'center',
  },
  timerDigits: {
    fontSize: 52,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  timerCaption: {fontSize: 13, marginTop: 4, marginBottom: SPACING.MD, textAlign: 'center'},
  progressTrack: {
    width: '100%',
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: SPACING.LG,
  },
  progressFill: {height: '100%', borderRadius: 3},
  timerActions: {flexDirection: 'row', gap: SPACING.SM},
  timerPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
  },
  timerPrimaryText: {color: '#FFFFFF', fontWeight: '700', fontSize: 14},
  timerResetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  timerResetText: {fontWeight: '700', fontSize: 14},
  checklistCard: {borderRadius: RADIUS.LG, borderWidth: 1, padding: SPACING.MD, gap: SPACING.SM},
  checklistHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  checklistTitle: {fontSize: 15, fontWeight: '700'},
  checklistProgress: {fontSize: 12, fontWeight: '700'},
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: SPACING.SM + 2,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkText: {flex: 1, fontSize: 13.5, lineHeight: 20},
  checkTextDone: {textDecorationLine: 'line-through'},
  tutorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  tutorBtnText: {fontSize: 13.5, fontWeight: '700'},
  footer: {padding: SPACING.MD, borderTopWidth: 1},
  finishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: RADIUS.MD,
  },
  finishBtnText: {color: '#FFFFFF', fontSize: 15, fontWeight: '800'},
});
