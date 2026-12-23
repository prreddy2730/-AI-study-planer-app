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
import {useUpcomingExams} from '@/hooks/useExams';
import {mockExamApi, type MockExam} from '@/api/features.api';
import {SPACING, RADIUS} from '@/constants/theme';
import type {SubjectResponse} from '@/types/student.types';
import type {ExamResponse} from '@/types/exam.types';

export function MockExamScreen() {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const {data: subjects = []} = useSubjects();
  const {data: exams = []} = useUpcomingExams();
  const {data: papers = [], isLoading} = useQuery<MockExam[]>({
    queryKey: ['mock-exams'],
    queryFn: mockExamApi.list,
  });

  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');
  const [topicsInput, setTopicsInput] = useState('');
  const [questionCount, setQuestionCount] = useState(10);
  const [activePaper, setActivePaper] = useState<MockExam | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [editingPaperId, setEditingPaperId] = useState<string | null>(null);
  const [editPaperTitle, setEditPaperTitle] = useState('');
  const startMsRef = useRef<number>(Date.now());

  const renamePaperMut = useMutation({
    mutationFn: ({id, title}: {id: string; title: string}) =>
      mockExamApi.update(id, {title}),
    onSuccess: () => {
      setEditingPaperId(null);
      qc.invalidateQueries({queryKey: ['mock-exams']});
    },
  });

  const deletePaperMut = useMutation({
    mutationFn: mockExamApi.remove,
    onSuccess: (_, id) => {
      if (activePaper?.id === id) setActivePaper(null);
      qc.invalidateQueries({queryKey: ['mock-exams']});
    },
  });

  const genMutation = useMutation({
    mutationFn: mockExamApi.generate,
    onSuccess: paper => {
      setActivePaper(paper);
      setAnswers({});
      setSecondsLeft((paper.durationMinutes || 20) * 60);
      startMsRef.current = Date.now();
      qc.invalidateQueries({queryKey: ['mock-exams']});
    },
  });

  const submitMutation = useMutation({
    mutationFn: ({id, ans, elapsed}: {id: string; ans: Record<string, number>; elapsed: number}) =>
      mockExamApi.submit(id, ans, elapsed),
    onSuccess: graded => {
      setActivePaper(graded);
      qc.invalidateQueries({queryKey: ['mock-exams']});
    },
  });

  useEffect(() => {
    if (!activePaper || activePaper.status === 'COMPLETED' || secondsLeft <= 0) return;
    const id = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) {
          const elapsed = Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000));
          submitMutation.mutate({id: activePaper.id, ans: answers, elapsed});
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [activePaper, secondsLeft, answers, submitMutation]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isCompleted = activePaper?.status === 'COMPLETED';

  return (
    <SafeAreaView style={[styles.safe, {backgroundColor: colors.BG_DEEP}]} edges={['top']}>
      <ScreenHeader
        title="Mock Exam Simulator"
        subtitle="Timed practice papers, section breakdown & weak topics"
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!activePaper ? (
          <>
            <Card style={styles.card}>
              <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>Generate Syllabus-Weighted Paper</Text>
              <TextInput
                value={topicsInput}
                onChangeText={setTopicsInput}
                placeholder="Syllabus topics (optional, e.g., Normalization, SQL)"
                placeholderTextColor={colors.TEXT_MUTED}
                style={[styles.input, {color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
              />

              <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>Link Subject</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
                {subjects.map((sub: SubjectResponse) => {
                  const sel = selectedSubjectId === sub.id;
                  return (
                    <TouchableOpacity
                      key={sub.id}
                      onPress={() => setSelectedSubjectId(sel ? '' : sub.id)}
                      style={[
                        styles.chip,
                        {backgroundColor: sel ? colors.PRIMARY + '1F' : colors.BG_ELEVATED, borderColor: sel ? colors.PRIMARY : colors.BG_BORDER},
                      ]}>
                      <Text style={[styles.chipTxt, {color: sel ? colors.PRIMARY : colors.TEXT_SECONDARY}]}>
                        {sub.subjectName}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {exams.length > 0 && (
                <>
                  <Text style={[styles.label, {color: colors.TEXT_SECONDARY}]}>Target Upcoming Exam</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
                    {exams.map((ex: ExamResponse) => {
                      const sel = selectedExamId === ex.id;
                      return (
                        <TouchableOpacity
                          key={ex.id}
                          onPress={() => setSelectedExamId(sel ? '' : ex.id)}
                          style={[
                            styles.chip,
                            {backgroundColor: sel ? colors.PRIMARY + '1F' : colors.BG_ELEVATED, borderColor: sel ? colors.PRIMARY : colors.BG_BORDER},
                          ]}>
                          <Text style={[styles.chipTxt, {color: sel ? colors.PRIMARY : colors.TEXT_SECONDARY}]}>
                            {ex.examName || ex.subject?.subjectName || 'Exam'}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <View style={styles.rowGap}>
                {[5, 10, 15].map(cnt => (
                  <TouchableOpacity
                    key={cnt}
                    onPress={() => setQuestionCount(cnt)}
                    style={[
                      styles.chip,
                      {backgroundColor: questionCount === cnt ? colors.PRIMARY + '1F' : colors.BG_ELEVATED, borderColor: questionCount === cnt ? colors.PRIMARY : colors.BG_BORDER},
                    ]}>
                    <Text style={[styles.chipTxt, {color: questionCount === cnt ? colors.PRIMARY : colors.TEXT_SECONDARY}]}>
                      {cnt} Qs ({cnt * 2}m)
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                disabled={genMutation.isPending}
                onPress={() =>
                  genMutation.mutate({
                    examId: selectedExamId || undefined,
                    subjectId: selectedSubjectId || undefined,
                    syllabusTopics: topicsInput.trim() || undefined,
                    questionCount,
                    durationMinutes: questionCount * 2,
                  })
                }
                style={[styles.primaryBtn, {backgroundColor: colors.PRIMARY}]}>
                {genMutation.isPending ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <AppIcon name="zap" size={16} color="#FFF" />
                )}
                <Text style={styles.primaryTxt}>
                  {genMutation.isPending ? 'Generating Mock Paper...' : 'Start Timed Mock Exam'}
                </Text>
              </TouchableOpacity>
            </Card>

            <Card style={styles.card}>
              <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>Past Mock Papers</Text>
              {isLoading ? (
                <ActivityIndicator color={colors.PRIMARY} />
              ) : papers.length === 0 ? (
                <Text style={[styles.sub, {color: colors.TEXT_MUTED}]}>No mock papers taken yet.</Text>
              ) : (
                papers.map((p: MockExam) => (
                  <View key={p.id} style={[styles.rowItem, {borderColor: colors.BG_BORDER}]}>
                    {editingPaperId === p.id ? (
                      <View style={{flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8}}>
                        <TextInput
                          value={editPaperTitle}
                          onChangeText={setEditPaperTitle}
                          style={[styles.input, {flex: 1, marginBottom: 0, paddingVertical: 6, color: colors.TEXT_PRIMARY, backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}
                        />
                        <TouchableOpacity
                          onPress={() => editPaperTitle.trim() && renamePaperMut.mutate({id: p.id, title: editPaperTitle.trim()})}
                          style={[styles.chip, {backgroundColor: colors.PRIMARY, borderColor: colors.PRIMARY}]}>
                          <Text style={[styles.chipTxt, {color: '#FFF'}]}>Save</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setEditingPaperId(null)}>
                          <AppIcon name="x" size={16} color={colors.TEXT_MUTED} />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <>
                        <TouchableOpacity
                          style={{flex: 1}}
                          onPress={() => {
                            setActivePaper(p);
                            setAnswers(p.submittedAnswers ?? {});
                            setSecondsLeft((p.durationMinutes || 20) * 60);
                            startMsRef.current = Date.now();
                          }}>
                          <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>{p.title}</Text>
                          <Text style={[styles.rowSub, {color: colors.TEXT_MUTED}]}>
                            {p.questions?.length ?? 0} Qs · {p.durationMinutes}m · {p.status === 'COMPLETED' ? `${p.scorePercent ?? 0}%` : 'Start'}
                          </Text>
                        </TouchableOpacity>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                          <TouchableOpacity
                            onPress={() => {
                              setEditingPaperId(p.id);
                              setEditPaperTitle(p.title);
                            }}>
                            <AppIcon name="edit-2" size={15} color={colors.PRIMARY} />
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => deletePaperMut.mutate(p.id)}>
                            <AppIcon name="trash-2" size={15} color={colors.DANGER} />
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </View>
                ))
              )}
            </Card>
          </>
        ) : (
          <Card style={styles.card}>
            <View style={styles.paperHead}>
              <View style={{flex: 1}}>
                <Text style={[styles.title, {color: colors.TEXT_PRIMARY}]}>{activePaper.title}</Text>
                <Text style={[styles.sub, {color: colors.TEXT_MUTED}]}>
                  {!isCompleted
                    ? `Time Left: ${mm}:${ss} · ${activePaper.totalMarks} Marks`
                    : `Final Score: ${activePaper.earnedMarks ?? 0}/${activePaper.totalMarks} Marks (${activePaper.scorePercent ?? 0}%)`}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setActivePaper(null)}
                style={[styles.chip, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                <Text style={[styles.chipTxt, {color: colors.TEXT_PRIMARY}]}>Back</Text>
              </TouchableOpacity>
            </View>

            {isCompleted && (
              <View style={{marginBottom: 14, gap: 8}}>
                {activePaper.diagnosisSummary ? (
                  <Text style={[styles.rowSub, {color: colors.TEXT_PRIMARY, fontSize: 12.5}]}>
                    {activePaper.diagnosisSummary}
                  </Text>
                ) : null}
                {(activePaper.sectionBreakdown ?? []).length > 0 && (
                  <>
                    <Text style={[styles.label, {color: colors.PRIMARY}]}>Section Breakdown</Text>
                    {(activePaper.sectionBreakdown ?? []).map((sec, sIdx) => (
                      <View key={`${sec.section}-${sIdx}`} style={[styles.rowItem, {borderColor: colors.BG_BORDER}]}>
                        <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>{sec.section}</Text>
                        <Text style={[styles.scoreBadge, {color: colors.PRIMARY}]}>
                          {sec.correctCount}/{sec.totalCount} ({sec.accuracyPercent}%)
                        </Text>
                      </View>
                    ))}
                  </>
                )}
                {(activePaper.weakTopics ?? []).length > 0 && (
                  <>
                    <Text style={[styles.label, {color: colors.WARNING, marginTop: 6}]}>Weak Topic Diagnosis</Text>
                    {(activePaper.weakTopics ?? []).map((wt, wIdx) => (
                      <View key={`${wt.topic}-${wIdx}`} style={[styles.weakBox, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.WARNING}]}>
                        <Text style={[styles.rowTitle, {color: colors.TEXT_PRIMARY}]}>
                          {wt.topic} ({wt.wrongCount} missed · {wt.accuracyPercent}%)
                        </Text>
                        <Text style={[styles.rowSub, {color: colors.TEXT_SECONDARY}]}>{wt.recommendation}</Text>
                      </View>
                    ))}
                  </>
                )}
              </View>
            )}

            {(activePaper.questions ?? []).map((q, qIdx) => {
              const qKey = String(q.id ?? qIdx + 1);
              const sel = activePaper.submittedAnswers?.[qKey] ?? answers[qKey];
              return (
                <View key={`q-${qKey}-${qIdx}`} style={[styles.qCard, {backgroundColor: colors.BG_ELEVATED, borderColor: colors.BG_BORDER}]}>
                  <Text style={[styles.qMeta, {color: colors.PRIMARY}]}>
                    Q{qIdx + 1} · {q.section} · {q.topic} ({q.marks}m)
                  </Text>
                  <Text style={[styles.qTxt, {color: colors.TEXT_PRIMARY}]}>{q.question}</Text>
                  {(q.options ?? []).map((opt, oi) => {
                    const isPicked = sel === oi;
                    const isRight = isCompleted && q.correctOptionIndex === oi;
                    const isWrong = isCompleted && isPicked && q.correctOptionIndex !== oi;
                    return (
                      <TouchableOpacity
                        key={`opt-${qKey}-${oi}`}
                        disabled={isCompleted}
                        onPress={() => setAnswers(prev => ({...prev, [qKey]: oi}))}
                        style={[
                          styles.optBtn,
                          {
                            borderColor: isRight ? colors.SUCCESS : isWrong ? colors.DANGER : isPicked ? colors.PRIMARY : colors.BG_BORDER,
                            backgroundColor: isRight ? colors.SUCCESS + '22' : isPicked ? colors.PRIMARY + '1F' : colors.BG_SURFACE,
                          },
                        ]}>
                        <Text style={[styles.optTxt, {color: colors.TEXT_PRIMARY}]}>{opt}</Text>
                      </TouchableOpacity>
                    );
                  })}
                  {isCompleted && q.explanation && (
                    <Text style={[styles.expTxt, {color: colors.TEXT_SECONDARY}]}>{q.explanation}</Text>
                  )}
                </View>
              );
            })}

            {!isCompleted && (
              <TouchableOpacity
                disabled={submitMutation.isPending}
                onPress={() => {
                  const elapsed = Math.max(1, Math.round((Date.now() - startMsRef.current) / 1000));
                  submitMutation.mutate({id: activePaper.id, ans: answers, elapsed});
                }}
                style={[styles.primaryBtn, {backgroundColor: colors.PRIMARY, marginTop: 12}]}>
                <AppIcon name="check-circle" size={16} color="#FFF" />
                <Text style={styles.primaryTxt}>
                  {submitMutation.isPending ? 'Grading...' : 'Submit & Auto-Grade Paper'}
                </Text>
              </TouchableOpacity>
            )}
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex: 1},
  content: {padding: SPACING.MD, gap: SPACING.MD, paddingBottom: 40},
  card: {padding: SPACING.MD},
  title: {fontSize: 16, fontWeight: '800', marginBottom: 8},
  sub: {fontSize: 12, marginBottom: 8},
  label: {fontSize: 12, fontWeight: '700', marginBottom: 6},
  input: {borderWidth: 1, borderRadius: RADIUS.MD, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 10},
  chip: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.FULL, borderWidth: 1, marginRight: 8},
  chipTxt: {fontSize: 12, fontWeight: '700'},
  rowGap: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14},
  primaryBtn: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: RADIUS.FULL},
  primaryTxt: {color: '#FFF', fontSize: 13, fontWeight: '700'},
  rowItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1},
  rowTitle: {fontSize: 13, fontWeight: '700'},
  rowSub: {fontSize: 11, marginTop: 2},
  scoreBadge: {fontSize: 14, fontWeight: '800'},
  paperHead: {flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12},
  weakBox: {padding: 10, borderRadius: RADIUS.MD, borderWidth: 1},
  qCard: {padding: 12, borderRadius: RADIUS.MD, borderWidth: 1, marginBottom: 10},
  qMeta: {fontSize: 11, fontWeight: '700', marginBottom: 4},
  qTxt: {fontSize: 14, fontWeight: '700', marginBottom: 8},
  optBtn: {padding: 10, borderRadius: RADIUS.SM, borderWidth: 1, marginBottom: 6},
  optTxt: {fontSize: 13},
  expTxt: {fontSize: 12, marginTop: 4, fontStyle: 'italic'},
});
