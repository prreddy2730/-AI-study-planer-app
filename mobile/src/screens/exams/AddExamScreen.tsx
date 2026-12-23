import {getLocalDateString} from '@/utils/dashboardStats';
import React, {useEffect, useState} from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Text,
  TouchableOpacity,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import {useForm, Controller} from 'react-hook-form';
import {z} from 'zod';
import {zodResolver} from '@hookform/resolvers/zod';
import {useCreateExam, useUpdateExam, useAllExams} from '@/hooks/useExams';
import {useSubjects} from '@/hooks/useStudent';
import {Input} from '@/components/common/Input';
import {Button} from '@/components/common/Button';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {getErrorMessage} from '@/utils/errorHandler';
import type {ExamResponse} from '@/types/exam.types';
import type {SubjectResponse} from '@/types/student.types';

const schema = z.object({
  subjectId: z.string().min(1, 'Please select a subject'),
  examName: z.string().min(1, 'Exam name is required'),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  examType: z.string().optional(),
  durationHours: z.string().optional(),
  syllabusCovered: z.string().optional(),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

const EXAM_TYPES = ['QUIZ', 'MIDTERM', 'SEMESTER', 'PRACTICAL', 'ASSIGNMENT'];
const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return getLocalDateString(d);
}

export function AddExamScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const route =
    useRoute<
      RouteProp<
        {AddExam: {examId?: string; subjectId?: string} | undefined},
        'AddExam'
      >
    >();
  const examId = route.params?.examId;
  const presetSubjectId = route.params?.subjectId;
  const isEdit = Boolean(examId);

  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    'medium',
  );
  const {data: subjects = []} = useSubjects();
  const {data: allExams} = useAllExams();
  const {mutate: createExam, isPending: isCreating} = useCreateExam();
  const {mutate: updateExam, isPending: isUpdating} = useUpdateExam();

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: {errors},
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      subjectId: presetSubjectId || '',
      examName: '',
      examDate: addDaysIso(14),
      examType: 'SEMESTER',
      durationHours: '2',
      syllabusCovered: '',
      notes: '',
    },
  });

  const selectedSubjectId = watch('subjectId');
  const selectedExamType = watch('examType');

  useEffect(() => {
    if (!isEdit && presetSubjectId) {
      setValue('subjectId', presetSubjectId);
    }
  }, [isEdit, presetSubjectId, setValue]);

  useEffect(() => {
    if (isEdit && allExams) {
      const exam = allExams.find((e: ExamResponse) => e.id === examId);
      if (exam) {
        setValue('subjectId', exam.subjectId || exam.subject?.id || '');
        setValue('examName', exam.examName ?? '');
        setValue('examDate', exam.examDate);
        setValue('examType', exam.examType ?? 'SEMESTER');
        setValue('syllabusCovered', exam.syllabusCovered ?? '');
        setValue('notes', exam.notes ?? '');
        if (
          exam.difficulty === 'easy' ||
          exam.difficulty === 'medium' ||
          exam.difficulty === 'hard'
        ) {
          setDifficulty(exam.difficulty);
        }
      }
    }
  }, [isEdit, examId, allExams, setValue]);

  const onSubmit = (data: FormData) => {
    const dur = data.durationHours ? parseFloat(data.durationHours) : undefined;
    const payload: any = {
      subjectId: data.subjectId,
      examName: data.examName.trim(),
      examDate: data.examDate.trim(),
      examType: data.examType || undefined,
      durationHours:
        dur && Number.isFinite(dur) && dur >= 0.5 ? dur : undefined,
      syllabusCovered: data.syllabusCovered?.trim() || undefined,
      difficulty,
      notes: data.notes?.trim() || undefined,
    };

    const options = {
      onSuccess: () => navigation.goBack(),
      onError: (err: unknown) => Alert.alert('Error', getErrorMessage(err)),
    };

    if (isEdit && examId) {
      updateExam({id: examId, data: payload}, options);
    } else {
      createExam(payload, options);
    }
  };

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title={isEdit ? 'Edit Exam' : 'Schedule Exam'}
        showBack
      />
      <KeyboardAvoidingView
        style={{flex: 1}}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Select Subject *
          </Text>
          {errors.subjectId && (
            <Text style={[styles.errTxt, {color: colors.DANGER}]}>
              {errors.subjectId.message}
            </Text>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipScroll}>
            {subjects.map((sub: SubjectResponse) => {
              const active = selectedSubjectId === sub.id;
              return (
                <TouchableOpacity
                  key={sub.id}
                  onPress={() => setValue('subjectId', sub.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active
                        ? colors.PRIMARY
                        : colors.BG_SURFACE,
                      borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipTxt,
                      {
                        color: active
                          ? colors.TEXT_INVERSE
                          : colors.TEXT_PRIMARY,
                      },
                    ]}>
                    {sub.subjectName}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Controller
            control={control}
            name="examName"
            render={({field: {onChange, value}}) => (
              <Input
                label="Exam Title *"
                placeholder="e.g. Midterm Assessment"
                value={value}
                onChangeText={onChange}
                error={errors.examName?.message}
              />
            )}
          />

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Quick Date Presets
          </Text>
          <View style={styles.presetRow}>
            {[
              {label: '+7 Days', days: 7},
              {label: '+14 Days', days: 14},
              {label: '+20 Days', days: 20},
              {label: '+30 Days', days: 30},
            ].map(p => (
              <TouchableOpacity
                key={p.days}
                onPress={() => setValue('examDate', addDaysIso(p.days))}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.presetTxt, {color: colors.PRIMARY}]}>
                  {p.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.row}>
            <Controller
              control={control}
              name="examDate"
              render={({field: {onChange, value}}) => (
                <Input
                  label="Exam Date *"
                  placeholder="YYYY-MM-DD"
                  value={value}
                  onChangeText={onChange}
                  error={errors.examDate?.message}
                  containerStyle={{flex: 1.5}}
                />
              )}
            />
            <Controller
              control={control}
              name="durationHours"
              render={({field: {onChange, value}}) => (
                <Input
                  label="Duration (hrs)"
                  placeholder="2"
                  keyboardType="numeric"
                  value={value ?? ''}
                  onChangeText={onChange}
                  containerStyle={{flex: 1}}
                />
              )}
            />
          </View>

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Exam Type
          </Text>
          <View style={styles.chipRow}>
            {EXAM_TYPES.map(t => {
              const active = selectedExamType === t;
              return (
                <TouchableOpacity
                  key={t}
                  onPress={() => setValue('examType', t)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active
                        ? colors.PRIMARY
                        : colors.BG_SURFACE,
                      borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipTxt,
                      {
                        color: active
                          ? colors.TEXT_INVERSE
                          : colors.TEXT_PRIMARY,
                      },
                    ]}>
                    {t}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>
            Expected Difficulty
          </Text>
          <View style={styles.chipRow}>
            {DIFFICULTIES.map(d => {
              const active = difficulty === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDifficulty(d)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active
                        ? colors.PRIMARY
                        : colors.BG_SURFACE,
                      borderColor: active ? colors.PRIMARY : colors.BG_BORDER,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.chipTxt,
                      {
                        color: active
                          ? colors.TEXT_INVERSE
                          : colors.TEXT_PRIMARY,
                        textTransform: 'capitalize',
                      },
                    ]}>
                    {d}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Controller
            control={control}
            name="syllabusCovered"
            render={({field: {onChange, value}}) => (
              <Input
                label="Syllabus Topics Covered"
                placeholder="e.g. Units 1-4, Trees, Graph Algorithms"
                value={value ?? ''}
                onChangeText={onChange}
                multiline
              />
            )}
          />

          <Controller
            control={control}
            name="notes"
            render={({field: {onChange, value}}) => (
              <Input
                label="Exam Notes / Weightage"
                placeholder="Optional room, formula sheet policy, or remarks"
                value={value ?? ''}
                onChangeText={onChange}
                multiline
              />
            )}
          />

          <Button
            label={isEdit ? 'Save Exam' : 'Schedule Exam'}
            onPress={handleSubmit(onSubmit)}
            loading={isCreating || isUpdating}
            size="lg"
            style={styles.submitBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, paddingBottom: 112, gap: SPACING.XS},
  label: {fontSize: 13, fontWeight: '600', marginTop: SPACING.SM, marginBottom: 6},
  errTxt: {fontSize: 12, marginBottom: 4},
  chipScroll: {gap: 8, paddingBottom: 8},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8},
  chip: {
    borderWidth: 1,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipTxt: {fontSize: 12, fontWeight: '700'},
  presetRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8},
  presetChip: {
    borderWidth: 1,
    borderRadius: RADIUS.SM,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  presetTxt: {fontSize: 11, fontWeight: '700'},
  row: {flexDirection: 'row', gap: SPACING.SM},
  submitBtn: {marginTop: SPACING.MD},
});
