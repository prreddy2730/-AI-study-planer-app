import {useProfile} from '@/hooks/useStudent';
import React, {useState} from 'react';
import {
  Alert,
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {useNavigation} from '@react-navigation/native';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {ErrorState} from '@/components/common/ErrorState';
import {Button} from '@/components/common/Button';
import {MarkdownText} from '@/components/ai/MarkdownText';
import {ProgressRing} from '@/components/common/ProgressRing';
import {GlassCard} from '@/components/common/GlassCard';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {useActiveTimetable} from '@/hooks/useTimetable';
import {weekMinutes} from '@/utils/dashboardStats';
import {AnimatedBarFill, FadeSlideIn, RollingNumber} from '@/components/common/Motion';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {
  usePerformanceReport,
  usePrioritySubjects,
  useAcademicReadiness,
  useAiPerformanceAnalysis,
} from '@/hooks/usePerformance';
import {useAnalyzePerformance} from '@/hooks/useAi';
import {getAllMarks, updateMarks, deleteMarks} from '@/api/marks.api';
import {QK} from '@/constants/queryKeys';
import type {MarksResponse} from '@/types/performance.types';
import type {SubjectResponse} from '@/types/student.types';

export function AnalyticsScreen() {
  const colors = useThemeColors();
  const qc = useQueryClient();
  const {data:profile}=useProfile();
  const {data:plan}=useActiveTimetable();
  const {data:marksList = [], refetch: refetchMarks} = useQuery<MarksResponse[]>({
    queryKey: QK.MARKS_ALL,
    queryFn: () => getAllMarks(0, 100),
  });
  const [editingMarkId, setEditingMarkId] = useState<string | null>(null);
  const [editObtained, setEditObtained] = useState('');
  const [editTotal, setEditTotal] = useState('');

  const invalidateMarksAndPerf = async () => {
    await Promise.all([
      qc.invalidateQueries({queryKey: QK.MARKS_ALL}),
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_REPORT}),
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_PRIORITY}),
      qc.invalidateQueries({queryKey: QK.ACADEMIC_READINESS}),
      qc.invalidateQueries({queryKey: QK.AI_ANALYSIS}),
    ]);
  };

  const handleSaveMarkEdit = async (mark: MarksResponse) => {
    const obtained = Number(editObtained);
    const total = Number(editTotal) || mark.totalMarks || 100;
    const subjectId = mark.subjectId || mark.subject?.id || '';
    if (!Number.isFinite(obtained) || !subjectId) return;
    try {
      await updateMarks(mark.id, {
        subjectId,
        examType: mark.examType,
        marksObtained: obtained,
        totalMarks: total,
        examDate: mark.examDate || new Date().toISOString().slice(0, 10),
      });
      setEditingMarkId(null);
      await invalidateMarksAndPerf();
    } catch {
      Alert.alert('Update Failed', 'Could not update this mark.');
    }
  };

  const handleDeleteMark = (markId: string) => {
    Alert.alert('Delete Mark?', 'Remove this recorded exam mark?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMarks(markId);
            await invalidateMarksAndPerf();
          } catch {
            Alert.alert('Delete Failed', 'Could not remove this mark.');
          }
        },
      },
    ]);
  };
  const {current,prior,comparable}=weekMinutes(plan?.slots??[]);
  const visits=Object.entries(profile?.recentVisits??{}).sort(([a],[b])=>a.localeCompare(b));
  const [day,setDay]=useState('');
  const chosenDay=visits.find(([d])=>d===day)??visits[visits.length-1];
  const [weakFirst,setWeakFirst]=useState(false);
  const navigation = useNavigation<any>();
  const [customAiSummary, setCustomAiSummary] = useState<string | null>(null);

  const {
    data: report,
    isLoading: reportLoading,
    error: reportError,
    refetch: refetchReport,
  } = usePerformanceReport();

  const {
    data: prioritySubjects,
    isLoading: priorityLoading,
    refetch: refetchPriority,
  } = usePrioritySubjects();

  const {
    data: readiness,
    isLoading: readinessLoading,
    refetch: refetchReadiness,
  } = useAcademicReadiness();

  const {
    data: aiAnalysis,
    isLoading: analysisLoading,
    refetch: refetchAnalysis,
  } = useAiPerformanceAnalysis();

  const {mutate: triggerAiAnalysis, isPending: isAnalyzing} =
    useAnalyzePerformance();

  const isLoading =
    reportLoading || priorityLoading || readinessLoading || analysisLoading;

  const onRefresh = () => {
    refetchReport();
    refetchPriority();
    refetchReadiness();
    refetchAnalysis();
    refetchMarks();
  };

  const handleAiAnalysis = () => {
    triggerAiAnalysis(undefined, {
      onSuccess: summary => {
        setCustomAiSummary(summary);
        refetchAnalysis();
      },
    });
  };

  if (reportLoading && !report && !readiness) {
    return (
      <LoadingSpinner fullScreen message="Crunching study analytics..." />
    );
  }

  if (reportError && !report && !readiness) {
    return <ErrorState error={reportError} onRetry={onRefresh} />;
  }

  const score = Math.round(report?.overallPercentage || 0);
  const subjectMarksEntries = Object.entries(report?.subjectWiseMarks || {}).sort((a,b)=>weakFirst?Number(a[1])-Number(b[1]):0);

  const readinessPillars = readiness
    ? [
        {
          label: 'Subject Mastery',
          value: Math.round(readiness.subjectPerformanceScore ?? 0),
          color: colors.PRIMARY,
        },
        {
          label: 'Exam Preparation',
          value: Math.round(readiness.examPreparationScore ?? 0),
          color: colors.SECONDARY,
        },
        {
          label: 'Study Consistency',
          value: Math.round(readiness.studyConsistencyScore ?? 0),
          color: colors.SUCCESS,
        },
        {
          label: 'Material Coverage',
          value: Math.round(readiness.materialCoverageScore ?? 0),
          color: colors.WARNING,
        },
      ]
    : [];

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Performance Analytics"
        subtitle="Academic readiness, marks & AI diagnostics"
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={onRefresh}
            tintColor={colors.PRIMARY}
          />
        }>
        {/* 4-Pillar Academic Readiness Card inside Optical Glass */}
        {readiness && (
          <FadeSlideIn delay={30}>
            <GlassCard ambientTone="aurora" shimmer padding={18}>
              <AlpineHorizonArt
                height={140}
                variant="analytics"
                style={styles.heroArt}
              />
              <View style={styles.heroRow}>
                <ProgressRing
                  progress={Math.round(readiness.overallReadiness ?? score)}
                  size={92}
                  strokeWidth={8}
                  color={colors.PRIMARY}
                  trackColor={colors.PRIMARY + '22'}
                  label={`${Math.round(readiness.overallReadiness ?? score)}%`}
                  sublabel="READINESS"
                />
                <View style={{flex: 1, gap: 5}}>
                  <Text
                    style={[styles.scoreLabel, {color: colors.TEXT_PRIMARY}]}>
                    Academic Readiness Index
                  </Text>
                  {readiness.primaryFocusSubject ? (
                    <View
                      style={[
                        styles.focusTag,
                        {
                          backgroundColor: colors.WARNING + '1E',
                        },
                      ]}>
                      <AppIcon
                        name="target"
                        size={11}
                        color={colors.WARNING}
                      />
                      <Text
                        style={[styles.focusTagTxt, {color: colors.WARNING}]}
                        numberOfLines={1}>
                        Focus: {readiness.primaryFocusSubject}
                      </Text>
                    </View>
                  ) : null}
                  {readiness.aiExplanation ? (
                    <Text
                      style={[
                        styles.scoreSubtext,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      {readiness.aiExplanation}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={[styles.pillarsList, {marginTop: SPACING.MD}]}>
                {readinessPillars.map((pillar, idx) => (
                  <View key={pillar.label} style={styles.pillarItem}>
                    <View style={styles.pillarTop}>
                      <Text
                        style={[
                          styles.pillarLabel,
                          {color: colors.TEXT_SECONDARY},
                        ]}>
                        {pillar.label}
                      </Text>
                      <Text
                        style={[styles.pillarVal, {color: colors.TEXT_PRIMARY}]}>
                        {pillar.value}%
                      </Text>
                    </View>
                    <AnimatedBarFill
                      percent={pillar.value}
                      color={pillar.color}
                      trackColor={colors.BG_ELEVATED}
                      height={7}
                      delay={100 + idx * 70}
                    />
                  </View>
                ))}
              </View>
            </GlassCard>
          </FadeSlideIn>
        )}

        {!!plan?.slots?.length && <FadeSlideIn delay={30}>
          <Card style={styles.sectionCard}>
            <Text style={[styles.sectionTitle,{color:colors.TEXT_PRIMARY}]}>
              <RollingNumber value={Math.floor(current/60)}/> h <RollingNumber value={current%60}/> min
            </Text>
            <Text style={{color:colors.TEXT_SECONDARY,marginTop:6}}>Completed sessions · last 7 days on this plan</Text>
            {comparable && <Text style={{color:colors.PRIMARY,marginTop:8}}>
              {current===prior?'Same as last week':Math.abs(current-prior)+' min '+(current>prior?'more':'less')+' than the previous 7 days'}
            </Text>}
          </Card>
        </FadeSlideIn>}
        {chosenDay && <FadeSlideIn delay={45}>
          <Card style={styles.sectionCard}>
            <Text style={[styles.sectionTitle,{color:colors.TEXT_PRIMARY}]}>{visits.filter(d=>d[1]).length} active days</Text>
            <Text style={{color:colors.TEXT_SECONDARY,marginVertical:10}}>Planner visits over the last {visits.length} days</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap'}}>
             {visits.map(([d,active])=><TouchableOpacity key={d} accessibilityLabel={d+(active?' visited':' no visit recorded')} onPress={()=>setDay(d)} style={{width:'14.28%',padding:2}}>
                <Text style={{paddingVertical:9,textAlign:'center',backgroundColor:active?colors.PRIMARY:colors.BG_DEEP,color:active?colors.TEXT_INVERSE:colors.TEXT_PRIMARY,borderRadius:10,borderWidth:2,borderColor:d===chosenDay[0]?colors.WARNING:'transparent'}}>{Number(d.slice(-2))}</Text>
              </TouchableOpacity>)}
            </View>
            <Text accessibilityLiveRegion="polite" style={{color:colors.TEXT_SECONDARY,marginTop:10}}>{chosenDay[0]} · {chosenDay[1]?'Visited':'No visit recorded'} · India time</Text>
          </Card>
        </FadeSlideIn>}

        {/* Subject-Wise Marks Breakdown */}
        <FadeSlideIn delay={95}>
          <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.titleWithIcon}>
              <AppIcon name="bar-chart-2" size={16} color={colors.PRIMARY} />
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                Subject Marks Breakdown
              </Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Subjects')}>
              <Text style={[styles.linkTxt, {color: colors.PRIMARY}]}>
                Log Marks
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.overallRow}>
            <Text style={[styles.overallLbl, {color: colors.TEXT_SECONDARY}]}>
              Overall Exam Average:
            </Text>
            <Text style={[styles.overallVal, {color: colors.PRIMARY}]}>
              <RollingNumber value={score}/>%
            </Text>
          </View>

          {subjectMarksEntries.length>1&&<TouchableOpacity onPress={()=>setWeakFirst(v=>!v)}>
            <Text style={{color:colors.PRIMARY,paddingVertical:10,fontWeight:'700'}}>{weakFirst?'Default order':'Weakest first'}</Text>
          </TouchableOpacity>}
          {subjectMarksEntries.length === 0 ? (
            <Text style={[styles.emptySplitText, {color: colors.TEXT_MUTED}]}>
              No subject marks recorded yet. Open any Subject to log exam marks.
            </Text>
          ) : (
            <View style={styles.barsWrap}>
              {subjectMarksEntries.map(([subjectName, pct]) => {
                const rounded = Math.round(Number(pct) || 0);
                const barColor =
                  rounded >= 75
                    ? colors.SUCCESS
                    : rounded >= 50
                    ? colors.PRIMARY
                    : colors.DANGER;
                return (
                  <View key={subjectName} style={styles.barItem}>
                    <View style={styles.pillarTop}>
                      <Text
                        style={[
                          styles.pillarLabel,
                          {color: colors.TEXT_PRIMARY, fontFamily: FONTS.BOLD},
                        ]}>
                        {subjectName}
                      </Text>
                      <Text style={[styles.pillarVal, {color: barColor}]}>
                        {rounded}%
                      </Text>
                    </View>
                    <AnimatedBarFill
                      percent={rounded}
                      color={barColor}
                      trackColor={colors.BG_ELEVATED}
                      height={7}
                      delay={140}
                    />
                  </View>
                );
              })}
            </View>
          )}
        </Card>
        </FadeSlideIn>

        {/* Inline AI Performance Diagnostic */}
        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.titleWithIcon}>
              <AppIcon name="list" size={16} color={colors.PRIMARY} />
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                Recorded Assessment Marks
              </Text>
            </View>
            <Text style={{fontSize: 12, color: colors.TEXT_MUTED}}>{marksList.length} logs</Text>
          </View>
          {marksList.length === 0 ? (
            <Text style={[styles.emptySplitText, {color: colors.TEXT_MUTED}]}>
              No marks recorded yet. Add marks from any Subject card.
            </Text>
          ) : (
            marksList.slice(0, 15).map((m: MarksResponse) => (
              <View
                key={m.id}
                style={{borderTopWidth: 1, borderTopColor: colors.BG_BORDER, paddingVertical: 10}}>
                {editingMarkId === m.id ? (
                  <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                    <TextInput
                      value={editObtained}
                      onChangeText={setEditObtained}
                      keyboardType="numeric"
                      style={{flex: 1, borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12}}
                    />
                    <Text style={{color: colors.TEXT_MUTED}}>/</Text>
                    <TextInput
                      value={editTotal}
                      onChangeText={setEditTotal}
                      keyboardType="numeric"
                      style={{flex: 1, borderWidth: 1, borderColor: colors.BG_BORDER, backgroundColor: colors.BG_ELEVATED, color: colors.TEXT_PRIMARY, borderRadius: RADIUS.MD, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12}}
                    />
                    <TouchableOpacity
                      onPress={() => handleSaveMarkEdit(m)}
                      style={{backgroundColor: colors.PRIMARY, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.FULL}}>
                      <Text style={{color: '#FFF', fontSize: 12, fontWeight: '700'}}>Save</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setEditingMarkId(null)}>
                      <AppIcon name="x" size={15} color={colors.TEXT_MUTED} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8}}>
                    <View style={{flex: 1}}>
                      <Text style={{fontSize: 13, fontWeight: '700', color: colors.TEXT_PRIMARY}}>
                        {m.subject?.subjectName || 'Subject'} · {m.examType}
                      </Text>
                      <Text style={{fontSize: 11, color: colors.TEXT_MUTED, marginTop: 2}}>
                        {m.marksObtained}/{m.totalMarks} ({Math.round(m.percentage ?? (m.marksObtained / Math.max(1, m.totalMarks)) * 100)}%) {m.examDate ? `· ${m.examDate}` : ''}
                      </Text>
                    </View>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
                      <TouchableOpacity
                        onPress={() => {
                          setEditingMarkId(m.id);
                          setEditObtained(String(m.marksObtained));
                          setEditTotal(String(m.totalMarks));
                        }}>
                        <AppIcon name="edit-2" size={14} color={colors.PRIMARY} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteMark(m.id)}>
                        <AppIcon name="trash-2" size={14} color={colors.DANGER} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ))
          )}
        </Card>

        {/* Inline AI Performance Diagnostic */}
        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.titleWithIcon}>
              <AppIcon name="cpu" size={16} color={colors.PRIMARY} />
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                AI Performance Diagnostic
              </Text>
            </View>
            {aiAnalysis?.performanceGrade ? (
              <View
                style={[
                  styles.gradeBadge,
                  {
                    backgroundColor: colors.PRIMARY + '22',
                    borderColor: colors.PRIMARY + '55',
                  },
                ]}>
                <Text style={[styles.gradeText, {color: colors.PRIMARY}]}>
                  Grade {aiAnalysis.performanceGrade}
                </Text>
              </View>
            ) : null}
          </View>

          {aiAnalysis && (
            <View style={styles.diagnosticMeta}>
              <View
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[styles.metaPillTxt, {color: colors.TEXT_SECONDARY}]}>
                  Trend: {aiAnalysis.performanceTrend || 'Steady'}
                </Text>
              </View>
              <View
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: colors.BG_ELEVATED,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text
                  style={[styles.metaPillTxt, {color: colors.TEXT_SECONDARY}]}>
                  Urgency: {aiAnalysis.examUrgency || 'Normal'}
                </Text>
              </View>
              {aiAnalysis.recommendedStudyDuration ? (
                <View
                  style={[
                    styles.metaPill,
                    {
                      backgroundColor: colors.PRIMARY + '14',
                      borderColor: colors.PRIMARY + '44',
                    },
                  ]}>
                  <Text style={[styles.metaPillTxt, {color: colors.PRIMARY}]}>
                    Target: {aiAnalysis.recommendedStudyDuration}
                  </Text>
                </View>
              ) : null}
            </View>
          )}

          {customAiSummary || aiAnalysis?.aiDetailedSummary ? (
            <View
              style={[
                styles.diagnosticBox,
                {
                  backgroundColor: colors.BG_ELEVATED,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <MarkdownText
                content={
                  customAiSummary || aiAnalysis?.aiDetailedSummary || ''
                }
              />
            </View>
          ) : null}

          <Button
            label={
              isAnalyzing
                ? 'Refreshing AI Diagnostic...'
                : 'Generate Fresh AI Report'
            }
            onPress={handleAiAnalysis}
            loading={isAnalyzing}
            variant="secondary"
            size="md"
          />
        </Card>

        {/* Focus Areas / Priority Ranking */}
        {prioritySubjects && prioritySubjects.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
              Priority Focus Ranking
            </Text>
            {prioritySubjects.map((subject: SubjectResponse, index: number) => (
              <Card key={subject.id} style={styles.priorityCard}>
                <View style={styles.priorityRow}>
                  <View
                    style={[
                      styles.priorityBadge,
                      {backgroundColor: colors.WARNING + '24'},
                    ]}>
                    <Text
                      style={[styles.priorityIndex, {color: colors.WARNING}]}>
                      #{index + 1}
                    </Text>
                  </View>
                  <View style={styles.priorityInfo}>
                    <Text
                      style={[
                        styles.subjectName,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {subject.subjectName}
                    </Text>
                    {subject.subjectCode ? (
                      <Text
                        style={[
                          styles.subjectCode,
                          {color: colors.TEXT_MUTED},
                        ]}>
                        {subject.subjectCode}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.difficultyPill,
                      {backgroundColor: colors.BG_ELEVATED},
                    ]}>
                    <Text
                      style={[
                        styles.difficultyText,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      Level {subject.difficultyLevel}/5
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Strong vs Weak Breakdown */}
        <View style={styles.section}>
          <View style={styles.splitRow}>
            <Card style={styles.splitCard}>
              <View style={styles.titleWithIcon}>
                <AppIcon name="check-circle" size={14} color={colors.SUCCESS} />
                <Text
                  style={[styles.splitTitle, {color: colors.TEXT_PRIMARY}]}>
                  Strong Areas
                </Text>
              </View>
              {report?.strongSubjects && report.strongSubjects.length > 0 ? (
                report.strongSubjects.map((s: SubjectResponse) => (
                  <Text
                    key={s.id}
                    style={[styles.splitItem, {color: colors.SUCCESS}]}
                    numberOfLines={1}>
                    • {s.subjectName}
                  </Text>
                ))
              ) : (
                <Text
                  style={[styles.emptySplitText, {color: colors.TEXT_MUTED}]}>
                  Keep logging exam scores to identify strong areas.
                </Text>
              )}
            </Card>

            <Card style={styles.splitCard}>
              <View style={styles.titleWithIcon}>
                <AppIcon
                  name="alert-triangle"
                  size={14}
                  color={colors.WARNING}
                />
                <Text
                  style={[styles.splitTitle, {color: colors.TEXT_PRIMARY}]}>
                  Needs Work
                </Text>
              </View>
              {report?.weakSubjects && report.weakSubjects.length > 0 ? (
                report.weakSubjects.map((s: SubjectResponse) => (
                  <Text
                    key={s.id}
                    style={[styles.splitItem, {color: colors.WARNING}]}
                    numberOfLines={1}>
                    • {s.subjectName}
                  </Text>
                ))
              ) : (
                <Text
                  style={[styles.emptySplitText, {color: colors.TEXT_MUTED}]}>
                  No critical weak subjects detected.
                </Text>
              )}
            </Card>
          </View>
        </View>

        {/* Smart Recommendations */}
        {report?.recommendations && report.recommendations.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
              Smart Study Recommendations
            </Text>
            {report.recommendations.map((rec: string, i: number) => (
              <Card key={i} style={styles.recCard}>
                <AppIcon name="compass" size={15} color={colors.PRIMARY} />
                <Text style={[styles.recText, {color: colors.TEXT_SECONDARY}]}>
                  {rec}
                </Text>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  content: {padding: SPACING.MD, paddingBottom: 112, gap: SPACING.MD},
  heroArt: {
    position: 'absolute',
    bottom: -18,
    left: -18,
    right: -18,
    opacity: 0.6,
  },
  readinessHero: {gap: SPACING.MD},
  heroRow: {flexDirection: 'row', alignItems: 'center', gap: SPACING.MD},
  scoreLabel: {fontFamily: FONTS.BOLD, fontSize: 16},
  focusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  focusTagTxt: {fontFamily: FONTS.BOLD, fontSize: 10.5},
  scoreSubtext: {fontFamily: FONTS.REGULAR, fontSize: 12.5, lineHeight: 18},
  pillarsList: {gap: SPACING.SM + 2},
  pillarItem: {gap: 5},
  pillarTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pillarLabel: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
  pillarVal: {fontFamily: FONTS.BOLD, fontSize: 12.5},
  barTrack: {height: 7, borderRadius: 3.5, overflow: 'hidden'},
  barFill: {height: '100%', borderRadius: 3.5},
  sectionCard: {gap: SPACING.SM + 2},
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleWithIcon: {flexDirection: 'row', alignItems: 'center', gap: 7},
  sectionTitle: {fontFamily: FONTS.BOLD, fontSize: 15.5},
  linkTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 12.5},
  overallRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  overallLbl: {fontFamily: FONTS.MEDIUM, fontSize: 12.5},
  overallVal: {fontFamily: FONTS.BOLD, fontSize: 17},
  barsWrap: {gap: SPACING.SM + 2},
  barItem: {gap: 5},
  gradeBadge: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  gradeText: {fontFamily: FONTS.BOLD, fontSize: 11.5},
  diagnosticMeta: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  metaPill: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: '100%',
  },
  metaPillTxt: {fontFamily: FONTS.SEMIBOLD, fontSize: 11, flexShrink: 1},
  diagnosticBox: {
    borderRadius: RADIUS.MD,
    padding: SPACING.SM + 4,
  },
  section: {gap: SPACING.SM},
  priorityCard: {marginBottom: 2},
  priorityRow: {flexDirection: 'row', alignItems: 'center'},
  priorityBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.MD,
  },
  priorityIndex: {fontFamily: FONTS.BOLD, fontSize: 12},
  priorityInfo: {flex: 1},
  subjectName: {fontFamily: FONTS.BOLD, fontSize: 15},
  subjectCode: {fontFamily: FONTS.REGULAR, fontSize: 12},
  difficultyPill: {
    paddingHorizontal: SPACING.SM + 2,
    paddingVertical: 4,
    borderRadius: RADIUS.FULL,
  },
  difficultyText: {fontFamily: FONTS.SEMIBOLD, fontSize: 11},
  splitRow: {flexDirection: 'row', gap: SPACING.SM},
  splitCard: {flex: 1, minHeight: 110, gap: 6},
  splitTitle: {fontFamily: FONTS.BOLD, fontSize: 13.5},
  splitItem: {fontFamily: FONTS.SEMIBOLD, fontSize: 12},
  emptySplitText: {fontFamily: FONTS.REGULAR, fontSize: 12, lineHeight: 17},
  recCard: {flexDirection: 'row', alignItems: 'flex-start', gap: 9},
  recText: {fontFamily: FONTS.REGULAR, flex: 1, fontSize: 13, lineHeight: 19},
});
