import {RollingNumber} from '@/components/common/Motion';
import React, {useState} from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {useAuthStore} from '@/stores/authStore';
import {useThemeColors} from '@/stores/themeStore';
import {useProfile} from '@/hooks/useStudent';
import {useUpcomingExams} from '@/hooks/useExams';
import {useActiveTimetable, useToggleSlot} from '@/hooks/useTimetable';
import {usePrioritySubjects} from '@/hooks/usePerformance';
import {
  useNotifications,
  useNotificationReadState,
} from '@/hooks/useNotifications';
import type {NotificationItem} from '@/api/notifications.api';
import {calcStudyPeriod} from '@/utils/studyPeriod';
import {getErrorMessage} from '@/utils/errorHandler';
import {AppIcon, type AppIconName} from '@/components/common/AppIcon';
import {AlpineHorizonArt} from '@/components/common/AlpineHorizonArt';
import {GlassCard} from '@/components/common/GlassCard';
import {ProgressRing} from '@/components/common/ProgressRing';
import {
  AnimatedBarFill,
  FadeSlideIn,
  PressableScale,
  PulsingDot,
  ShimmerSweep,
} from '@/components/common/Motion';
import {LoadingSpinner} from '@/components/common/LoadingSpinner';
import {ErrorState} from '@/components/common/ErrorState';
import {MobileSlotDetailModal} from '@/components/timetable/MobileSlotDetailModal';
import {SPACING, RADIUS, SHADOWS} from '@/constants/theme';
import {FONTS} from '@/constants/typography';
import type {SlotResponse} from '@/types/timetable.types';
import type {ExamResponse} from '@/types/exam.types';
import type {SubjectResponse} from '@/types/student.types';
import {formatTimeRange, getExamDateStatus} from '@/utils/dateUtils';
import {
  computeDayStudyStats,
  calculateSlotDuration,
  getLocalDateString,
  resolveMobileSubjectName,
  PrioritySubjectMobile,
} from '@/utils/dashboardStats';

