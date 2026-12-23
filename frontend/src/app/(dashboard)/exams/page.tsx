'use client';
import {Counter} from '@/components/dashboard/StudyMotion';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  useUpcomingExams, 
  useHistoryExams, 
  useDeleteExam, 
  useMarkExamComplete 
} from '@/hooks/useExams';
import { useSubjects } from '@/hooks/useSubjects';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ExamModal } from '@/components/exams/ExamModal';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { AppButton } from '@/components/ui/AppButton';
import { 
  CalendarDays, 
  Plus, 
  Trash2, 
  Clock, 
  CheckCircle2, 
  History, 
  AlertCircle, 
  Flame, 
  Sparkles, 
  BookOpen, 
  ArrowRight, 
  Bot, 
  Edit3,
  Check,
  Target,
  Calendar,
  Timer,
  FileCheck2,
  Compass,
  CalendarCheck
} from 'lucide-react';
import { Exam, Subject } from '@/types/api.types';
import { getExamDateStatus } from '@/utils/dateHelpers';
import styles from './exams.module.css';

const difficultyClasses: Record<string, string> = {
  easy: styles.diffEasy,
  medium: styles.diffMedium,
  hard: styles.diffHard,
};

export default function ExamsPage() {
  const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>('upcoming');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<Exam | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);

  const { 
    data: rawUpcomingExams = [], 
    isLoading: loadingUpcoming, 
    error: errorUpcoming, 
    refetch: refetchUpcoming 
  } = useUpcomingExams();

  const { 
    data: rawHistoryExams = [], 
    isLoading: loadingHistory, 
    error: errorHistory, 
    refetch: refetchHistory 
  } = useHistoryExams();

  const { data: subjects = [] } = useSubjects();

  const { mutate: deleteExam } = useDeleteExam();
  const { mutate: markExamComplete, isPending: markingComplete } = useMarkExamComplete();

  // Create subject lookup map for reliable subject name resolution
  const subjectMap = useMemo(() => {
    const map = new Map<string, Subject>();
    subjects.forEach((s) => map.set(s.id, s));
    return map;
  }, [subjects]);

  // Helper to extract display subject name
  const getSubjectName = (exam: Exam): string => {
    const subId = exam.subjectId || exam.subject?.id;
    if (subId && subjectMap.has(subId)) {
      return subjectMap.get(subId)!.name;
    }
    if (exam.subject && typeof exam.subject === 'object') {
      if (exam.subject.name) return exam.subject.name;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw = exam.subject as any;
      if (raw.subjectName) return raw.subjectName;
    }
    const rawSub = (exam as unknown as { subject?: unknown }).subject;
    if (typeof rawSub === 'string' && rawSub.trim()) {
      return rawSub.trim();
    }
    return exam.examName || 'Subject';
  };

  // Helper to extract subject code
  const getSubjectCode = (exam: Exam): string | null => {
    const subId = exam.subjectId || exam.subject?.id;
    if (subId && subjectMap.has(subId)) {
      return subjectMap.get(subId)!.subjectCode || null;
    }
    if (exam.subject && typeof exam.subject === 'object' && exam.subject.subjectCode) {
      return exam.subject.subjectCode;
    }
    return null;
  };

  // Partition exams client-side based on actual local calendar date to guarantee 100% date correctness
  const { upcomingExams, historyExams } = useMemo(() => {
    const allKnown = [...rawUpcomingExams, ...rawHistoryExams];
    const seenIds = new Set<string>();
    const unique = allKnown.filter((e) => {
      if (seenIds.has(e.id)) return false;
      seenIds.add(e.id);
      return true;
    });

    const upcoming: Exam[] = [];
    const history: Exam[] = [];

    unique.forEach((exam) => {
      const statusInfo = getExamDateStatus(exam.examDate);
      if (exam.isCompleted === true || statusInfo?.status === 'PAST') {
        history.push(exam);
      } else {
        upcoming.push(exam);
      }
    });

    // Sort upcoming ascending (nearest first)
    upcoming.sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime());
    // Sort history descending (most recent first)
    history.sort((a, b) => new Date(b.examDate).getTime() - new Date(a.examDate).getTime());

    return { upcomingExams: upcoming, historyExams: history };
  }, [rawUpcomingExams, rawHistoryExams]);

  const isLoading = activeTab === 'upcoming' ? loadingUpcoming : loadingHistory;
  const error = activeTab === 'upcoming' ? errorUpcoming : errorHistory;
  const refetch = activeTab === 'upcoming' ? refetchUpcoming : refetchHistory;

  const upcomingCount = upcomingExams.length;
  const historyCount = historyExams.length;
  const totalExamsCount = upcomingCount + historyCount;

  // Nearest upcoming exam
  const nearestExam = upcomingExams[0] || null;
  const nearestStatus = nearestExam ? getExamDateStatus(nearestExam.examDate) : null;
  const isNearestToday = nearestStatus?.status === 'TODAY';

  const handleOpenAdd = () => {
    setEditingExam(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (exam: Exam) => {
    setEditingExam(exam);
    setModalOpen(true);
  };

  // Helper for semantic countdown class
  const getCountdownClass = (statusInfo: ReturnType<typeof getExamDateStatus>) => {
    if (!statusInfo) return styles.countdownNormal;
    if (statusInfo.status === 'TODAY') return styles.countdownToday;
    if (statusInfo.daysDiff <= 3) return styles.countdownUrgent;
    if (statusInfo.daysDiff <= 13) return styles.countdownApproaching;
    if (statusInfo.daysDiff <= 30) return styles.countdownNormal;
    return styles.countdownDistant;
  };

  if (isLoading) {
    return (
      <div className={`${styles.container} ${styles.skeletonList}`}>
        <div className={styles.skeletonOverview} />
        {[...Array(3)].map((_, i) => (
          <div key={i} className={styles.skeletonCard} style={{ animationDelay: `${i * 100}ms` }} />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <ErrorState
          title="Could Not Load Exams"
          message="We were unable to retrieve your exam schedule from the server."
          suggestion="Please check your connection and retry."
          onRetry={refetch}
        />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* ── Page Header with Exam Actions ── */}
      <PageHeader
        title="Exams"
        subtitle="Check what’s coming up and plan your revision."
        breadcrumb={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Exams' }]}
        action={
          <div className={styles.headerActionGroup}>
            <Link href="/mock-exams" className={styles.headerToolLink}>
              <FileCheck2 size={15} />
              <span>Mock Simulator</span>
            </Link>
            <Link href="/calendar-sync" className={styles.headerToolLink}>
              <CalendarCheck size={15} />
              <span>Sync Alerts</span>
            </Link>
            <AppButton leftIcon={<Plus size={16} />} onClick={handleOpenAdd}>
              Add Exam
            </AppButton>
          </div>
        }
      />

      {/* ── Compact Exam Overview Metric Strip (Only for Real Data) ── */}
      {totalExamsCount > 0 && (
        <div className={styles.overviewStrip} role="region" aria-label="Exam Schedule Summary">
          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Upcoming Exams</span>
            <div className={styles.overviewValueRow}>
              <span className={styles.overviewValue}>{upcomingCount}</span>
              <CalendarDays size={16} className={styles.overviewIcon} />
            </div>
            <span className={styles.overviewMeta}>
              {upcomingCount === 1 ? '1 active deadline' : `${upcomingCount} active deadlines`}
            </span>
          </div>

          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Next Exam</span>
            <div className={styles.overviewValueRow}>
              <span className={styles.overviewValueText}>
                {nearestExam ? getSubjectName(nearestExam) : 'None Scheduled'}
              </span>
            </div>
            <span className={styles.overviewMeta}>
              {nearestExam?.examName || 'No pending tests'}
            </span>
          </div>

          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Days Remaining</span>
            <div className={styles.overviewValueRow}>
              <span className={`${styles.overviewValue} ${isNearestToday ? styles.textTeal : ''}`}>
                {nearestStatus ? (
                  isNearestToday ? 'Today' : nearestStatus.daysDiff === 1 ? '1 day' : `${nearestStatus.daysDiff}d`
                ) : '—'}
              </span>
              {isNearestToday ? (
                <Flame size={16} className={styles.iconFire} />
              ) : (
                <Clock size={16} className={styles.overviewIcon} />
              )}
            </div>
            <span className={styles.overviewMeta}>
              {nearestStatus?.formattedDate || 'Calendar clear'}
            </span>
          </div>

          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Completed Archive</span>
            <div className={styles.overviewValueRow}>
              <span className={styles.overviewValue}>{historyCount}</span>
              <CheckCircle2 size={16} className={styles.iconCompleted} />
            </div>
            <span className={styles.overviewMeta}>
              {historyCount === 1 ? '1 past milestone' : `${historyCount} past milestones`}
            </span>
          </div>
        </div>
      )}

      {/* ── Segmented Navigation Tabs ── */}
      <div className={styles.viewTabs} role="tablist" aria-label="Exam Schedule Views">
        <button
          role="tab"
          aria-selected={activeTab === 'upcoming'}
          onClick={() => setActiveTab('upcoming')}
          className={`${styles.viewTab} ${activeTab === 'upcoming' ? styles.viewTabActive : ''}`}
        >
          <CalendarDays size={15} />
          <span>Upcoming Exams</span>
          <span className={styles.countBadge}>{upcomingCount}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`${styles.viewTab} ${activeTab === 'history' ? styles.viewTabActive : ''}`}
        >
          <History size={15} />
          <span>Exam History</span>
          {historyCount > 0 && <span className={styles.countBadge}>{historyCount}</span>}
        </button>
      </div>

      {/* ── UPCOMING EXAMS TAB ── */}
      {activeTab === 'upcoming' && (
        !upcomingCount ? (
          <div className={styles.emptyWrap}>
            <EmptyState
              icon={CalendarDays}
              title="No Upcoming Exams Scheduled"
              message="Your exam calendar is clear. Add your next exam to start building countdowns, preparation windows, and personalized study priorities."
              action={{ label: 'Add Your First Exam', onClick: handleOpenAdd, icon: Plus }}
            />

            {/* Informational capabilities callout below empty state */}
            <div className={styles.capabilitiesBanner}>
              <span className={styles.capabilitiesTag}>Exams Power Your Academic Plan</span>
              <div className={styles.capabilitiesGrid}>
                <div className={styles.capItem}>
                  <Calendar size={16} className={styles.capIcon} />
                  <div>
                    <strong className={styles.capTitle}>Dynamic Timetable Synthesis</strong>
                    <p className={styles.capDesc}>Calculates daily study capacity based on your exam proximity.</p>
                  </div>
                </div>
                <div className={styles.capItem}>
                  <Target size={16} className={styles.capIcon} />
                  <div>
                    <strong className={styles.capTitle}>Intelligent Weak-Topic Prioritization</strong>
                    <p className={styles.capDesc}>Balances topic difficulty weights before deadlines arrive.</p>
                  </div>
                </div>
                <div className={styles.capItem}>
                  <Bot size={16} className={styles.capIcon} />
                  <div>
                    <strong className={styles.capTitle}>Grounded AI Revision Checkpoints</strong>
                    <p className={styles.capDesc}>Generates targeted recall quizzes from uploaded syllabus materials.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.upcomingWorkspace}>
            
            {/* ── Dominant Next Exam Primary Focus Hero Card ── */}
            {nearestExam && (
              <div 
                className={`${styles.nextExamHero} ${isNearestToday ? styles.nextExamHeroToday : ''}`}
                role="region" 
                aria-label="Next Upcoming Exam Focus"
              >
                <div className={styles.heroTopBar}>
                  <div className={styles.heroBadgeRow}>
                    <span className={isNearestToday ? styles.heroBadgeToday : styles.heroBadgeNext}>
                      {isNearestToday ? (
                        <>
                          <Flame size={12} className="inline mr-1 text-amber-400" />
                          Today&apos;s Exam
                        </>
                      ) : (
                        <>
                          <Sparkles size={12} className="inline mr-1 text-sky-500 dark:text-sky-400" />
                          Next Exam Focus
                        </>
                      )}
                    </span>
                    {getSubjectCode(nearestExam) && (
                      <span className={styles.heroSubjectCode}>{getSubjectCode(nearestExam)}</span>
                    )}
                  </div>
                  <span className={`${styles.difficultyTag} ${difficultyClasses[nearestExam.difficulty] || styles.diffMedium}`}>
                    {nearestExam.difficulty} difficulty
                  </span>
                </div>

                <div className={styles.heroMainGrid}>
                  <div className={styles.heroInfoColumn}>
                    <h2 className={styles.heroSubjectName}>
                      {getSubjectName(nearestExam)}
                    </h2>
                    {nearestExam.examName && nearestExam.examName !== getSubjectName(nearestExam) && (
                      <p className={styles.heroExamSubtitle}>{nearestExam.examName}</p>
                    )}

                    <div className={styles.heroMetaRow}>
                      <span className={styles.heroDateText}>
                        <Calendar size={14} className={styles.heroMetaIcon} />
                        {new Date(nearestExam.examDate).toLocaleDateString('en-US', {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </span>
                      {nearestExam.examType && (
                        <span className={styles.heroMetaChip}>{nearestExam.examType}</span>
                      )}
                      {nearestExam.durationHours && (
                        <span className={styles.heroMetaChip}>{nearestExam.durationHours}h duration</span>
                      )}
                    </div>

                    {nearestExam.syllabusCovered && (
                      <div className={styles.heroNotesBox}>
                        <Target size={13} className={styles.heroNotesIcon} />
                        <p className={styles.heroNotesText}>Syllabus: {nearestExam.syllabusCovered}</p>
                      </div>
                    )}

                    {/* Preparation Urgency & Readiness Bar */}
                    {nearestStatus && (
                      <div className={styles.prepBarWrap}>
                        <div className={styles.prepBarLabels}>
                          <span>Exam Proximity &amp; Prep Priority</span>
                          <span>
                            {isNearestToday
                              ? 'Peak Urgency (Today)'
                              : nearestStatus.daysDiff <= 3
                                ? 'Final Sprint Window'
                                : nearestStatus.daysDiff <= 14
                                  ? 'Active Revision Phase'
                                  : 'Foundation Building'}
                          </span>
                        </div>
                        <div className={styles.prepBarTrack}>
                          <div
                            className={styles.prepBarFill}
                            style={{
                              width: `${Math.min(100, Math.max(18, 100 - nearestStatus.daysDiff * 3))}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {nearestExam.notes && (
                      <div className={styles.heroNotesBox}>
                        <BookOpen size={13} className={styles.heroNotesIcon} />
                        <p className={styles.heroNotesText}>{nearestExam.notes}</p>
                      </div>
                    )}
                  </div>

                  {/* Right Countdown Block */}
                  <div className={styles.heroCountdownColumn}>
                    <div className={`${styles.heroCountdownBox} ${isNearestToday ? styles.heroCountdownBoxToday : ''}`}>
                      <span className={styles.heroCountdownNumber}>
                        {isNearestToday ? 'TODAY' : <Counter value={nearestStatus?.daysDiff ?? 0}/>}
                      </span>
                      <span className={styles.heroCountdownLabel}>
                        {isNearestToday ? 'EXAM IS TODAY' : nearestStatus?.daysDiff === 1 ? 'DAY REMAINING' : 'DAYS REMAINING'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Hero Action Footer */}
                <div className={styles.heroActionFooter}>
                  <div className={styles.heroActionGroupLeft}>
                    <Link href="/timetable" className={styles.heroPrimaryAction}>
                      <span>View Preparation Schedule</span>
                      <ArrowRight size={14} />
                    </Link>
                    <Link
                      href={`/mock-exams?examId=${encodeURIComponent(nearestExam.id)}`}
                      className={styles.heroSecondaryAction}
                    >
                      <FileCheck2 size={14} />
                      <span>Take Mock Paper</span>
                    </Link>
                    <Link
                      href={`/focus?subjectId=${encodeURIComponent(nearestExam.subjectId || '')}`}
                      className={styles.heroSecondaryAction}
                    >
                      <Timer size={14} />
                      <span>Focus Sprint</span>
                    </Link>
                    <Link
                      href={`/recommendations?q=${encodeURIComponent(getSubjectName(nearestExam))}`}
                      className={styles.heroSecondaryAction}
                    >
                      <Compass size={14} />
                      <span>Crash Course</span>
                    </Link>
                    <Link 
                      href={`/chat?subject=${encodeURIComponent(getSubjectName(nearestExam))}`}
                      className={styles.heroSecondaryAction}
                    >
                      <Bot size={14} />
                      <span>Ask AI Tutor</span>
                    </Link>
                  </div>

                  <div className={styles.heroActionGroupRight}>
                    <button
                      type="button"
                      onClick={() => markExamComplete(nearestExam.id)}
                      disabled={markingComplete}
                      className={styles.heroBtnComplete}
                      title="Mark as completed"
                      aria-label="Mark exam as completed"
                    >
                      <Check size={14} />
                      <span>Mark Done</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(nearestExam)}
                      className={styles.heroBtnEdit}
                      title="Edit exam"
                      aria-label="Edit exam"
                    >
                      <Edit3 size={14} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(nearestExam)}
                      className={styles.heroBtnDelete}
                      title="Delete exam"
                      aria-label="Delete exam"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Upcoming Exams Chronological Timeline Rows ── */}
            <div className={styles.timelineSection}>
              <div className={styles.sectionHeaderRow}>
                <h3 className={styles.sectionHeaderTitle}>
                  Upcoming Exam Timeline <span className={styles.countBadge}>{upcomingCount}</span>
                </h3>
                <span className={styles.sectionHeaderSubtitle}>Chronological order of target deadlines</span>
              </div>

              <div className={styles.timelineList}>
                {upcomingExams.map((exam, index) => {
                  const statusInfo = getExamDateStatus(exam.examDate);
                  const isToday = statusInfo?.status === 'TODAY';
                  const subName = getSubjectName(exam);
                  const subCode = getSubjectCode(exam);
                  const parsedDate = new Date(exam.examDate);
                  const countdownClass = getCountdownClass(statusInfo);

                  return (
                    <div 
                      key={exam.id} 
                      className={`${styles.timelineCard} ${isToday ? styles.timelineCardToday : ''}`}
                      style={{ animationDelay: `${index * 40}ms` }}
                    >
                      {/* Left: Date Badge */}
                      <div className={styles.dateBlock}>
                        <span className={styles.dateDay}>{parsedDate.getDate()}</span>
                        <span className={styles.dateMonth}>
                          {parsedDate.toLocaleString('en-US', { month: 'short' })}
                        </span>
                      </div>

                      {/* Middle: Subject & Exam Details */}
                      <div className={styles.timelineContent}>
                        <div className={styles.timelineTitleRow}>
                          <h4 className={styles.timelineSubjectName}>{subName}</h4>
                          {subCode && <span className={styles.subjectCodePill}>{subCode}</span>}
                          {exam.examType && <span className={styles.subjectCodePill}>{exam.examType}</span>}
                          <span className={`${styles.difficultyTag} ${difficultyClasses[exam.difficulty] || styles.diffMedium}`}>
                            {exam.difficulty}
                          </span>
                        </div>

                        {exam.examName && exam.examName !== subName && (
                          <p className={styles.timelineExamSubtitle}>{exam.examName}</p>
                        )}

                        {exam.syllabusCovered && (
                          <p className={styles.timelineNotes}>Syllabus: {exam.syllabusCovered}</p>
                        )}

                        {exam.notes && (
                          <p className={styles.timelineNotes}>{exam.notes}</p>
                        )}
                      </div>

                      {/* Right: Countdown Badge & Actions */}
                      <div className={styles.timelineRightSide}>
                        <span className={`${styles.countdownBadge} ${countdownClass}`}>
                          {isToday ? (
                            <Flame size={13} className="text-sky-500 dark:text-sky-400 inline mr-1" />
                          ) : (
                            <Clock size={13} className="inline mr-1 text-slate-400" />
                          )}
                          {statusInfo?.label || 'Scheduled'}
                        </span>

                        <div className={styles.timelineActions}>
                          <Link
                            href={`/mock-exams?examId=${encodeURIComponent(exam.id)}`}
                            className={styles.btnAiAction}
                            title={`Start mock exam for ${subName}`}
                          >
                            <FileCheck2 size={14} />
                            <span className={styles.btnAiText}>Mock</span>
                          </Link>

                          <Link
                            href={`/focus?subjectId=${encodeURIComponent(exam.subjectId || '')}`}
                            className={styles.btnAiAction}
                            title={`Start Smart Focus timer for ${subName}`}
                          >
                            <Timer size={14} />
                            <span className={styles.btnAiText}>Focus</span>
                          </Link>

                          <Link 
                            href={`/chat?subject=${encodeURIComponent(subName)}`}
                            className={styles.btnAiAction}
                            title="Ask AI Tutor for this subject"
                            aria-label={`Ask AI Tutor about ${subName}`}
                          >
                            <Bot size={14} />
                            <span className={styles.btnAiText}>Ask AI</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => markExamComplete(exam.id)}
                            disabled={markingComplete}
                            className={styles.btnComplete}
                            title="Mark as Done"
                            aria-label={`Mark ${subName} exam as complete`}
                          >
                            <CheckCircle2 size={14} />
                            <span>Mark Done</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(exam)}
                            className={styles.btnEdit}
                            title="Edit exam"
                            aria-label={`Edit ${subName} exam`}
                          >
                            <Edit3 size={15} />
                          </button>

                          <button 
                            type="button"
                            onClick={() => setDeleteTarget(exam)} 
                            className={styles.btnDelete}
                            aria-label={`Delete ${subName} exam`}
                            title="Delete exam"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )
      )}

      {/* ── EXAM HISTORY TAB ── */}
      {activeTab === 'history' && (
        !historyCount ? (
          <EmptyState
            icon={History}
            title="Exam History is Empty"
            message="Completed exams and past deadlines will appear here automatically after their exam dates have passed."
          />
        ) : (
          <div className={styles.historyWorkspace}>
            <div className={styles.sectionHeaderRow}>
              <h3 className={styles.sectionHeaderTitle}>
                Historical Milestones Archive <span className={styles.countBadge}>{historyCount}</span>
              </h3>
              <span className={styles.sectionHeaderSubtitle}>Completed exams and past semester deadlines</span>
            </div>

            <div className={styles.historyList}>
              {historyExams.map((exam, index) => {
                const statusInfo = getExamDateStatus(exam.examDate);
                const isCompleted = exam.isCompleted === true;
                const subName = getSubjectName(exam);
                const subCode = getSubjectCode(exam);
                const parsedDate = new Date(exam.examDate);

                return (
                  <div 
                    key={exam.id} 
                    className={styles.historyCard} 
                    style={{ animationDelay: `${index * 40}ms` }}
                  >
                    <div className={styles.historyDateBlock}>
                      <span className={styles.dateDay}>{parsedDate.getDate()}</span>
                      <span className={styles.dateMonth}>
                        {parsedDate.toLocaleString('en-US', { month: 'short' })}
                      </span>
                      <span className={styles.dateYear}>{parsedDate.getFullYear()}</span>
                    </div>

                    <div className={styles.historyContent}>
                      <div className={styles.timelineTitleRow}>
                        <h4 className={styles.historySubjectName}>{subName}</h4>
                        {subCode && <span className={styles.subjectCodePill}>{subCode}</span>}
                        <span className={`${styles.difficultyTag} ${difficultyClasses[exam.difficulty] || styles.diffMedium}`}>
                          {exam.difficulty}
                        </span>
                      </div>

                      {exam.examName && exam.examName !== subName && (
                        <p className={styles.timelineExamSubtitle}>{exam.examName}</p>
                      )}

                      {exam.notes && (
                        <p className={styles.historyNotes}>{exam.notes}</p>
                      )}
                    </div>

                    <div className={styles.historyRightSide}>
                      {isCompleted ? (
                        <span className={styles.completedBadge}>
                          <CheckCircle2 size={13} /> Completed
                        </span>
                      ) : (
                        <span className={styles.pastBadge}>
                          <AlertCircle size={13} /> {statusInfo?.label || 'Past Milestone'}
                        </span>
                      )}

                      <div className={styles.historyActions}>
                        <Link 
                          href={`/chat?subject=${encodeURIComponent(subName)}`}
                          className={styles.btnAiAction}
                          title="Ask AI Tutor"
                          aria-label={`Ask AI Tutor about ${subName}`}
                        >
                          <Bot size={14} />
                          <span className={styles.btnAiText}>Ask AI</span>
                        </Link>

                        <button 
                          type="button"
                          onClick={() => setDeleteTarget(exam)} 
                          className={styles.btnDelete}
                          aria-label={`Delete ${subName} exam`}
                          title="Delete exam"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )
      )}

      {/* ── Create / Edit Exam Modal ── */}
      <ExamModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingExam(null);
        }}
        editExam={editingExam}
      />

      {/* ── Secure Delete Confirmation Dialog ── */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteExam(deleteTarget.id)}
        title="Delete Exam"
        message={`Remove "${deleteTarget ? getSubjectName(deleteTarget) : 'this exam'}" from your schedule? This action cannot be undone.`}
        variant="danger"
        confirmLabel="Delete"
      />
    </div>
  );
}

