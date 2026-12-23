import React, {useState, useEffect, useMemo} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  TextInput,
} from 'react-native';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {format, parseISO, differenceInDays} from 'date-fns';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Button} from '@/components/common/Button';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {useSubjects, useProfile, useUpdateProfile} from '@/hooks/useStudent';
import {useGenerateTimetable} from '@/hooks/useTimetable';
import {useAuthStore} from '@/stores/authStore';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {StudyTimePicker} from '@/components/common/StudyTimePicker';
import {getErrorMessage} from '@/utils/errorHandler';
import type {SubjectResponse} from '@/types/student.types';

function isValidIsoDate(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return false;
  const parsed = parseISO(raw.trim());
  return !Number.isNaN(parsed.getTime()) && format(parsed, 'yyyy-MM-dd') === raw.trim();
}

const STUDY_STYLES: Array<{
  value: 'intense' | 'balanced' | 'relaxed';
  label: string;
  duration: string;
  description: string;
}> = [
  {
    value: 'intense',
    label: 'Intense Focus',
    duration: '90 min sessions',
    description: 'Deep uninterrupted blocks for complex technical topics',
  },
  {
    value: 'balanced',
    label: 'Balanced (Recommended)',
    duration: '60 min sessions',
    description: 'Steady pace mixing new material coverage and practice',
  },
  {
    value: 'relaxed',
    label: 'Relaxed Pace',
    duration: '45 min sessions',
    description: 'Shorter spaced intervals with lighter cognitive load',
  },
];

const HOUR_CHOICES = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
const DURATION_OPTIONS = [
  {label: '1 week', days: 7},
  {label: '2 weeks', days: 14},
  {label: '3 weeks', days: 21},
  {label: '4 weeks', days: 28},
  {label: '6 weeks', days: 42},
];