export function DashboardScreen() {
  const colors = useThemeColors();
  const storedStudent = useAuthStore(s => s.student);
  const {data: profile} = useProfile();
  const student = profile ?? storedStudent;
  const weekVisits=Object.entries(profile?.recentVisits??{}).sort(([a],[b])=>a.localeCompare(b)).slice(-7);
  const navigation = useNavigation<any>();
  const [selectedSlot, setSelectedSlot] = useState<SlotResponse | null>(null);
  const isLight = colors.mode === 'light';

  const {
    data: timetable,
    isLoading: timetableLoading,
    error: timetableError,
    refetch: refetchTimetable,
  } = useActiveTimetable();

  const {
    data: upcomingExams,
    isLoading: examsLoading,
    refetch: refetchExams,
  } = useUpcomingExams();

  const {
    data: prioritySubjects,
    isLoading: priorityLoading,
    refetch: refetchPriority,
  } = usePrioritySubjects();

  const {mutate: toggleSlot, isPending: isToggling} = useToggleSlot();
  const {data: notifications = [], refetch: refetchNotifications} =
    useNotifications();
  const {isNotificationRead} = useNotificationReadState();
  const unreadNotifCount = notifications.filter(
    (n: NotificationItem) => !isNotificationRead(n),
  ).length;

  const isLoading = timetableLoading || examsLoading || priorityLoading;
  const onRefresh = () => {
    refetchTimetable();
    refetchExams();
    refetchPriority();
    refetchNotifications();
  };

  const [today, setToday] = useState(() => new Date());
  React.useEffect(() => {
    const timer = setInterval(() => setToday(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  const todayIso = getLocalDateString(today);
  const sortedExams: ExamResponse[] = (upcomingExams || [])
    .filter(
      (e: ExamResponse) =>
        !e.isCompleted &&
        Boolean(e.examDate) &&
        e.examDate.slice(0, 10) >= todayIso,
    )
    .map((e: ExamResponse) => ({
      ...e,
      daysRemaining: Math.round(
        (Date.parse(e.examDate.slice(0, 10)) - Date.parse(todayIso)) / 86400000,
      ),
    }))
    .sort(
      (a: ExamResponse, b: ExamResponse) =>
        new Date(a.examDate).getTime() - new Date(b.examDate).getTime(),
    );
  const stats = computeDayStudyStats(
    timetable?.slots,
    today,
    sortedExams,
    prioritySubjects || [],
  );

  const {
    todaySlots,
    completedSessions: completedToday,
    totalSessions: totalToday,
    highPrioritySessions,
    plannedStudyTime,
    completedStudyTime,
    completionRate,
    categorizedSlots,
    nextBestAction,
  } = stats;

  const studyPeriod = calcStudyPeriod(
    student?.preferredStudyTime,
    student?.availableHoursPerDay ?? 2,
  );

  const nextExam = sortedExams[0];
  const firstName = student?.fullName?.trim().split(' ')[0] || 'Student';

  const missedSlots: SlotResponse[] = (timetable?.slots || []).filter(
    (s: SlotResponse) => {
      if (s.isCompleted || s.status === 'completed') return false;
      if (s.status === 'missed') return true;
      if (s.date) {
        return s.date.split('T')[0] < todayIso;
      }
      return false;
    },
  );

  const examReadinessList = sortedExams.slice(0, 3).map((exam: ExamResponse) => {
    const subName = exam.subject?.subjectName || exam.examName || '';
    const matchedPriority = (prioritySubjects || []).find(
      (p: SubjectResponse | PrioritySubjectMobile) =>
        p.subjectName.toLowerCase() === subName.toLowerCase(),
    ) as PrioritySubjectMobile | undefined;
    const subjectSlots = (timetable?.slots || []).filter(
      (s: SlotResponse) =>
        resolveMobileSubjectName(s).toLowerCase() === subName.toLowerCase(),
    );
    const completedSubjectSlots = subjectSlots.filter(
      (s: SlotResponse) => s.isCompleted || s.status === 'completed',
    ).length;
    const totalSubjectSlots = subjectSlots.length;
    const slotCoverageRate =
      totalSubjectSlots > 0
        ? Math.round((completedSubjectSlots / totalSubjectSlots) * 100)
        : 0;

    const avgScore =
      matchedPriority?.averagePercentage != null
        ? Math.round(matchedPriority.averagePercentage)
        : null;
    const daysLeft =
      exam.daysRemaining ??
      getExamDateStatus(exam.examDate, today)?.daysDiff ??
      0;

    const hasData = avgScore != null || totalSubjectSlots > 0;
    const estimate =
      avgScore == null
        ? slotCoverageRate
        : totalSubjectSlots
        ? Math.round(avgScore * 0.6 + slotCoverageRate * 0.4)
        : avgScore;
    const readinessScore = Math.min(100, Math.max(0, estimate));
    let tierLabel = 'Preparing';
    let tierColor = colors.WARNING;
    if (!hasData) {
      tierLabel = 'No data';
      tierColor = colors.TEXT_MUTED;
    } else if (readinessScore >= 80) {
      tierLabel = 'Strong progress';
      tierColor = colors.SUCCESS;
    } else if (readinessScore >= 60) {
      tierLabel = 'On Track';
      tierColor = colors.INFO;
    } else {
      tierLabel = 'Needs Focus';
      tierColor = colors.WARNING;
    }

    return {
      id: exam.id,
      examName: exam.examName || 'Upcoming Exam',
      subjectName: subName || 'Academic Course',
      daysLeft,
      avgScore,
      completedSubjectSlots,
      totalSubjectSlots,
      readinessScore,
      tierLabel,
      tierColor,
    };
  });

  const weakSubjectsList = (prioritySubjects || [])
    .filter((p: SubjectResponse | PrioritySubjectMobile) => {
      const pObj = p as PrioritySubjectMobile;
      return (
        (pObj.averagePercentage != null && pObj.averagePercentage < 65) ||
        pObj.priorityLevel === 'HIGH'
      );
    })
    .slice(0, 3);

  const quickActionItems: {
    icon: AppIconName;
    label: string;
    screen: string;
    color: string;
  }[] = [
    {icon: 'clock', label: 'Smart Focus', screen: 'SmartFocus', color: colors.PRIMARY},
    {icon: 'zap', label: 'Mock Exams', screen: 'MockExam', color: colors.WARNING},
    {icon: 'calendar', label: 'Calendar Sync', screen: 'CalendarSync', color: colors.INFO},
    {icon: 'compass', label: 'YouTube Picks', screen: 'StudyRecommendations', color: colors.SECONDARY},
    {icon: 'users', label: 'Quiz Battles', screen: 'StudyTogether', color: colors.PRIMARY},
    {icon: 'folder', label: 'Materials', screen: 'Materials', color: colors.INFO},
    {icon: 'book-open', label: 'Subjects', screen: 'Subjects', color: colors.PRIMARY},
    {icon: 'bar-chart-2', label: 'Analytics', screen: 'Analytics', color: colors.SUCCESS},
  ];

  const primaryActionSlot = nextBestAction.slot;

  return (
    <SafeAreaView
      style={[styles.container, {backgroundColor: colors.BG_DEEP}]}
      edges={['top']}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={onRefresh}
            tintColor={colors.PRIMARY}
          />
        }>
        {/* Editorial Greeting Header */}
        <FadeSlideIn delay={0} style={styles.greeting}>
          <View style={styles.greetingTopRow}>
            <Text style={[styles.dateText, {color: colors.TEXT_MUTED}]}>
              {today.toLocaleDateString('en-US', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </Text>
            <View style={styles.headerPills}>
              <TouchableOpacity
                onPress={() => navigation.navigate('Settings')}
                activeOpacity={0.78}
                style={[
                  styles.windowChip,
                  {backgroundColor: colors.BG_SURFACE},
                ]}>
                <PulsingDot color={colors.PRIMARY} size={6} />
                <Text
                  style={[styles.windowChipTxt, {color: colors.TEXT_SECONDARY}]}>
                  {studyPeriod.label}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Notifications')}
                activeOpacity={0.78}
                style={[
                  styles.iconCircleBtn,
                  {backgroundColor: colors.BG_SURFACE},
                ]}
                accessibilityLabel="Notifications">
                <AppIcon name="bell" size={16} color={colors.TEXT_PRIMARY} />
                {unreadNotifCount > 0 && (
                  <View
                    style={[
                      styles.notifDot,
                      {
                        backgroundColor: colors.DANGER,
                        borderColor: colors.BG_DEEP,
                      },
                    ]}
                  />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Settings')}
                activeOpacity={0.78}
                style={[
                  styles.iconCircleBtn,
                  {backgroundColor: colors.BG_SURFACE},
                ]}
                accessibilityLabel="Open settings">
                <AppIcon name="settings" size={16} color={colors.TEXT_PRIMARY} />
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.greetText, {color: colors.TEXT_PRIMARY}]}>
            {getGreeting()},{' '}
            <Text style={[styles.greetName, {color: colors.PRIMARY}]}>
              {firstName}
            </Text>
          </Text>
        </FadeSlideIn>

        {/* Horizontal Quick Shortcuts */}
        <FadeSlideIn delay={55}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shortcutsStrip}>
            {quickActionItems.map(({icon, label, screen, color}) => (
              <PressableScale
                key={label}
                onPress={() => navigation.navigate(screen)}>
                <View
                  style={[
                    styles.shortcutTile,
                    {backgroundColor: colors.BG_SURFACE},
                    isLight && SHADOWS.subtle,
                  ]}>
                  <View
                    style={[
                      styles.shortcutIconWrap,
                      {backgroundColor: color + '1A'},
                    ]}>
                    <AppIcon name={icon} size={17} color={color} />
                  </View>
                  <Text
                    style={[styles.shortcutLabel, {color: colors.TEXT_PRIMARY}]}
                    numberOfLines={1}>
                    {label}
                  </Text>
                </View>
              </PressableScale>
            ))}
          </ScrollView>
        </FadeSlideIn>

        {/* Hero Focus Card — Architectural Optical Glass */}
        {!timetableLoading && !timetableError && (
          <FadeSlideIn delay={110} style={styles.heroWrap}>
            <GlassCard ambientTone="teal" shimmer padding={18}>
              <AlpineHorizonArt
                height={158}
                variant="hero"
                style={styles.heroArt}
              />

              <View style={styles.heroTopRow}>
                <View style={styles.heroCopy}>
                  <View style={styles.heroBadgeRow}>
                    <View
                      style={[
                        styles.nextActionBadge,
                        {backgroundColor: colors.PRIMARY + '22'},
                      ]}>
                      <Text
                        style={[
                          styles.nextActionBadgeText,
                          {color: colors.PRIMARY},
                        ]}>
                        Your next step
                      </Text>
                    </View>
                    {nextBestAction.timeRange ? (
                      <Text
                        style={[
                          styles.timeRangeText,
                          {color: colors.TEXT_SECONDARY},
                        ]}>
                        {nextBestAction.timeRange}
                      </Text>
                    ) : null}
                  </View>

                  <Text
                    style={[
                      styles.nextActionTitle,
                      {color: colors.TEXT_PRIMARY},
                    ]}>
                    {nextBestAction.targetName}
                  </Text>
                  <Text
                    style={[
                      styles.nextActionSub,
                      {color: colors.TEXT_SECONDARY},
                    ]}>
                    {nextBestAction.actionTitle}
                  </Text>
                </View>

                <ProgressRing
                  progress={completionRate}
                  size={74}
                  strokeWidth={7}
                  label={`${completionRate}%`}
                  sublabel="done"
                />
              </View>

              {nextBestAction.topic ? (
                <View
                  style={[
                    styles.topicChip,
                    {
                      backgroundColor: isLight
                        ? 'rgba(255,255,255,0.72)'
                        : 'rgba(7,18,23,0.48)',
                      borderColor: colors.BG_BORDER,
                      borderWidth: StyleSheet.hairlineWidth,
                    },
                  ]}>
                  <AppIcon name="book-open" size={13} color={colors.PRIMARY} />
                  <Text
                    style={[
                      styles.nextActionTopic,
                      {color: colors.TEXT_PRIMARY},
                    ]}
                    numberOfLines={1}>
                    {nextBestAction.topic}
                  </Text>
                </View>
              ) : null}

              {nextBestAction.reasons.length > 0 && (
                <Text
                  style={[styles.heroReason, {color: colors.TEXT_SECONDARY}]}
                  numberOfLines={2}>
                  {nextBestAction.reasons[0]}
                </Text>
              )}

              <View style={styles.actionButtonsRow}>
                <PressableScale
                  style={styles.flex}
                  onPress={() => {
                    if (primaryActionSlot) {
                      setSelectedSlot(primaryActionSlot);
                    } else {
                      navigation.navigate(nextBestAction.screen || 'Timetable');
                    }
                  }}>
                  <ShimmerSweep borderRadius={RADIUS.MD} intervalMs={3200}>
                    <View
                      style={[
                        styles.btnPrimaryAction,
                        {backgroundColor: colors.PRIMARY},
                      ]}>
                      <AppIcon
                        name={primaryActionSlot ? 'play' : 'calendar'}
                        size={15}
                        color={colors.TEXT_INVERSE}
                      />
                      <Text
                        style={[
                          styles.btnPrimaryActionText,
                          {color: colors.TEXT_INVERSE},
                        ]}>
                        {primaryActionSlot
                          ? 'Start Focus'
                          : nextBestAction.type === 'NO_PLAN'
                          ? 'Create timetable'
                          : 'Open Timetable'}
                      </Text>
                    </View>
                  </ShimmerSweep>
                </PressableScale>
                <PressableScale
                  style={styles.flex}
                  onPress={() =>
                    navigation.navigate('AI', {
                      materialId: primaryActionSlot?.materialId,
                      subjectId: primaryActionSlot?.subject?.id,
                      slotId: primaryActionSlot?.id,
                      prompt: primaryActionSlot
                        ? `Help me study ${
                            primaryActionSlot.topic ||
                            primaryActionSlot.subject?.subjectName ||
                            'today'
                          } efficiently.`
                        : 'What should I study today based on my exams and materials?',
                      contextKey: Date.now(),
                    })
                  }>
                  <View
                    style={[
                      styles.btnSecondaryAction,
                      {
                        backgroundColor: isLight
                          ? 'rgba(255,255,255,0.72)'
                          : 'rgba(255,255,255,0.08)',
                        borderWidth: StyleSheet.hairlineWidth,
                        borderColor: isLight
                          ? 'rgba(14,44,48,0.12)'
                          : 'rgba(167,243,232,0.18)',
                      },
                    ]}>
                    <AppIcon name="cpu" size={14} color={colors.PRIMARY} />
                    <Text
                      style={[
                        styles.btnSecondaryActionText,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      Ask AI Tutor
                    </Text>
                  </View>
                </PressableScale>
              </View>
            </GlassCard>
          </FadeSlideIn>
        )}

        {/* Missed Sessions Banner */}
        {missedSlots.length > 0 && (
          <TouchableOpacity
            activeOpacity={0.84}
            onPress={() => navigation.navigate('Timetable')}
            style={[
              styles.missedAlertBanner,
              {backgroundColor: colors.DANGER + '16'},
            ]}>
            <View
              style={[
                styles.missedIconBadge,
                {backgroundColor: colors.DANGER + '22'},
              ]}>
              <AppIcon name="alert-circle" size={18} color={colors.DANGER} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.missedAlertTitle, {color: colors.DANGER}]}>
                {missedSlots.length} missed{' '}
                {missedSlots.length === 1 ? 'session' : 'sessions'} to catch up
              </Text>
              <Text
                style={[styles.missedAlertDesc, {color: colors.TEXT_SECONDARY}]}>
                Open Timetable to reschedule into your study window
              </Text>
            </View>
            <AppIcon name="chevron-right" size={18} color={colors.DANGER} />
          </TouchableOpacity>
        )}

        {/* Today's Metrics Grid */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
            Today at a glance
          </Text>
          {highPrioritySessions > 0 ? (
            <Text style={[styles.sectionHint, {color: colors.WARNING}]}>
              {highPrioritySessions} high priority
            </Text>
          ) : null}
        </View>
        <View style={styles.progressGrid}>
          <View
            style={[
              styles.progressBox,
              {backgroundColor: colors.BG_SURFACE},
              isLight && SHADOWS.subtle,
            ]}>
            <View style={styles.metricTop}>
              <View
                style={[
                  styles.metricDotBadge,
                  {backgroundColor: colors.PRIMARY + '1C'},
                ]}>
                <AppIcon name="clock" size={14} color={colors.PRIMARY} />
              </View>
              <Text style={[styles.progressLabel, {color: colors.TEXT_MUTED}]}>
                Planned
              </Text>
            </View>
            <Text style={[styles.progressValue, {color: colors.TEXT_PRIMARY}]}>
              {plannedStudyTime.formatted}
            </Text>
            <Text style={[styles.progressSub, {color: colors.TEXT_SECONDARY}]}>
              {totalToday} session{totalToday === 1 ? '' : 's'} today
            </Text>
          </View>

          <View
            style={[
              styles.progressBox,
              {backgroundColor: colors.BG_SURFACE},
              isLight && SHADOWS.subtle,
            ]}>
            <View style={styles.metricTop}>
              <View
                style={[
                  styles.metricDotBadge,
                  {backgroundColor: colors.SUCCESS + '1C'},
                ]}>
                <AppIcon name="check-circle" size={14} color={colors.SUCCESS} />
              </View>
              <Text style={[styles.progressLabel, {color: colors.TEXT_MUTED}]}>
                Logged
              </Text>
            </View>
            <Text style={[styles.progressValue, {color: colors.SUCCESS}]}>
              {completedStudyTime.formatted}
            </Text>
            <Text style={[styles.progressSub, {color: colors.TEXT_SECONDARY}]}>
              {completedToday} of {totalToday} done
            </Text>
          </View>

          <View
            style={[
              styles.progressBox,
              {backgroundColor: colors.BG_SURFACE},
              isLight && SHADOWS.subtle,
            ]}>
            <View style={styles.metricTop}>
              <View
                style={[
                  styles.metricDotBadge,
                  {backgroundColor: colors.WARNING + '1C'},
                ]}>
                <AppIcon name="zap" size={14} color={colors.WARNING} />
              </View>
              <Text style={[styles.progressLabel, {color: colors.TEXT_MUTED}]}>
                Streak
              </Text>
            </View>
            <Text style={[styles.progressValue, {color: colors.WARNING}]}>
              <RollingNumber value={student?.studyStreak ?? 0}/>d
            </Text>
            <Text style={[styles.progressSub, {color: colors.TEXT_SECONDARY}]}>
              {student?.studyStreak && student.studyStreak%7===0?'Weekly milestone!':'Active habit'}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Exams')}
            style={[
              styles.progressBox,
              {backgroundColor: colors.BG_SURFACE},
              isLight && SHADOWS.subtle,
            ]}>
            <View style={styles.metricTop}>
              <View
                style={[
                  styles.metricDotBadge,
                  {backgroundColor: colors.SECONDARY + '1C'},
                ]}>
                <AppIcon name="calendar" size={14} color={colors.SECONDARY} />
              </View>
              <Text style={[styles.progressLabel, {color: colors.TEXT_MUTED}]}>
                Next exam
              </Text>
            </View>
            <Text
              style={[styles.progressValue, {color: colors.TEXT_PRIMARY}]}
              numberOfLines={1}>
              {nextExam
                ? nextExam.daysRemaining === 0
                  ? 'Today'
                  : `${nextExam.daysRemaining}d`
                : 'None'}
            </Text>
            <Text
              style={[styles.progressSub, {color: colors.TEXT_SECONDARY}]}
              numberOfLines={1}>
              {nextExam
                ? nextExam.subject?.subjectName || nextExam.examName
                : 'Add an exam'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => navigation.navigate('StudyRecommendations')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 14,
            borderRadius: 18,
            backgroundColor: colors.BG_SURFACE,
            borderWidth: 1,
            borderColor: colors.BG_BORDER,
            marginBottom: 16,
          }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.PRIMARY + '1C',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <AppIcon name="compass" size={18} color={colors.PRIMARY} />
          </View>
          <View style={styles.flex}>
            <Text style={{color: colors.TEXT_PRIMARY, fontFamily: FONTS.BOLD, fontSize: 14}}>
              YouTube Lectures &amp; Note Quizzes
            </Text>
            <Text style={{color: colors.TEXT_SECONDARY, fontFamily: FONTS.REGULAR, fontSize: 12}}>
              Recommended videos for weak topics &amp; instant quizzes from uploads
            </Text>
          </View>
          <AppIcon name="chevron-right" size={18} color={colors.PRIMARY} />
        </TouchableOpacity>

        {/* Smart Focus, Mock Exams, Calendar Sync & Quiz Battles Grid */}
        <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16}}>
          {[
            {icon: 'clock' as AppIconName, title: 'Smart Focus', sub: 'Pomodoro & Brown Noise', screen: 'SmartFocus', tint: colors.PRIMARY},
            {icon: 'zap' as AppIconName, title: 'Mock Simulator', sub: 'Timed Papers & Diagnosis', screen: 'MockExam', tint: colors.WARNING},
            {icon: 'calendar' as AppIconName, title: 'Calendar Sync', sub: '2-Way .ics & Reminders', screen: 'CalendarSync', tint: colors.INFO},
            {icon: 'users' as AppIconName, title: 'Quiz Battles', sub: 'Live 5-Q Room Leaderboard', screen: 'StudyTogether', tint: colors.SECONDARY},
          ].map(card => (
            <TouchableOpacity
              key={card.screen}
              activeOpacity={0.85}
              onPress={() => navigation.navigate(card.screen)}
              style={{
                width: '48.3%',
                padding: 13,
                borderRadius: 16,
                backgroundColor: colors.BG_SURFACE,
                borderWidth: 1,
                borderColor: colors.BG_BORDER,
                gap: 6,
              }}>
              <View style={{width: 32, height: 32, borderRadius: 10, backgroundColor: card.tint + '1F', alignItems: 'center', justifyContent: 'center'}}>
                <AppIcon name={card.icon} size={16} color={card.tint} />
              </View>
              <Text style={{color: colors.TEXT_PRIMARY, fontFamily: FONTS.BOLD, fontSize: 13.5}}>{card.title}</Text>
              <Text style={{color: colors.TEXT_SECONDARY, fontFamily: FONTS.REGULAR, fontSize: 11}} numberOfLines={1}>{card.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {weekVisits.length > 0 && (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Planner visits, '+weekVisits.filter(([,active])=>active).length+' of the last seven days. Open analytics'}
            onPress={()=>navigation.navigate('Analytics')} style={{padding:16,borderRadius:18,backgroundColor:colors.BG_SURFACE,marginBottom:16}}>
            <Text style={{color:colors.TEXT_PRIMARY,fontWeight:'700'}}>Planner visits · last 7 days</Text>
            <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:12}}>
              {weekVisits.map(([date,active])=><Text key={date} style={{textAlign:'center',borderRadius:16,paddingVertical:8,width:'12%',overflow:'hidden',
                backgroundColor:active?colors.PRIMARY+'24':colors.BG_ELEVATED,color:active?colors.PRIMARY:colors.TEXT_SECONDARY}}>{date.slice(-2)}</Text>)}
            </View>
          </TouchableOpacity>
        )}
        {/* Exam Readiness */}
        {examReadinessList.length > 0 && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                Exam readiness
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Exams')}>
                <Text style={[styles.seeAll, {color: colors.PRIMARY}]}>
                  All exams
                </Text>
              </TouchableOpacity>
            </View>
            <View
              style={[
                styles.groupedCard,
                {backgroundColor: colors.BG_SURFACE},
                isLight && SHADOWS.subtle,
              ]}>
              {examReadinessList.map((item, idx) => (
                <View
                  key={item.id}
                  style={[
                    styles.readinessItem,
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.BG_BORDER,
                    },
                  ]}>
                  <View style={styles.readinessHeader}>
                    <View style={styles.flex}>
                      <Text
                        style={[
                          styles.readinessSubject,
                          {color: colors.TEXT_PRIMARY},
                        ]}>
                        {item.subjectName}
                      </Text>
                      <Text
                        style={[
                          styles.readinessExam,
                          {color: colors.TEXT_SECONDARY},
                        ]}>
                        {item.examName} ·{' '}
                        {item.daysLeft === 0 ? 'Today' : `in ${item.daysLeft}d`}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.readinessPill,
                        {backgroundColor: item.tierColor + '1C'},
                      ]}>
                      <Text
                        style={[
                          styles.readinessPillText,
                          {color: item.tierColor},
                        ]}>
                        {item.tierLabel}
                      </Text>
                    </View>
                  </View>

                  <AnimatedBarFill
                    percent={item.readinessScore}
                    color={item.tierColor}
                    trackColor={colors.BG_ELEVATED}
                    height={6}
                    delay={160 + idx * 70}
                  />
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Weak Areas */}
        {weakSubjectsList.length > 0 && (
          <View style={styles.sectionBlock}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
                Needs attention
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Analytics')}>
                <Text style={[styles.seeAll, {color: colors.PRIMARY}]}>
                  Analytics
                </Text>
              </TouchableOpacity>
            </View>
            {weakSubjectsList.map((item: any) => (
              <View
                key={item.id}
                style={[
                  styles.weakAreaRow,
                  {backgroundColor: colors.BG_SURFACE},
                  isLight && SHADOWS.subtle,
                ]}>
                <View
                  style={[
                    styles.accentBar,
                    {backgroundColor: colors.WARNING},
                  ]}
                />
                <View style={styles.flex}>
                  <View style={styles.weakAreaHeader}>
                    <Text
                      style={[
                        styles.weakAreaSubject,
                        {color: colors.TEXT_PRIMARY},
                      ]}>
                      {item.subjectName}
                    </Text>
                    <Text
                      style={[
                        styles.weakAreaScoreText,
                        {color: colors.WARNING},
                      ]}>
                      {item.averagePercentage != null
                        ? `${Math.round(item.averagePercentage)}% avg`
                        : 'High priority'}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.weakAreaReason,
                      {color: colors.TEXT_SECONDARY},
                    ]}
                    numberOfLines={2}>
                    {item.reasons && item.reasons.length > 0
                      ? item.reasons[0]
                      : 'Course requiring focused review.'}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.weakAreaIconBtn,
                    {backgroundColor: colors.PRIMARY + '1A'},
                  ]}
                  onPress={() =>
                    navigation.navigate('AI', {
                      subjectId: item.id,
                      prompt: `Create a targeted improvement plan for ${item.subjectName}.`,
                      contextKey: Date.now(),
                    })
                  }>
                  <AppIcon name="cpu" size={16} color={colors.PRIMARY} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {/* Today's Schedule */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, {color: colors.TEXT_PRIMARY}]}>
            Today&apos;s schedule
          </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Timetable')}>
            <Text style={[styles.seeAll, {color: colors.PRIMARY}]}>
              Full calendar
            </Text>
          </TouchableOpacity>
        </View>

        {timetableError ? (
          <ErrorState error={timetableError} onRetry={refetchTimetable} />
        ) : timetableLoading ? (
          <LoadingSpinner message="Loading timetable…" />
        ) : todaySlots.length === 0 ? (
          <View
            style={[
              styles.emptySlots,
              {backgroundColor: colors.BG_SURFACE},
              isLight && SHADOWS.subtle,
            ]}>
            <AppIcon name="calendar" size={24} color={colors.PRIMARY} />
            <Text
              style={[styles.emptySlotsText, {color: colors.TEXT_SECONDARY}]}>
              No sessions scheduled for today.
            </Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate(
                  timetable?.slots?.length ? 'Timetable' : 'TimetableGenerate',
                )
              }
              style={[styles.generateBtn, {backgroundColor: colors.PRIMARY}]}>
              <Text
                style={[styles.generateBtnText, {color: colors.TEXT_INVERSE}]}>
                {timetable?.slots?.length ? 'Open Timetable' : 'Create Timetable'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.scheduleList}>
            {categorizedSlots.current && (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setSelectedSlot(categorizedSlots.current)}
                style={[
                  styles.slotItem,
                  {backgroundColor: colors.BG_SURFACE},
                  isLight && SHADOWS.subtle,
                ]}>
                <View
                  style={[styles.accentBar, {backgroundColor: colors.SUCCESS}]}
                />
                <View style={styles.flex}>
                  <View style={styles.slotBadgeLine}>
                    <PulsingDot color={colors.SUCCESS} size={6} />
                    <Text style={[styles.liveTag, {color: colors.SUCCESS}]}>
                      Active now
                    </Text>
                    <Text
                      style={[styles.slotTime, {color: colors.TEXT_SECONDARY}]}>
                      {formatTimeRange(
                        categorizedSlots.current.startTime,
                        categorizedSlots.current.endTime,
                      )}{' '}
                      · {calculateSlotDuration(categorizedSlots.current)}m
                    </Text>
                  </View>
                  <Text
                    style={[styles.slotSubject, {color: colors.TEXT_PRIMARY}]}
                    numberOfLines={1}>
                    {resolveMobileSubjectName(categorizedSlots.current)}
                  </Text>
                  {categorizedSlots.current.topic ? (
                    <Text
                      style={[styles.slotTopic, {color: colors.TEXT_MUTED}]}
                      numberOfLines={1}>
                      {categorizedSlots.current.topic}
                    </Text>
                  ) : null}
                </View>
                <AppIcon name="chevron-right" size={18} color={colors.SUCCESS} />
              </TouchableOpacity>
            )}

            {categorizedSlots.upcoming.map((slot: SlotResponse) => (
              <TouchableOpacity
                key={slot.id}
                activeOpacity={0.8}
                onPress={() => setSelectedSlot(slot)}
                style={[
                  styles.slotItem,
                  {backgroundColor: colors.BG_SURFACE},
                  isLight && SHADOWS.subtle,
                ]}>
                <View
                  style={[styles.accentBar, {backgroundColor: colors.PRIMARY}]}
                />
                <View style={styles.flex}>
                  <Text
                    style={[styles.slotSubject, {color: colors.TEXT_PRIMARY}]}
                    numberOfLines={1}>
                    {resolveMobileSubjectName(slot)}
                  </Text>
                  <Text
                    style={[styles.slotTime, {color: colors.TEXT_SECONDARY}]}>
                    {formatTimeRange(slot.startTime, slot.endTime)} ·{' '}
                    {calculateSlotDuration(slot)}m
                  </Text>
                  {slot.topic ? (
                    <Text
                      style={[styles.slotTopic, {color: colors.TEXT_MUTED}]}
                      numberOfLines={1}>
                      {slot.topic}
                    </Text>
                  ) : null}
                </View>
                <AppIcon
                  name="chevron-right"
                  size={17}
                  color={colors.TEXT_MUTED}
                />
              </TouchableOpacity>
            ))}

            {categorizedSlots.past.map((slot: SlotResponse) => {
              const isDone = slot.isCompleted || slot.status === 'completed';
              return (
                <TouchableOpacity
                  key={slot.id}
                  activeOpacity={0.8}
                  onPress={() => setSelectedSlot(slot)}
                  style={[
                    styles.slotItem,
                    {backgroundColor: colors.BG_SURFACE, opacity: 0.78},
                    isLight && SHADOWS.subtle,
                  ]}>
                  <View
                    style={[
                      styles.accentBar,
                      {
                        backgroundColor: isDone
                          ? colors.SUCCESS
                          : colors.DANGER,
                      },
                    ]}
                  />
                  <View style={styles.flex}>
                    <Text
                      style={[
                        styles.slotSubject,
                        {color: colors.TEXT_PRIMARY},
                      ]}
                      numberOfLines={1}>
                      {resolveMobileSubjectName(slot)}
                    </Text>
                    <Text
                      style={[
                        styles.slotTime,
                        {color: colors.TEXT_SECONDARY},
                      ]}>
                      {formatTimeRange(slot.startTime, slot.endTime)} ·{' '}
                      {isDone ? 'Completed' : 'Incomplete'}
                    </Text>
                  </View>
                  <AppIcon
                    name={isDone ? 'check-circle' : 'chevron-right'}
                    size={17}
                    color={isDone ? colors.SUCCESS : colors.TEXT_MUTED}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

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
            prompt: `Help me study ${
              slot.topic || slot.subject?.subjectName || 'this session'
            }.`,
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
    </SafeAreaView>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1},
  content: {paddingBottom: 112},
  greeting: {
    paddingHorizontal: SPACING.MD,
    paddingTop: SPACING.SM,
    marginBottom: SPACING.MD,
  },
  greetingTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  dateText: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 13,
  },
  headerPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  windowChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  windowChipTxt: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 11,
  },
  iconCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  greetText: {
    fontFamily: FONTS.BOLD,
    fontSize: 28,
    letterSpacing: -0.6,
  },
  greetName: {
    fontFamily: FONTS.SERIF_ITALIC,
    fontSize: 32,
  },
  shortcutsStrip: {
    paddingHorizontal: SPACING.MD,
    gap: 10,
    marginBottom: SPACING.LG,
  },
  shortcutTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADIUS.FULL,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
  },
  shortcutIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 13,
  },
  heroWrap: {
    marginHorizontal: SPACING.MD,
    marginBottom: SPACING.LG,
  },
  heroArt: {
    position: 'absolute',
    left: -18,
    right: -18,
    bottom: -18,
    opacity: 0.65,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    marginBottom: 12,
  },
  heroCopy: {flex: 1},
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  nextActionBadge: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  nextActionBadgeText: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 11,
  },
  timeRangeText: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
  },
  nextActionTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 20,
    letterSpacing: -0.4,
  },
  nextActionSub: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 13,
    marginTop: 2,
  },
  topicChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    borderRadius: RADIUS.SM,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  nextActionTopic: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
  },
  heroReason: {
    fontFamily: FONTS.REGULAR,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
  },
  actionButtonsRow: {flexDirection: 'row', gap: 10},
  btnPrimaryAction: {
    flexDirection: 'row',
    gap: 7,
    borderRadius: RADIUS.MD,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryActionText: {
    fontFamily: FONTS.BOLD,
    fontSize: 14,
  },
  btnSecondaryAction: {
    flexDirection: 'row',
    gap: 7,
    borderRadius: RADIUS.MD,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondaryActionText: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 14,
  },
  missedAlertBanner: {
    marginHorizontal: SPACING.MD,
    marginBottom: SPACING.LG,
    borderRadius: RADIUS.LG,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  missedIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missedAlertTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 14,
  },
  missedAlertDesc: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.MD,
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.BOLD,
    fontSize: 17,
    letterSpacing: -0.3,
  },
  sectionHint: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
  },
  seeAll: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 13,
  },
  progressGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: SPACING.MD,
    marginBottom: SPACING.LG,
  },
  progressBox: {
    flexBasis: '48%',
    borderRadius: RADIUS.LG,
    padding: 14,
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  metricDotBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressLabel: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
  },
  progressValue: {
    fontFamily: FONTS.BOLD,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
  },
  progressSub: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    marginTop: 2,
  },
  sectionBlock: {marginBottom: SPACING.LG},
  groupedCard: {
    marginHorizontal: SPACING.MD,
    borderRadius: RADIUS.LG,
    overflow: 'hidden',
  },
  readinessItem: {
    padding: 14,
  },
  readinessHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 10,
  },
  readinessSubject: {
    fontFamily: FONTS.BOLD,
    fontSize: 15,
  },
  readinessExam: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    marginTop: 2,
  },
  readinessPill: {
    borderRadius: RADIUS.FULL,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  readinessPillText: {
    fontFamily: FONTS.BOLD,
    fontSize: 11,
  },
  progressBarBg: {height: 6, borderRadius: 3, overflow: 'hidden'},
  progressBarFill: {height: '100%', borderRadius: 3},
  weakAreaRow: {
    marginHorizontal: SPACING.MD,
    marginBottom: 10,
    borderRadius: RADIUS.LG,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
  },
  weakAreaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  weakAreaSubject: {
    fontFamily: FONTS.BOLD,
    fontSize: 15,
  },
  weakAreaScoreText: {
    fontFamily: FONTS.SEMIBOLD,
    fontSize: 12,
  },
  weakAreaReason: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    lineHeight: 17,
  },
  weakAreaIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySlots: {
    marginHorizontal: SPACING.MD,
    borderRadius: RADIUS.LG,
    alignItems: 'center',
    padding: SPACING.LG,
    gap: 8,
  },
  emptySlotsText: {
    fontFamily: FONTS.REGULAR,
    textAlign: 'center',
    fontSize: 14,
  },
  generateBtn: {
    marginTop: 6,
    paddingHorizontal: SPACING.LG,
    paddingVertical: 11,
    borderRadius: RADIUS.MD,
  },
  generateBtnText: {
    fontFamily: FONTS.BOLD,
    fontSize: 14,
  },
  scheduleList: {
    paddingHorizontal: SPACING.MD,
    gap: 10,
  },
  slotItem: {
    borderRadius: RADIUS.LG,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  slotBadgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  liveTag: {
    fontFamily: FONTS.BOLD,
    fontSize: 11,
  },
  slotSubject: {
    fontFamily: FONTS.BOLD,
    fontSize: 15,
  },
  slotTime: {
    fontFamily: FONTS.MEDIUM,
    fontSize: 12,
    marginTop: 2,
  },
  slotTopic: {
    fontFamily: FONTS.REGULAR,
    fontSize: 12,
    marginTop: 2,
  },
});
