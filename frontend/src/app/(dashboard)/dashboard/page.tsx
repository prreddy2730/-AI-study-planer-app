'use client';

import { Streak, Counter, VisitCalendar } from '@/components/dashboard/StudyMotion';
import React from 'react';
import Link from 'next/link';
import { useAuthStore } from '@/stores/authStore';
import { useExams } from '@/hooks/useExams';
import { usePriority } from '@/hooks/usePerformance';
import { useQuery } from '@tanstack/react-query';
import { timetableApi } from '@/api/timetable.api';
import { authApi } from '@/api/auth.api';
import { QK } from '@/constants/queryKeys';
import { evaluateSessionState, getExamDateStatus } from '@/utils/dateHelpers';
import { computeDayStudyStats, resolveSubjectName } from '@/utils/dashboardStats';
import {
  ArrowUpRight,
  ArrowRight,
  CalendarDays,
  Flame,
  Plus,
  Sparkles,
  BookOpen,
  CalendarPlus,
  FileUp,
  ChartColumn,
  Play,
  Clock3,
  Timer,
  FileCheck2,
  CalendarCheck,
  Compass,
} from 'lucide-react';
import styles from './dashboard.module.css';
import WeekAhead from '@/components/dashboard/WeekAhead';
import StudyBento from '@/components/dashboard/StudyBento';
import { StudyLandscape } from '@/components/StudyLandscape';

const shortcuts = [
  { href: '/focus', icon: Timer, label: 'Smart Focus' },
  { href: '/mock-exams', icon: FileCheck2, label: 'Mock Exams' },
  { href: '/calendar-sync', icon: CalendarCheck, label: 'Calendar Sync' },
  { href: '/recommendations', icon: Compass, label: 'Study Picks' },
  { href: '/subjects', icon: BookOpen, label: 'Subjects' },
  { href: '/materials', icon: FileUp, label: 'Upload notes' },
  { href: '/exams', icon: CalendarPlus, label: 'Add exam' },
  { href: '/performance', icon: ChartColumn, label: 'Analytics' },
];

