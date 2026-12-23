import React, {useState, useMemo} from 'react';
import {
  View,
  FlatList,
  SectionList,
  StyleSheet,
  Alert,
  TouchableOpacity,
  Text,
  TextInput,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {useSubjects, useDeleteSubject} from '@/hooks/useStudent';
import {useHistoryExams, useUpcomingExams} from '@/hooks/useExams';
import {useMaterials} from '@/hooks/useMaterials';
import {usePerformanceReport} from '@/hooks/usePerformance';
import {SubjectCard} from '@/components/subjects/SubjectCard';
import {Card} from '@/components/common/Card';
import {AppIcon} from '@/components/common/AppIcon';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {EmptyState} from '@/components/common/EmptyState';
import {ErrorState} from '@/components/common/ErrorState';
import {ScreenHeader} from '@/components/common/ScreenHeader';
import {useThemeColors} from '@/stores/themeStore';
import {SPACING, RADIUS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import {formatDate} from '@/utils/dateUtils';
import type {SubjectResponse} from '@/types/student.types';
import type {ExamResponse} from '@/types/exam.types';
import type {MaterialResponse} from '@/types/material.types';

interface HistorySectionData {
  type: 'subject' | 'exam';
  title: string;
  data: (SubjectResponse | ExamResponse)[];
}

export function SubjectsScreen() {
  const colors = useThemeColors();
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<'active' | 'history'>('active');
  const [search, setSearch] = useState('');

  const {
    data: subjects = [],
    isLoading: loadingSubjects,
    error: errorSubjects,
    refetch: refetchSubjects,
  } = useSubjects();
  const {
    data: historyExams = [],
    isLoading: loadingHistory,
    error: errorHistory,
    refetch: refetchHistory,
  } = useHistoryExams();
  const {data: upcomingExams = []} = useUpcomingExams();
  const {data: materials = []} = useMaterials();
  const {data: report} = usePerformanceReport();
  const {mutate: deleteSubject, isPending: isDeleting} = useDeleteSubject();

  const isLoading =
    filter === 'active' ? loadingSubjects : loadingSubjects || loadingHistory;
  const error = filter === 'active' ? errorSubjects : errorSubjects || errorHistory;

  const handleRefresh = async () => {
    if (filter === 'active') {
      await refetchSubjects();
    } else {
      await Promise.all([refetchSubjects(), refetchHistory()]);
    }
  };

  const handleDelete = (subject: SubjectResponse) => {
    Alert.alert(
      'Delete Subject',
      `Remove "${subject.subjectName}"? This will also remove related timetable slots.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            deleteSubject(subject.id, {
              onError: () =>
                Alert.alert(
                  'Error',
                  'Failed to delete subject. Please try again.',
                ),
            }),
        },
      ],
    );
  };

  const materialsCountBySubject = useMemo(() => {
    const map: Record<string, number> = {};
    materials.forEach((m: MaterialResponse) => {
      const sid = m.subjectId || m.subject?.id;
      if (sid) map[sid] = (map[sid] || 0) + 1;
    });
    return map;
  }, [materials]);

  const activeSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subjects
      .filter((s: SubjectResponse) => !s.isCompleted)
      .filter(
        (s: SubjectResponse) =>
          !q ||
          s.subjectName.toLowerCase().includes(q) ||
          (s.subjectCode || '').toLowerCase().includes(q),
      );
  }, [subjects, search]);

  const historySubjects = subjects.filter((s: SubjectResponse) => s.isCompleted);

  if (isLoading && subjects.length === 0) {
    return <LoadingSpinner fullScreen message="Loading subjects…" />;
  }

  if (error && subjects.length === 0) {
    return <ErrorState error={error} onRetry={handleRefresh} />;
  }

  const activeCount = subjects.filter((s: SubjectResponse) => !s.isCompleted).length;
  const historyCount = historySubjects.length + historyExams.length;

  const historySections: HistorySectionData[] = [
    ...(historySubjects.length > 0
      ? [
          {
            type: 'subject' as const,
            title: `Completed Courses (${historySubjects.length})`,
            data: historySubjects,
          },
        ]
      : []),
    ...(historyExams.length > 0
      ? [
          {
            type: 'exam' as const,
            title: `Past Exam Records (${historyExams.length})`,
            data: historyExams,
          },
        ]
      : []),
  ];

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScreenHeader
        title="Subjects"
        subtitle={`${activeCount} active · tap any course for marks & notes`}
        showBack
        rightElement={
          <TouchableOpacity
            onPress={() => navigation.navigate('AddSubject', undefined)}
            style={[styles.addBtn, {backgroundColor: colors.PRIMARY}]}>
            <AppIcon name="plus" size={14} color={colors.TEXT_INVERSE} />
            <Text style={[styles.addBtnText, {color: colors.TEXT_INVERSE}]}>
              Add
            </Text>
          </TouchableOpacity>
        }
      />

      {/* Filter Tabs */}
      <View
        style={[
          styles.tabRow,
          {
            backgroundColor: colors.BG_SURFACE,
            borderBottomColor: colors.BG_BORDER,
          },
        ]}>
        <TouchableOpacity
          onPress={() => setFilter('active')}
          style={[
            styles.tab,
            filter === 'active' && {borderBottomColor: colors.PRIMARY},
          ]}>
          <Text
            style={[
              styles.tabText,
              {
                color:
                  filter === 'active' ? colors.PRIMARY : colors.TEXT_MUTED,
              },
            ]}>
            Active ({activeCount})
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
            History ({historyCount})
          </Text>
        </TouchableOpacity>
      </View>

      {filter === 'active' ? (
        <View style={{flex: 1}}>
          {/* Overview Strip + Search */}
          <View style={styles.overviewWrap}>
            <View style={styles.metricsRow}>
              <View
                style={[
                  styles.miniStat,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.miniVal, {color: colors.PRIMARY}]}>
                  {activeCount}
                </Text>
                <Text style={[styles.miniLbl, {color: colors.TEXT_MUTED}]}>
                  Courses
                </Text>
              </View>
              <View
                style={[
                  styles.miniStat,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.miniVal, {color: colors.WARNING}]}>
                  {upcomingExams.length}
                </Text>
                <Text style={[styles.miniLbl, {color: colors.TEXT_MUTED}]}>
                  Exams
                </Text>
              </View>
              <View
                style={[
                  styles.miniStat,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.miniVal, {color: colors.SECONDARY}]}>
                  {materials.length}
                </Text>
                <Text style={[styles.miniLbl, {color: colors.TEXT_MUTED}]}>
                  Materials
                </Text>
              </View>
              <View
                style={[
                  styles.miniStat,
                  {
                    backgroundColor: colors.BG_SURFACE,
                    borderColor: colors.BG_BORDER,
                  },
                ]}>
                <Text style={[styles.miniVal, {color: colors.SUCCESS}]}>
                  {report?.overallPercentage != null
                    ? `${Math.round(report.overallPercentage)}%`
                    : '--'}
                </Text>
                <Text style={[styles.miniLbl, {color: colors.TEXT_MUTED}]}>
                  Avg
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.searchBar,
                {
                  backgroundColor: colors.BG_SURFACE,
                  borderColor: colors.BG_BORDER,
                },
              ]}>
              <AppIcon name="search" size={15} color={colors.TEXT_MUTED} />
              <TextInput
                style={[styles.searchInput, {color: colors.TEXT_PRIMARY}]}
                placeholder="Search subjects or course codes..."
                placeholderTextColor={colors.TEXT_MUTED}
                value={search}
                onChangeText={setSearch}
              />
            </View>
          </View>

          <FlatList
            data={activeSubjects}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.list}
            refreshing={isLoading || isDeleting}
            onRefresh={handleRefresh}
            ListEmptyComponent={
              <EmptyState
                icon="book-open"
                title="No subjects found"
                subtitle="Add the courses you are studying to organize notes, marks, and your timetable."
                actionLabel="Add Subject"
                onAction={() => navigation.navigate('AddSubject', undefined)}
              />
            }
            renderItem={({item}) => (
              <SubjectCard
                subject={item}
                materialsCount={materialsCountBySubject[item.id] ?? 0}
                onPress={() =>
                  navigation.navigate('SubjectDetail', {subjectId: item.id})
                }
                onEdit={() =>
                  navigation.navigate('AddSubject', {subjectId: item.id})
                }
                onDelete={() => handleDelete(item)}
              />
            )}
          />
        </View>
      ) : (
        <SectionList
          sections={historySections}
          keyExtractor={(item, idx) => item.id || String(idx)}
          contentContainerStyle={styles.list}
          refreshing={isLoading || isDeleting}
          onRefresh={handleRefresh}
          renderSectionHeader={({section}) => (
            <Text style={[styles.sectionHeader, {color: colors.TEXT_MUTED}]}>
              {section.title}
            </Text>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="archive"
              title="No history yet"
              subtitle="Completed courses and past exam records will appear here automatically."
            />
          }
          renderItem={({item, section}) => {
            if (section.type === 'subject') {
              const sub = item as SubjectResponse;
              return (
                <SubjectCard
                  subject={sub}
                  onPress={() =>
                    navigation.navigate('SubjectDetail', {subjectId: sub.id})
                  }
                  onEdit={() =>
                    navigation.navigate('AddSubject', {subjectId: sub.id})
                  }
                  onDelete={() => handleDelete(sub)}
                />
              );
            }
            const exam = item as ExamResponse;
            return (
              <Card style={styles.examHistoryCard}>
                <View style={styles.examHistoryRow}>
                  <View style={{flex: 1}}>
                    <Text
                      style={[
                        styles.examHistoryTitle,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {exam.examName ||
                        exam.subject?.subjectName ||
                        'Exam Record'}
                    </Text>
                    <Text
                      style={[
                        styles.examHistorySub,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      {exam.subject?.subjectName} · {exam.examType || 'EXAM'}
                    </Text>
                  </View>
                  <View style={styles.examHistoryRight}>
                    <Text
                      style={[
                        styles.examHistoryDate,
                        {color: colors.TEXT_MUTED},
                      ]}>
                      {formatDate(exam.examDate)}
                    </Text>
                    <View
                      style={[
                        styles.historyBadge,
                        {
                          backgroundColor: exam.isCompleted
                            ? colors.SUCCESS + '20'
                            : colors.DANGER + '20',
                        },
                      ]}>
                      <Text
                        style={[
                          styles.historyBadgeText,
                          {
                            color: exam.isCompleted
                              ? colors.SUCCESS
                              : colors.DANGER,
                          },
                        ]}>
                        {exam.isCompleted ? 'Completed' : 'Expired'}
                      </Text>
                    </View>
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}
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
  overviewWrap: {padding: SPACING.MD, paddingBottom: 0, gap: SPACING.SM},
  metricsRow: {flexDirection: 'row', gap: 8},
  miniStat: {
    flex: 1,
    borderRadius: RADIUS.LG,
    paddingVertical: 10,
    alignItems: 'center',
  },
  miniVal: {fontFamily: FONTS.BOLD, fontSize: 17},
  miniLbl: {fontFamily: FONTS.SEMIBOLD, fontSize: 10.5, marginTop: 1},
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.LG,
    paddingHorizontal: SPACING.MD,
    gap: 8,
  },
  searchInput: {
    fontFamily: FONTS.REGULAR,
    flex: 1,
    paddingVertical: 10,
    fontSize: 13.5,
  },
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
  sectionHeader: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: SPACING.SM,
    marginBottom: SPACING.XS,
  },
  examHistoryCard: {marginBottom: SPACING.SM, paddingVertical: SPACING.SM + 2},
  examHistoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  examHistoryTitle: {fontFamily: FONTS.BOLD, fontSize: 14},
  examHistorySub: {fontFamily: FONTS.REGULAR, fontSize: 12, marginTop: 2},
  examHistoryRight: {alignItems: 'flex-end', gap: 4},
  examHistoryDate: {fontFamily: FONTS.REGULAR, fontSize: 11},
  historyBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.FULL,
  },
  historyBadgeText: {fontFamily: FONTS.BOLD, fontSize: 10},
});