export function TimetableGenerateScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const {data: subjects = []} = useSubjects();
  const {data: fetchedProfile} = useProfile();
  const storeStudent = useAuthStore(s => s.student);
  const student = fetchedProfile || storeStudent;

  const {mutate: generateTimetable, isPending: isGenerating} = useGenerateTimetable();
  const {mutateAsync: saveProfileAsync} = useUpdateProfile();

  const activeSubjects = useMemo<SubjectResponse[]>(
    () => subjects.filter((s: SubjectResponse) => !s.isCompleted),
    [subjects],
  );

  const [step, setStep] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hasInitializedSubjects, setHasInitializedSubjects] = useState(false);

  const savedHours = student?.availableHoursPerDay ?? 2;
  const savedWindowEnum = student?.preferredStudyTime ?? 'EVENING';

  const [studyWindow, setStudyWindow] = useState<string>(savedWindowEnum);
  const [hasEditedWindow, setHasEditedWindow] = useState(false);
  const [hoursPerDay, setHoursPerDay] = useState<number>(savedHours);
  const [hasEditedHours, setHasEditedHours] = useState(false);
  const [style, setStyle] = useState<'intense' | 'balanced' | 'relaxed'>('balanced');
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [useDeadlines, setUseDeadlines] = useState(true);
  const [durationDays, setDurationDays] = useState(14);
  const [targetDeadlineDate, setTargetDeadlineDate] = useState('');
  const [subjectSyllabi, setSubjectSyllabi] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!hasInitializedSubjects && activeSubjects.length > 0) {
      setSelectedIds(activeSubjects.map((s: SubjectResponse) => s.id));
      setHasInitializedSubjects(true);
    }
  }, [activeSubjects, hasInitializedSubjects]);

  useEffect(() => {
    if (!hasEditedHours && student?.availableHoursPerDay != null) {
      setHoursPerDay(student.availableHoursPerDay);
    }
  }, [student?.availableHoursPerDay, hasEditedHours]);

  useEffect(() => {
    if (!hasEditedWindow && student?.preferredStudyTime) {
      setStudyWindow(student.preferredStudyTime);
    }
  }, [student?.preferredStudyTime, hasEditedWindow]);

  const period = calcStudyPeriod(studyWindow, hoursPerDay);

  const furthestExamDate = useMemo(() => {
    if (!isValidIsoDate(startDate)) return null;
    const start = parseISO(startDate.trim());
    const dates = activeSubjects
      .filter((s: SubjectResponse) => selectedIds.includes(s.id) && s.nextExamDate)
      .map((s: SubjectResponse) => parseISO(s.nextExamDate!))
      .filter((d: Date) => !isNaN(d.getTime()) && d >= start);
    if (dates.length === 0) return null;
    return dates.reduce((a: Date, b: Date) => (a >= b ? a : b));
  }, [activeSubjects, selectedIds, startDate]);

  const horizonSummary = useMemo(() => {
    if (!isValidIsoDate(startDate)) {
      return `${durationDays} days fallback horizon`;
    }
    const start = parseISO(startDate.trim());
    if (!useDeadlines && isValidIsoDate(targetDeadlineDate)) {
      const target = parseISO(targetDeadlineDate.trim());
      const days = Math.max(1, differenceInDays(target, start));
      return `Until ${format(target, 'MMM d, yyyy')} (${days} days)`;
    }
    if (useDeadlines && furthestExamDate) {
      const days = Math.max(1, differenceInDays(furthestExamDate, start));
      return `Until exam on ${format(furthestExamDate, 'MMM d, yyyy')} (${days} days)`;
    }
    return `${durationDays} days fallback horizon`;
  }, [useDeadlines, targetDeadlineDate, furthestExamDate, durationDays, startDate]);

  const toggleSubject = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id],
    );
  };

  const handleGenerate = async () => {
    if (selectedIds.length === 0) {
      Alert.alert('Select Subjects', 'Please select at least one subject to build a schedule.');
      setStep(1);
      return;
    }
    const cleanStart = startDate.trim();
    if (!isValidIsoDate(cleanStart)) {
      Alert.alert('Invalid Start Date', 'Please enter a valid start date in YYYY-MM-DD format.');
      setStep(4);
      return;
    }
    const trimmedTarget = targetDeadlineDate.trim();
    if (!useDeadlines && trimmedTarget.length > 0) {
      if (!isValidIsoDate(trimmedTarget)) {
        Alert.alert('Invalid Target Date', 'Please enter a valid target date in YYYY-MM-DD format.');
        setStep(4);
        return;
      }
      if (trimmedTarget < cleanStart) {
        Alert.alert('Invalid Target Date', 'Target deadline must be on or after the start date.');
        setStep(4);
        return;
      }
    }

    const cleanTarget =
      !useDeadlines && trimmedTarget && isValidIsoDate(trimmedTarget)
        ? trimmedTarget
        : undefined;

    if (hasEditedWindow || hasEditedHours) {
      try {
        await saveProfileAsync({
          preferredStudyTime: studyWindow,
          availableHoursPerDay: hoursPerDay,
        });
      } catch (err) {
        Alert.alert('Could Not Sync Study Window', getErrorMessage(err));
        return;
      }
    }

    const syllabiPayload: Record<string, string> = {};
    for (const id of selectedIds) {
      const sub = activeSubjects.find((s: SubjectResponse) => s.id === id);
      const val = (subjectSyllabi[id] ?? sub?.syllabus ?? '').trim();
      if (val) syllabiPayload[id] = val;
    }

    generateTimetable(
      {
        subjectIds: selectedIds,
        availableHoursPerDay: hoursPerDay,
        style,
        startDate: cleanStart,
        durationDays: cleanTarget
          ? Math.max(1, differenceInDays(parseISO(cleanTarget), parseISO(cleanStart)))
          : durationDays,
        useDeadlines,
        targetDeadlineDate: cleanTarget,
        subjectSyllabi: Object.keys(syllabiPayload).length ? syllabiPayload : undefined,
      },
      {
        onSuccess: () => {
          Alert.alert('AI Plan Generated', 'Your personalized material-driven timetable is ready.');
          navigation.goBack();
        },
        onError: err => {
          Alert.alert('Generation Failed', getErrorMessage(err));
        },
      },
    );
  };

  const stepLabels = ['Subjects', 'Hours', 'Style', 'Horizon', 'Review'];

  return (
    <SafeAreaView style={[styles.container, {backgroundColor: colors.BG_DEEP}]} edges={['top']}>
      <ScreenHeader
        title="Generate AI Timetable"
        subtitle="Material & exam-driven schedule builder"
        showBack
      />

      {/* Stepper Indicator */}
      <View style={[styles.stepperRow, {borderBottomColor: colors.BG_BORDER}]}>
        {stepLabels.map((lbl, idx) => {
          const num = idx + 1;
          const active = step === num;
          const done = step > num;
          return (
            <TouchableOpacity
              key={lbl}
              onPress={() => setStep(num)}
              style={styles.stepPillWrap}>
              <View
                style={[
                  styles.stepCircle,
                  {
                    backgroundColor: done || active ? colors.PRIMARY : colors.BG_ELEVATED,
                    borderColor: done || active ? colors.PRIMARY : colors.BG_BORDER,
                  },
                ]}>
                {done ? (
                  <AppIcon name="check" size={12} color="#FFFFFF" />
                ) : (
                  <Text
                    style={[
                      styles.stepNum,
                      {color: active ? '#FFFFFF' : colors.TEXT_SECONDARY},
                    ]}>
                    {num}
                  </Text>
                )}
              </View>
              <Text
                style={[
                  styles.stepLabel,
                  {color: active ? colors.PRIMARY_LIGHT : colors.TEXT_MUTED},
                ]}>
                {lbl}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {/* STEP 1: SUBJECTS */}
        {step === 1 && (
          <Card>
            <View style={styles.cardTitleRow}>
              <Text style={[styles.stepHeading, {color: colors.TEXT_PRIMARY}]}>
                1. Which subjects should AI schedule?
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setSelectedIds(
                    selectedIds.length === activeSubjects.length
                      ? []
                      : activeSubjects.map((s: SubjectResponse) => s.id),
                  )
                }>
                <Text style={[styles.linkText, {color: colors.PRIMARY_LIGHT}]}>
                  {selectedIds.length === activeSubjects.length ? 'Clear' : 'Select All'}
                </Text>
              </TouchableOpacity>
            </View>

            {activeSubjects.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={[styles.helperText, {color: colors.TEXT_SECONDARY}]}>
                  You have no active subjects yet. Add a subject first before generating your schedule.
                </Text>
                <Button
                  label="Go to Subjects"
                  onPress={() => navigation.navigate('Subjects')}
                  style={{marginTop: SPACING.MD}}
                />
              </View>
            ) : (
              activeSubjects.map((sub: SubjectResponse) => {
                const selected = selectedIds.includes(sub.id);
                return (
                  <TouchableOpacity
                    key={sub.id}
                    onPress={() => toggleSubject(sub.id)}
                    style={[
                      styles.subjectRow,
                      {
                        backgroundColor: selected
                          ? colors.PRIMARY + '14'
                          : colors.BG_ELEVATED,
                        borderColor: selected ? colors.PRIMARY : colors.BG_BORDER,
                      },
                    ]}>
                    <View
                      style={[
                        styles.colorDot,
                        {backgroundColor: sub.color || colors.PRIMARY},
                      ]}
                    />
                    <View style={{flex: 1}}>
                      <Text style={[styles.subName, {color: colors.TEXT_PRIMARY}]}>
                        {sub.subjectName}
                      </Text>
                      <Text style={[styles.subMeta, {color: colors.TEXT_SECONDARY}]}>
                        Difficulty {sub.difficultyLevel ?? 3}/5
                        {sub.nextExamDate ? ` · Exam ${sub.nextExamDate}` : ''}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.checkbox,
                        {
                          backgroundColor: selected ? colors.PRIMARY : 'transparent',
                          borderColor: selected ? colors.PRIMARY : colors.TEXT_MUTED,
                        },
                      ]}>
                      {selected && <AppIcon name="check" size={13} color="#FFFFFF" />}
                    </View>
                  </TouchableOpacity>
                );
              })
            )}

            {selectedIds.length > 0 && (
              <View style={{marginTop: 14, borderTopWidth: 1, borderTopColor: colors.BG_BORDER, paddingTop: 12, gap: 10}}>
                <Text style={[styles.fieldLabel, {color: colors.TEXT_PRIMARY, marginTop: 0}]}>
                  Syllabus per Subject (Optional — AI fills if blank)
                </Text>
                {activeSubjects
                  .filter((sub: SubjectResponse) => selectedIds.includes(sub.id))
                  .map((sub: SubjectResponse) => {
                    const currentVal = subjectSyllabi[sub.id] ?? sub.syllabus ?? '';
                    return (
                      <View key={`syl-${sub.id}`} style={{gap: 4}}>
                        <Text style={{fontSize: 12, fontWeight: '700', color: colors.PRIMARY}}>
                          {sub.subjectName} · {currentVal.trim() ? 'Using syllabus' : 'AI auto-topics'}
                        </Text>
                        <TextInput
                          value={currentVal}
                          onChangeText={txt => setSubjectSyllabi(prev => ({...prev, [sub.id]: txt}))}
                          multiline
                          numberOfLines={2}
                          placeholder={`Topics/units for ${sub.subjectName} (or leave blank for AI)`}
                          placeholderTextColor={colors.TEXT_MUTED}
                          style={{
                            borderWidth: 1,
                            borderColor: colors.BG_BORDER,
                            backgroundColor: colors.BG_ELEVATED,
                            color: colors.TEXT_PRIMARY,
                            borderRadius: RADIUS.MD,
                            paddingHorizontal: 10,
                            paddingVertical: 8,
                            fontSize: 12.5,
                            minHeight: 54,
                            textAlignVertical: 'top',
                          }}
                        />
                      </View>
                    );
                  })}
              </View>
            )}
          </Card>
        )}

        {/* STEP 2: DAILY STUDY HOURS */}
        {step === 2 && (
          <Card>
            <Text style={[styles.stepHeading, {color: colors.TEXT_PRIMARY}]}>
              2. Daily Study Target
            </Text>
            <Text style={[styles.helperText, {color: colors.TEXT_SECONDARY}]}>
              Preloaded from your synced Settings ({savedHours}h/day, starts {period.startFormatted}).
            </Text>

            <View style={styles.hoursChipGrid}>
              {HOUR_CHOICES.map(h => {
                const active = hoursPerDay === h;
                return (
                  <TouchableOpacity
                    key={h}
                    onPress={() => {
                      setHasEditedHours(true);
                      setHoursPerDay(h);
                    }}
                    style={[
                      styles.hourChip,
                      {
                        backgroundColor: active ? colors.PRIMARY : colors.BG_ELEVATED,
                        borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.hourChipText,
                        {color: active ? '#FFFFFF' : colors.TEXT_PRIMARY},
                      ]}>
                      {h}h
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.fieldLabel, {color: colors.TEXT_SECONDARY}]}>
              Study Start Window (Synced with Settings)
            </Text>
            <StudyTimePicker
              value={studyWindow}
              onChange={val => {
                setHasEditedWindow(true);
                setStudyWindow(val);
              }}
              hoursPerDay={hoursPerDay}
            />

            <View
              style={[
                styles.previewBanner,
                {
                  backgroundColor: colors.PRIMARY + '12',
                  borderColor: colors.PRIMARY + '44',
                  marginTop: SPACING.MD,
                },
              ]}>
              <AppIcon name="clock" size={16} color={colors.PRIMARY} />
              <View style={{flex: 1}}>
                <Text style={[styles.previewTitle, {color: colors.TEXT_PRIMARY}]}>
                  Daily Study Window: {period.label}
                </Text>
                <Text style={[styles.previewSub, {color: colors.TEXT_SECONDARY}]}>
                  Starts {period.startFormatted} · {hoursPerDay}h/day
                </Text>
              </View>
            </View>
          </Card>
        )}

        {/* STEP 3: STUDY STYLE */}
        {step === 3 && (
          <Card>
            <Text style={[styles.stepHeading, {color: colors.TEXT_PRIMARY}]}>
              3. Preferred Session Style
            </Text>
            {STUDY_STYLES.map(opt => {
              const selected = style === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => setStyle(opt.value)}
                  style={[
                    styles.styleCard,
                    {
                      backgroundColor: selected ? colors.PRIMARY + '14' : colors.BG_ELEVATED,
                      borderColor: selected ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <View style={styles.styleTopRow}>
                    <Text style={[styles.styleTitle, {color: colors.TEXT_PRIMARY}]}>
                      {opt.label}
                    </Text>
                    <Text style={[styles.styleDuration, {color: colors.PRIMARY_LIGHT}]}>
                      {opt.duration}
                    </Text>
                  </View>
                  <Text style={[styles.subMeta, {color: colors.TEXT_SECONDARY}]}>
                    {opt.description}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </Card>
        )}

        {/* STEP 4: HORIZON */}
        {step === 4 && (
          <Card>
            <Text style={[styles.stepHeading, {color: colors.TEXT_PRIMARY}]}>
              4. Schedule Horizon & Deadlines
            </Text>

            <Text style={[styles.fieldLabel, {color: colors.TEXT_SECONDARY}]}>
              Start Date (YYYY-MM-DD)
            </Text>
            <TextInput
              value={startDate}
              onChangeText={setStartDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.TEXT_MUTED}
              style={[
                styles.dateInput,
                {
                  color: colors.TEXT_PRIMARY,
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}
            />

            <Text style={[styles.fieldLabel, {color: colors.TEXT_SECONDARY}]}>
              Deadline Mode
            </Text>
            <View style={styles.modeRow}>
              <TouchableOpacity
                onPress={() => setUseDeadlines(true)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: useDeadlines ? colors.PRIMARY : colors.BG_ELEVATED,
                    borderColor: useDeadlines ? colors.PRIMARY : colors.BG_BORDER,
                  },
                ]}>
                <Text style={{color: useDeadlines ? '#FFFFFF' : colors.TEXT_PRIMARY, fontWeight: '700'}}>
                  Use Exam Dates
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setUseDeadlines(false)}
                style={[
                  styles.modeBtn,
                  {
                    backgroundColor: !useDeadlines ? colors.PRIMARY : colors.BG_ELEVATED,
                    borderColor: !useDeadlines ? colors.PRIMARY : colors.BG_BORDER,
                  },
                ]}>
                <Text style={{color: !useDeadlines ? '#FFFFFF' : colors.TEXT_PRIMARY, fontWeight: '700'}}>
                  Custom Target Date
                </Text>
              </TouchableOpacity>
            </View>

            {!useDeadlines && (
              <>
                <Text style={[styles.fieldLabel, {color: colors.TEXT_SECONDARY}]}>
                  Target Deadline (optional YYYY-MM-DD)
                </Text>
                <TextInput
                  value={targetDeadlineDate}
                  onChangeText={setTargetDeadlineDate}
                  placeholder="e.g. 2026-12-30"
                  placeholderTextColor={colors.TEXT_MUTED}
                  style={[
                    styles.dateInput,
                    {
                      color: colors.TEXT_PRIMARY,
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}
                />
              </>
            )}

            <Text style={[styles.fieldLabel, {color: colors.TEXT_SECONDARY}]}>
              Fallback Duration (when no exam is scheduled)
            </Text>
            <View style={styles.hoursChipGrid}>
              {DURATION_OPTIONS.map(d => {
                const active = durationDays === d.days;
                return (
                  <TouchableOpacity
                    key={d.days}
                    onPress={() => setDurationDays(d.days)}
                    style={[
                      styles.hourChip,
                      {
                        backgroundColor: active ? colors.PRIMARY : colors.BG_ELEVATED,
                        borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                      },
                    ]}>
                    <Text style={{color: active ? '#FFFFFF' : colors.TEXT_PRIMARY, fontWeight: '700'}}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>
        )}

        {/* STEP 5: REVIEW */}
        {step === 5 && (
          <Card>
            <Text style={[styles.stepHeading, {color: colors.TEXT_PRIMARY}]}>
              5. Review & Generate Plan
            </Text>
            <Text style={[styles.helperText, {color: colors.TEXT_SECONDARY}]}>
              The AI planner reads your uploaded study materials, extracts topic sequences, weighs marks & exam urgency, and builds your synced cross-platform schedule.
            </Text>

            <View style={[styles.reviewBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
              <View style={styles.reviewRow}>
                <Text style={[styles.reviewKey, {color: colors.TEXT_SECONDARY}]}>Subjects</Text>
                <Text style={[styles.reviewVal, {color: colors.TEXT_PRIMARY}]}>{selectedIds.length} selected</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={[styles.reviewKey, {color: colors.TEXT_SECONDARY}]}>Daily Window</Text>
                <Text style={[styles.reviewVal, {color: colors.PRIMARY_LIGHT}]}>{period.label} ({hoursPerDay}h/day)</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={[styles.reviewKey, {color: colors.TEXT_SECONDARY}]}>Style</Text>
                <Text style={[styles.reviewVal, {color: colors.TEXT_PRIMARY}]}>{style}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={[styles.reviewKey, {color: colors.TEXT_SECONDARY}]}>Start Date</Text>
                <Text style={[styles.reviewVal, {color: colors.TEXT_PRIMARY}]}>{startDate}</Text>
              </View>
              <View style={styles.reviewRow}>
                <Text style={[styles.reviewKey, {color: colors.TEXT_SECONDARY}]}>Horizon</Text>
                <Text style={[styles.reviewVal, {color: colors.TEXT_PRIMARY}]}>{horizonSummary}</Text>
              </View>
            </View>

            <Button
              label={isGenerating ? 'Generating AI Schedule...' : 'Generate Material-Driven Plan'}
              onPress={handleGenerate}
              loading={isGenerating}
              style={{marginTop: SPACING.MD}}
            />
          </Card>
        )}
      </ScrollView>

      {/* Bottom Step Navigation — lifted clear of the floating AppTabs dock */}
      <View
        style={[
          styles.navFooter,
          {
            borderColor: colors.BG_BORDER,
            backgroundColor: colors.BG_SURFACE,
            marginBottom: 76 + Math.max(insets.bottom, 10),
          },
        ]}>
        <Button
          label={step === 1 ? 'Cancel' : 'Back'}
          variant="secondary"
          onPress={() => (step === 1 ? navigation.goBack() : setStep(step - 1))}
          style={{flex: 1}}
        />
        {step < 5 ? (
          <Button
            label="Next"
            onPress={() => setStep(step + 1)}
            style={{flex: 1}}
          />
        ) : (
          <Button
            label="Generate Now"
            loading={isGenerating}
            onPress={handleGenerate}
            style={{flex: 1}}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.MD,
    paddingVertical: SPACING.SM + 2,
    borderBottomWidth: 1,
  },
  stepPillWrap: {alignItems: 'center', gap: 4},
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNum: {fontSize: 12, fontWeight: '800'},
  stepLabel: {fontSize: 10, fontWeight: '700'},
  content: {padding: SPACING.MD, paddingBottom: 32, gap: SPACING.MD},
  cardTitleRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.SM},
  stepHeading: {fontSize: 16, fontWeight: '800', marginBottom: 6},
  helperText: {fontSize: 13, lineHeight: 19, marginBottom: SPACING.MD},
  linkText: {fontSize: 13, fontWeight: '700'},
  emptyBox: {paddingVertical: SPACING.MD},
  subjectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.SM + 2,
    padding: SPACING.SM + 4,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    marginBottom: SPACING.SM,
  },
  colorDot: {width: 10, height: 10, borderRadius: 5},
  subName: {fontSize: 14.5, fontWeight: '700'},
  subMeta: {fontSize: 12, marginTop: 2},
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoursChipGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.SM, marginBottom: SPACING.MD},
  hourChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  hourChipText: {fontSize: 14, fontWeight: '700'},
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: SPACING.MD,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  previewTitle: {fontSize: 13.5, fontWeight: '700'},
  previewSub: {fontSize: 12, marginTop: 2},
  styleCard: {
    padding: SPACING.MD,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    marginBottom: SPACING.SM,
  },
  styleTopRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4},
  styleTitle: {fontSize: 15, fontWeight: '700'},
  styleDuration: {fontSize: 12, fontWeight: '700'},
  fieldLabel: {fontSize: 12.5, fontWeight: '700', marginBottom: 6, marginTop: 6},
  dateInput: {
    borderWidth: 1,
    borderRadius: RADIUS.MD,
    paddingHorizontal: SPACING.MD,
    paddingVertical: 11,
    fontSize: 14,
    marginBottom: SPACING.MD,
  },
  modeRow: {flexDirection: 'row', gap: SPACING.SM, marginBottom: SPACING.MD},
  modeBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
    borderWidth: 1,
  },
  reviewBox: {
    borderRadius: RADIUS.MD,
    borderWidth: 1,
    padding: SPACING.MD,
    gap: 10,
  },
  reviewRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12},
  reviewKey: {fontSize: 13, fontWeight: '600'},
  reviewVal: {fontSize: 13, fontWeight: '700', flexShrink: 1, textAlign: 'right'},
  navFooter: {
    flexDirection: 'row',
    gap: SPACING.SM,
    marginHorizontal: 14,
    padding: SPACING.SM + 4,
    borderRadius: RADIUS.XL,
    borderWidth: 1,
  },
});
