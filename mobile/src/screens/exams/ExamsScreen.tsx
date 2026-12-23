import React, {useState, useMemo} from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  Alert,
  Text,
  TouchableOpacity,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {
  useUpcomingExams,
  useHistoryExams,
  useDeleteExam,
  useMarkExamComplete,
} from '@/hooks/useExams';
import {ExamCard} from '@/components/exams/ExamCard';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {EmptyState} from '@/components/common/EmptyState';
import {ErrorState} from '@/components/common/ErrorState';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {useThemeColors} from '@/stores/themeStore';
import {formatDate} from '@/utils/dateUtils';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import type {ExamResponse} from '@/types/exam.types';

export function ExamsScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<'upcoming' | 'history'>('upcoming');

  const {
    data: upcomingExams = [],
    isLoading: loadingUpcoming,
    error: errorUpcoming,
    refetch: refetchUpcoming,
  } = useUpcomingExams();
  const {
    data: historyExams = [],
    isLoading: loadingHistory,
    error: errorHistory,
    refetch: refetchHistory,
  } = useHistoryExams();
  const {mutate: deleteExam} = useDeleteExam();
  const {mutate: markComplete} = useMarkExamComplete();

  const isLoading = filter === 'upcoming' ? loadingUpcoming : loadingHistory;
  const error = filter === 'upcoming' ? errorUpcoming : errorHistory;
  const exams = filter === 'upcoming' ? upcomingExams : historyExams;
  const refetch = filter === 'upcoming' ? refetchUpcoming : refetchHistory;

  const nearestExam = useMemo(() => {
    if (!upcomingExams.length) return null;
    const sorted = [...upcomingExams].sort((a, b) =>
      a.examDate.localeCompare(b.examDate),
    );
    return sorted[0];
  }, [upcomingExams]);

  const handleDelete = (exam: ExamResponse) => {
    Alert.alert(
      'Delete Exam',
      `Remove "${exam.examName ?? exam.subject?.subjectName ?? 'Exam'}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            deleteExam(exam.id, {
              onError: () => Alert.alert('Error', 'Failed to delete exam.'),
            }),
        },
      ],
    );
  };

  const handleMarkComplete = (exam: ExamResponse) => {
    Alert.alert(
      'Mark as Complete',
      `Mark "${exam.examName ?? exam.subject?.subjectName ?? 'Exam'}" as done?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Mark Done',
          onPress: () =>
            markComplete(exam.id, {
              onError: () => Alert.alert('Error', 'Failed to update exam.'),
            }),
        },
      ],
    );
  };

  if (isLoading && exams.length === 0) {
    return <LoadingSpinner fullScreen message="Loading exams…" />;
  }

  if (error && exams.length === 0) {
    return <ErrorState error={error} onRetry={refetch} />;
  }

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Exams"
        subtitle={`${upcomingExams.length} upcoming · ${historyExams.length} historical`}
        rightElement={
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
            <TouchableOpacity
              onPress={() => navigation.navigate('MockExam', undefined)}
              style={[styles.addBtn, {backgroundColor: colors.PRIMARY + '1F', borderWidth: 1, borderColor: colors.PRIMARY}]}>
              <AppIcon name="zap" size={14} color={colors.PRIMARY} />
              <Text style={[styles.addBtnText, {color: colors.PRIMARY}]}>
                Mock
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('AddExam', undefined)}
              style={[styles.addBtn, {backgroundColor: colors.PRIMARY}]}>
              <AppIcon name="plus" size={14} color={colors.TEXT_INVERSE} />
              <Text style={[styles.addBtnText, {color: colors.TEXT_INVERSE}]}>
                Add
              </Text>
            </TouchableOpacity>
          </View>
        }
      />

      <View
        style={[
          styles.tabRow,
          {
            backgroundColor: colors.BG_SURFACE,
            borderBottomColor: colors.BG_BORDER,
          },
        ]}>
        <TouchableOpacity
          onPress={() => setFilter('upcoming')}
          style={[
            styles.tab,
            filter === 'upcoming' && {borderBottomColor: colors.PRIMARY},
          ]}>
          <Text
            style={[
              styles.tabText,
              {
                color:
                  filter === 'upcoming' ? colors.PRIMARY : colors.TEXT_MUTED,
              },
            ]}>
            Upcoming ({upcomingExams.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setFilter('history')}
          style={[
            styles.tab,
            filter === 'history' && {borderBottomColor: colors.PRIMARY},
          ]}>
          <Text
            style={[
              styles.tabText,
              {
                color:
                  filter === 'history' ? colors.PRIMARY : colors.TEXT_MUTED,
              },
            ]}>
            History ({historyExams.length})
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={exams}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.list}
        refreshing={isLoading}
        onRefresh={refetch}
        ListHeaderComponent={
          filter === 'upcoming' && nearestExam ? (
            <Card
              style={[
                styles.heroCard,
                {
                  borderColor: colors.PRIMARY + '55',
                  backgroundColor: colors.BG_SURFACE,
                },
              ]}>
              <View style={styles.heroTopRow}>
                <View
                  style={[
                    styles.heroBadge,
                    {backgroundColor: colors.PRIMARY + '1C'},
                  ]}>
                  <AppIcon name="target" size={12} color={colors.PRIMARY} />
                  <Text style={[styles.heroBadgeTxt, {color: colors.PRIMARY}]}>
                    NEXT EXAM SPOTLIGHT
                  </Text>
                </View>
                <Text style={[styles.heroDays, {color: colors.WARNING}]}>
                  {nearestExam.daysRemaining === 0
                    ? 'Today'
                    : nearestExam.daysRemaining === 1
                    ? '1 day left'
                    : nearestExam.daysRemaining > 1
                    ? `${nearestExam.daysRemaining} days left`
                    : 'Scheduled'}
                </Text>
              </View>

              <Text style={[styles.heroTitle, {color: colors.TEXT_PRIMARY}]}>
                {nearestExam.examName || nearestExam.subject?.subjectName}
              </Text>
              <Text style={[styles.heroSub, {color: colors.TEXT_SECONDARY}]}>
                {nearestExam.subject?.subjectName || 'Course'} ·{' '}
                {formatDate(nearestExam.examDate)}
                {nearestExam.examType ? ` · ${nearestExam.examType}` : ''}
              </Text>

              {nearestExam.syllabusCovered ? (
                <Text style={{fontSize: 12, color: colors.TEXT_SECONDARY, marginTop: 4}} numberOfLines={2}>
                  Syllabus: {nearestExam.syllabusCovered}
                </Text>
              ) : null}

              <View style={{marginTop: 10, marginBottom: 4}}>
                <View style={{flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4}}>
                  <Text style={{fontSize: 11, fontFamily: FONTS.SEMIBOLD, color: colors.TEXT_MUTED}}>
                    Prep Proximity &amp; Priority
                  </Text>
                  <Text style={{fontSize: 11, fontFamily: FONTS.BOLD, color: colors.PRIMARY}}>
                    {nearestExam.daysRemaining === 0
                      ? 'Today'
                      : nearestExam.daysRemaining <= 3
                        ? 'Final Sprint'
                        : 'On Track'}
                  </Text>
                </View>
                <View style={{height: 6, borderRadius: 999, backgroundColor: colors.BG_ELEVATED, overflow: 'hidden'}}>
                  <View
                    style={{
                      height: '100%',
                      borderRadius: 999,
                      backgroundColor: colors.PRIMARY,
                      width: `${Math.min(100, Math.max(18, 100 - Math.max(0, nearestExam.daysRemaining) * 3))}%`,
                    }}
                  />
                </View>
              </View>

              <View style={styles.heroActions}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('MockExam', undefined)}
                  style={[
                    styles.heroBtnPrimary,
                    {backgroundColor: colors.PRIMARY},
                  ]}>
                  <AppIcon name="zap" size={13} color={colors.TEXT_INVERSE} />
                  <Text style={[styles.heroBtnPrimaryTxt, {color: colors.TEXT_INVERSE}]}>
                    Take Mock Paper
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('SmartFocus', undefined)}
                  style={[
                    styles.heroBtnSecondary,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <AppIcon name="clock" size={13} color={colors.PRIMARY} />
                  <Text style={[styles.heroBtnSecondaryTxt, {color: colors.TEXT_PRIMARY}]}>
                    Focus Sprint
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Timetable')}
                  style={[
                    styles.heroBtnSecondary,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <AppIcon name="calendar" size={13} color={colors.SECONDARY} />
                  <Text style={[styles.heroBtnSecondaryTxt, {color: colors.TEXT_PRIMARY}]}>
                    Schedule
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('AI', {
                      subjectId:
                        nearestExam.subjectId || nearestExam.subject?.id,
                      prompt: `Build a focused exam countdown strategy for ${nearestExam.examName || nearestExam.subject?.subjectName} in ${nearestExam.daysRemaining} days.`,
                      contextKey: Date.now(),
                    })
                  }
                  style={[
                    styles.heroBtnSecondary,
                    {
                      backgroundColor: colors.BG_ELEVATED,
                      borderColor: colors.BG_BORDER,
                    },
                  ]}>
                  <AppIcon name="cpu" size={13} color={colors.PRIMARY} />
                  <Text
                    style={[
                      styles.heroBtnSecondaryTxt,
                      {color: colors.TEXT_PRIMARY},
                    ]}>
                    AI Coach
                  </Text>
                </TouchableOpacity>
              </View>
            </Card>
          ) : null
        }
        ListEmptyComponent={
          <EmptyState
            icon="clipboard"
            title={
              filter === 'upcoming' ? 'No upcoming exams' : 'No exam history'
            }
            subtitle={
              filter === 'upcoming'
                ? 'Schedule your exam dates so the AI timetable prioritizes urgent subjects automatically.'
                : 'Completed and past exams appear here.'
            }
            actionLabel={filter === 'upcoming' ? 'Schedule Exam' : undefined}
            onAction={
              filter === 'upcoming'
                ? () => navigation.navigate('AddExam', undefined)
                : undefined
            }
          />
        }
        renderItem={({item}) => (
          <ExamCard
            exam={item}
            onMockExam={() => navigation.navigate('MockExam', undefined)}
            onFocusSprint={() => navigation.navigate('SmartFocus', undefined)}
            onMarkComplete={() => handleMarkComplete(item)}
            onEdit={() => navigation.navigate('AddExam', {examId: item.id})}
            onDelete={() => handleDelete(item)}
            onAskTutor={() =>
              navigation.navigate('AI', {
                subjectId: item.subjectId || item.subject?.id,
                prompt: `Help me revise key topics for "${item.examName || item.subject?.subjectName || 'my exam'}" on ${item.examDate}.`,
                contextKey: Date.now(),
              })
            }
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1},
  tabRow: {flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth},
  tab: {
    flex: 1,
    paddingVertical: SPACING.SM + 3,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {fontFamily: FONTS.BOLD, fontSize: 13},
  list: {padding: SPACING.MD, paddingBottom: 112},
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  addBtnText: {fontFamily: FONTS.BOLD, fontSize: 12},
  heroCard: {
    marginBottom: SPACING.MD,
    gap: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  heroBadgeTxt: {fontFamily: FONTS.BOLD, fontSize: 10, letterSpacing: 0.3},
  heroDays: {fontFamily: FONTS.BOLD, fontSize: 13},
  heroTitle: {fontFamily: FONTS.BOLD, fontSize: 18},
  heroSub: {fontFamily: FONTS.REGULAR, fontSize: 12.5},
  heroActions: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.SM, marginTop: 8},
  heroBtnPrimary: {
    flexGrow: 1,
    minWidth: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.FULL,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  heroBtnPrimaryTxt: {fontFamily: FONTS.BOLD, fontSize: 12.5},
  heroBtnSecondary: {
    flexGrow: 1,
    minWidth: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.FULL,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  heroBtnSecondaryTxt: {fontFamily: FONTS.BOLD, fontSize: 12.5},
});