export default function DashboardPage() {
  const storeUser = useAuthStore((s) => s.user);
  const { data: fetchedProfile } = useQuery({
    queryKey: ['studentProfile'],
    queryFn: () => authApi.getMe(),
    staleTime: 1000 * 30,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  const user = fetchedProfile && (!storeUser || storeUser.id === fetchedProfile.id ||
    (storeUser.firebaseUid && storeUser.firebaseUid === fetchedProfile.firebaseUid)) ? fetchedProfile : storeUser;
  const firstName = (user?.name || user?.fullName || '').trim().split(/\s+/)[0] || 'Student';
  const [today, setToday] = React.useState(() => new Date());
  React.useEffect(() => {
    const update = () => { if (!document.hidden) setToday(new Date()); };
    const timer = setInterval(update, 30000);
    window.addEventListener('focus', update);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, []);
  const currentHour = today.getHours();

  const timeBasedGreeting =
    currentHour < 12 ? 'Good morning' : currentHour < 17 ? 'Good afternoon' : 'Good evening';

  // ── Real API data ──────────────────────────────────────────────────────────
  const { data: exams, isLoading: loadingExams, isError: examsError } = useExams();
  const { data: priority, isLoading: loadingPriority } = usePriority();
  const {
    data: timetable,
    isLoading: loadingTimetable,
    isError: timetableError,
    refetch,
  } = useQuery({
    queryKey: QK.timetable,
    queryFn: timetableApi.getActive,
    refetchInterval: 60000,
  });

  const priorityList = Array.isArray(priority) ? priority : [];

  // Compute real stats & decision intelligence from canonical timetable data
  const hasPlan = Boolean(timetable?.slots?.length);
  const sortedExams = (exams || [])
    .filter((e) => {
      if (!e.examDate || e.isCompleted) return false;
      const statusInfo = getExamDateStatus(e.examDate, today);
      return statusInfo && (statusInfo.status === 'TODAY' || statusInfo.status === 'UPCOMING');
    })
    .map((e) => ({ ...e, daysRemaining: getExamDateStatus(e.examDate, today)?.daysDiff ?? e.daysRemaining }))
    .sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime());
  const stats = computeDayStudyStats(timetable?.slots, today, sortedExams, priorityList);
  const {
    completedSessions: completedToday,
    totalSessions: totalToday,
    plannedStudyTime,
    completedStudyTime,
    completionRate,
    nextBestAction,
  } = stats;

  const rationale = nextBestAction.reasons.filter(
    (reason) =>
      !reason.includes('Recommended session scheduled') &&
      !reason.includes('Active study window') &&
      !reason.includes('Scheduled today:'),
  );
  // Historical uncompleted missed slots
  const missedSlots = (timetable?.slots || []).filter((s) => {
    const st = evaluateSessionState(s, today);
    return st.isMissed;
  });

  // Exam Readiness Calculation from Real Data
  const examReadinessList = sortedExams.slice(0, 3).map((exam) => {
    const subName = typeof exam.subject === 'string' ? exam.subject : exam.subject?.name || '';
    const matchedPriority = priorityList.find((p) => p.subjectName?.toLowerCase() === subName.toLowerCase());
    const subjectSlots = (timetable?.slots || []).filter(
      (s) => resolveSubjectName(s).toLowerCase() === subName.toLowerCase(),
    );
    const completedSubjectSlots = subjectSlots.filter(
      (s) => s.isCompleted || s.status === 'completed',
    ).length;
    const totalSubjectSlots = subjectSlots.length;
    const slotCoverageRate =
      totalSubjectSlots > 0 ? Math.round((completedSubjectSlots / totalSubjectSlots) * 100) : 0;

    const avgScore =
      matchedPriority?.averagePercentage != null ? Math.round(matchedPriority.averagePercentage) : null;
    const daysLeft = getExamDateStatus(exam.examDate, today)?.daysDiff ?? exam.daysRemaining;

    let readinessScore =
      avgScore != null
        ? totalSubjectSlots
          ? Math.round(avgScore * 0.6 + slotCoverageRate * 0.4)
          : avgScore
        : slotCoverageRate > 0
          ? slotCoverageRate
          : 0;
    readinessScore = Math.min(100, Math.max(0, readinessScore));

    const hasData = avgScore != null || totalSubjectSlots > 0;
    return {
      id: exam.id,
      examName: exam.examName || subName || 'Exam',
      subjectName: subName,
      daysLeft,
      readinessScore,
      hasData,
      avgScore,
      completedSubjectSlots,
      totalSubjectSlots,
    };
  });

  // Weak Areas from real priority list
  const weakSubjectsList = priorityList
    .filter((p) => (p.averagePercentage != null && p.averagePercentage < 65) || p.priorityLevel === 'HIGH')
    .slice(0, 3);

  const topic = nextBestAction.topic || nextBestAction.targetName;
  const href = nextBestAction.slot?.id
    ? '/timetable?slot=' + encodeURIComponent(nextBestAction.slot.id)
    : nextBestAction.primaryCta.href;
  const tutorHref = nextBestAction.slot
    ? '/chat?topic=' + encodeURIComponent(topic) + '&subject=' + encodeURIComponent(nextBestAction.targetName)
    : '/chat';
  if (loadingTimetable)
    return (
      <div role="status" className={styles.loading}>
        Loading your schedule…
      </div>
    );
  if (timetableError && !timetable)
    return (
      <div role="alert" className={styles.loading}>
        Your timetable couldn’t load. <button onClick={() => void refetch()}>Retry</button>
      </div>
    );

  return (
    <div className={styles.page}>
      <header className={styles.greeting}>
        <div>
          <p>{today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
          <h1>
            {timeBasedGreeting}, <em>{firstName}.</em>
          </h1>
        </div>
        <Link
          href={hasPlan ? '/timetable' : '/timetable/generate'}
          id="btn-generate-timetable"
          className={styles.outline}
        >
          {hasPlan ? <CalendarDays size={17} /> : <Plus size={17} />}{' '}
          {hasPlan ? 'View timetable' : 'Create timetable'}
        </Link>
      </header>
      {missedSlots.length > 0 && (
        <Link href="/timetable" data-testid="dashboard-missed-alert" className={styles.alert}>
          <Clock3 size={17} />
          {missedSlots.length} missed {missedSlots.length === 1 ? 'session' : 'sessions'} · Review catch-up
          options <ArrowRight size={16} />
        </Link>
      )}
      <section aria-label="Study tools suite" className={styles.suiteGrid}>
        <Link href="/focus" className={styles.suiteCard}>
          <div className={styles.suiteIcon}><Timer size={18} /></div>
          <div className={styles.suiteMeta}>
            <strong>Smart Focus Studio</strong>
            <span>Pomodoro &amp; brown noise</span>
          </div>
        </Link>
        <Link href="/mock-exams" className={styles.suiteCard}>
          <div className={styles.suiteIcon}><FileCheck2 size={18} /></div>
          <div className={styles.suiteMeta}>
            <strong>Mock Exam Simulator</strong>
            <span>Timed papers &amp; diagnosis</span>
          </div>
        </Link>
        <Link href="/calendar-sync" className={styles.suiteCard}>
          <div className={styles.suiteIcon}><CalendarCheck size={18} /></div>
          <div className={styles.suiteMeta}>
            <strong>2-Way Calendar Sync</strong>
            <span>Google .ics &amp; reminders</span>
          </div>
        </Link>
        <Link href="/recommendations" className={styles.suiteCard}>
          <div className={styles.suiteIcon}><Compass size={18} /></div>
          <div className={styles.suiteMeta}>
            <strong>Study &amp; YouTube Picks</strong>
            <span>Curated lectures &amp; quizzes</span>
          </div>
        </Link>
      </section>
      <div className={styles.grid}>
        <section aria-label="Next best action" className={styles.focus}>
          <StudyLandscape />
          <div className={styles.focusBody}>
            <span className={styles.label}>
              <Sparkles size={15} />
              {nextBestAction.slot
                ? nextBestAction.actionTitle
                : hasPlan
                  ? 'Today’s plan'
                  : 'Getting started'}
            </span>
            <h2>{hasPlan ? nextBestAction.targetName : 'Build your first study plan'}</h2>
            <p>
              {nextBestAction.topic ||
                (!hasPlan
                  ? 'Add subjects and exam dates, then choose a daily study window.'
                  : nextBestAction.reasons[0])}
            </p>
            {nextBestAction.timeRange && (
              <div className={styles.time}>
                <Clock3 size={15} />
                {nextBestAction.timeRange} · {nextBestAction.durationMinutes} min
              </div>
            )}
            <div className={styles.actions}>
              <Link href={href} className={styles.button}>
                {nextBestAction.slot ? <Play size={15} fill="currentColor" /> : <ArrowRight size={15} />}{' '}
                {nextBestAction.slot ? 'Open session' : nextBestAction.primaryCta.label}
              </Link>
              <Link href={hasPlan ? tutorHref : '/subjects'} className={styles.outline}>
                {hasPlan ? <Sparkles size={15} /> : <Plus size={16} />}
                {hasPlan ? 'Ask AI Tutor' : 'Add subjects'}
              </Link>
            </div>
            {nextBestAction.slot && rationale.length > 0 && (
              <details className={styles.why}>
                <summary>Why this session?</summary>
                {rationale.map((r) => (
                  <p key={r}>{r}</p>
                ))}
              </details>
            )}
          </div>
        </section>
        <section className={styles.goal} aria-label="Study progress">
          <header>
            <h2>Today’s progress</h2>
            <span className={styles.streak} title="Consecutive days you opened the planner, counted at midnight in India">
              <Flame size={16} />
              <Streak days={user?.studyStreak ?? 0}/>
            </span>
          </header>
          <div className={styles.gaugeRow}>
            <div className={styles.gauge}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                {[
                  { r: 52, p: completionRate },
                  { r: 39, p: totalToday ? (100 * completedToday) / totalToday : 0 },
                ].map(({ r, p }, i) => (
                  <g key={r}>
                    <circle cx="60" cy="60" r={r} stroke="var(--track)" />
                    <circle
                      cx="60"
                      cy="60"
                      r={r}
                      pathLength={100}
                      stroke={i ? 'var(--orange)' : 'var(--green)'}
                      strokeDasharray="100"
                      strokeDashoffset={100 - p}
                      visibility={p ? 'visible' : 'hidden'}
                    />
                  </g>
                ))}
              </svg>
              <strong>{totalToday ? <><Counter value={completionRate}/>%</> : '—'}</strong>
            </div>
            <div className={styles.legend}>
              <span>Study time</span>
              <strong>
                {completedStudyTime.value} <small>/ {plannedStudyTime.value}</small>
              </strong>
              <span>Sessions</span>
              <strong>
                <Counter value={completedToday}/> <small>/ {totalToday}</small>
              </strong>
            </div>
          </div>
          <VisitCalendar compact />
          <Link href="/performance">
            View performance <ArrowUpRight size={16} />
          </Link>
        </section>
        <div className={styles.agenda}>
          <WeekAhead
            key={today.toDateString()}
            today={today}
            slots={timetable?.slots ?? []}
            exams={sortedExams}
          />
        </div>
        <aside className={styles.rail}>
          <section>
            <header>
              <h2>Upcoming exams</h2>
              <Link href="/exams" aria-label="Manage exams">
                <ArrowUpRight size={18} />
              </Link>
            </header>
            {loadingExams ? (
              <p>Loading exams…</p>
            ) : examsError ? (
              <Link href="/exams">Check exam dates</Link>
            ) : !examReadinessList.length ? (
              <div className={styles.empty}>
                <p>Add your next deadline to see how much time you have left.</p>
                <Link href="/exams">
                  <Plus size={15} /> Add an exam
                </Link>
              </div>
            ) : (
              examReadinessList.map((e) => (
                <section key={e.id} className={styles.exam}>
                  <div>
                    <strong>{e.subjectName || e.examName}</strong>
                    <b key={e.daysLeft} data-soon={e.daysLeft!=null && e.daysLeft<=3}>{e.daysLeft == null ? 'Date pending' : e.daysLeft === 0 ? 'Today' : e.daysLeft === 1 ? 'Tomorrow' : <><Counter value={e.daysLeft}/> days</>}</b>
                  </div>
                  {e.subjectName && e.subjectName !== e.examName && <p>{e.examName}</p>}
                  {e.hasData ? (
                    <details>
                      <summary>Readiness estimate · {e.readinessScore}%</summary>
                      <p>
                        {e.avgScore != null ? e.avgScore + '% average' : 'No marks'} ·{' '}
                        {e.completedSubjectSlots}/{e.totalSubjectSlots} sessions. Marks count for 60% and
                        progress for 40% when both are available.
                      </p>
                    </details>
                  ) : (
                    <p>No preparation data yet</p>
                  )}
                </section>
              ))
            )}
          </section>
          <section>
            <header>
              <h2>Quick actions</h2>
            </header>
            <div className={styles.shortcuts}>
              {shortcuts.map(({ href, icon: Icon, label }) => (
                <Link key={href} href={href}>
                  <Icon size={19} />
                  {label}
                </Link>
              ))}
            </div>
          </section>
          {(loadingPriority || weakSubjectsList.length > 0) && (
            <section>
              <header>
                <h2>Needs practice</h2>
                <Link href="/priority" aria-label="Subject priorities">
                  <ArrowUpRight size={17} />
                </Link>
              </header>
              {loadingPriority ? (
                <p>Checking marks…</p>
              ) : (
                weakSubjectsList.map((item) => (
                  <div key={item.id || item.subjectName} className={styles.exam}>
                    <div>
                      <strong>{item.subjectName}</strong>
                      <b>
                        {item.averagePercentage != null
                          ? Math.round(item.averagePercentage) + '%'
                          : 'High priority'}
                      </b>
                    </div>
                    {item.reasons?.[0] && <p>{item.reasons[0]}</p>}
                    <Link href={'/chat?topic=' + encodeURIComponent(item.subjectName ?? '')}>
                      Practice with tutor <ArrowRight size={15} />
                    </Link>
                  </div>
                ))
              )}
            </section>
          )}
        </aside>
      </div>
      <StudyBento today={today} />
    </div>
  );
}
