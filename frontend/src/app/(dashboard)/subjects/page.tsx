'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSubjects, useDeleteSubject } from '@/hooks/useSubjects';
import { useUpcomingExams, useHistoryExams } from '@/hooks/useExams';
import { useMaterials } from '@/hooks/useMaterials';
import { usePriority, usePerformanceReport } from '@/hooks/usePerformance';
import { timetableApi } from '@/api/timetable.api';
import { QK } from '@/constants/queryKeys';
import { PageHeader } from '@/components/layout/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { SubjectModal } from '@/components/subjects/SubjectModal';
import { ExamModal } from '@/components/exams/ExamModal';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import { AppButton } from '@/components/ui/AppButton';
import { 
  BookOpen, Calculator, Code2, Atom, Globe2,
  Plus, 
  Trash2, 
  Pencil, 
  Clock, 
  Calendar, 
  History, 
  CheckCircle2, 
  AlertCircle,
  FileText,
  BarChart3,
  Bot,
  Search,
  ArrowUpDown,
  MoreVertical,
  Flame,
  ArrowRight,
  Layers,
  GraduationCap,
  CalendarDays
} from 'lucide-react';
import { Subject, Exam, StudyMaterial, TimetableSlot, SubjectPriority } from '@/types/api.types';
import { getExamDateStatus } from '@/utils/dateHelpers';
import styles from './subjects.module.css';

function formatTimeWindow(startTime?: string, endTime?: string): string {
  if (!startTime || !endTime) return '';
  try {
    const startStr = new Date(`1970-01-01T${startTime}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    const endStr = new Date(`1970-01-01T${endTime}`).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
    return `${startStr} – ${endStr}`;
  } catch {
    return `${startTime} – ${endTime}`;
  }
}

export default function SubjectsPage() {
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [examModalSubjectId, setExamModalSubjectId] = useState<string | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'name' | 'exam' | 'priority' | 'target'>('default');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close overflow menu on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };

    if (openMenuId) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenuId]);

  // ── Real Backend Data Hooks ────────────────────────────────────────────────
  const { data: subjects = [], isLoading: loadingSubjects, error: errorSubjects, refetch: refetchSubjects } = useSubjects();
  const { 
    data: upcomingExams = [], 
    isLoading: loadingUpcomingExams, 
    error: errorUpcomingExams, 
    refetch: refetchUpcomingExams 
  } = useUpcomingExams();
  const { data: historyExams = [], isLoading: loadingHistoryExams } = useHistoryExams();
  const { data: materials = [] } = useMaterials();
  const { data: priorityList = [] } = usePriority();
  const { data: performanceReport } = usePerformanceReport();
  const { data: timetable } = useQuery({
    queryKey: QK.timetable,
    queryFn: timetableApi.getActive,
  });

  const { mutate: deleteSubject } = useDeleteSubject();

  // ── Memoized Entity Relational Maps ────────────────────────────────────────
  // Map upcoming exams by subjectId and subjectName
  const examsBySubject = useMemo(() => {
    const map = new Map<string, Exam[]>();
    upcomingExams.forEach((exam) => {
      const subId = exam.subjectId || exam.subject?.id;
      if (subId) {
        const list = map.get(subId) || [];
        list.push(exam);
        map.set(subId, list);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawSub = exam.subject as any;
      const subName = (exam.subject?.name || rawSub?.subjectName || (typeof exam.subject === 'string' ? exam.subject : '')).toLowerCase().trim();
      if (subName) {
        const list = map.get(subName) || [];
        if (!subId || map.get(subName) !== map.get(subId)) {
          list.push(exam);
          map.set(subName, list);
        }
      }
    });
    // Sort each subject's exams by nearest date first
    map.forEach((list) => {
      list.sort((a, b) => new Date(a.examDate).getTime() - new Date(b.examDate).getTime());
    });
    return map;
  }, [upcomingExams]);

  // Map study materials by subjectId
  const materialsBySubject = useMemo(() => {
    const map = new Map<string, StudyMaterial[]>();
    materials.forEach((mat) => {
      const subId = mat.subjectId;
      if (subId) {
        const list = map.get(subId) || [];
        list.push(mat);
        map.set(subId, list);
      }
    });
    return map;
  }, [materials]);

  // Map timetable slots by subjectId
  const slotsBySubject = useMemo(() => {
    const map = new Map<string, TimetableSlot[]>();
    (timetable?.slots || []).forEach((slot) => {
      const subId = slot.subjectId || slot.subject?.id;
      if (subId) {
        const list = map.get(subId) || [];
        list.push(slot);
        map.set(subId, list);
      }
    });
    return map;
  }, [timetable]);

  // Map priority by subjectId and subjectName
  const priorityBySubject = useMemo(() => {
    const map = new Map<string, SubjectPriority>();
    (priorityList || []).forEach((p) => {
      if (p.id) map.set(p.id, p);
      if (p.subjectName) map.set(p.subjectName.toLowerCase().trim(), p);
    });
    return map;
  }, [priorityList]);

  // Map performance by subjectId and subjectName
  const performanceBySubject = useMemo(() => {
    const map = new Map<string, number>();
    (performanceReport?.subjectBreakdown || []).forEach((sb) => {
      if (sb.subjectId) map.set(sb.subjectId, sb.averageScore);
      if (sb.subjectName) map.set(sb.subjectName.toLowerCase().trim(), sb.averageScore);
    });
    return map;
  }, [performanceReport]);

  // ── Subject Partitioning ──────────────────────────────────────────────────
  const activeSubjects = useMemo(() => {
    return subjects.filter((s) => !s.isCompleted);
  }, [subjects]);

  const historySubjects = useMemo(() => {
    return subjects.filter((s) => s.isCompleted);
  }, [subjects]);

  // ── Filtered & Sorted Active Subjects ─────────────────────────────────────
  const filteredActiveSubjects = useMemo(() => {
    let result = [...activeSubjects];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.subjectCode && s.subjectCode.toLowerCase().includes(q))
      );
    }

    result.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      if (sortBy === 'exam') {
        const aExams = examsBySubject.get(a.id) || examsBySubject.get(a.name.toLowerCase().trim()) || [];
        const bExams = examsBySubject.get(b.id) || examsBySubject.get(b.name.toLowerCase().trim()) || [];
        const aDateStr = aExams[0]?.examDate || a.examDate;
        const bDateStr = bExams[0]?.examDate || b.examDate;
        const aDate = aDateStr ? new Date(aDateStr).getTime() : Infinity;
        const bDate = bDateStr ? new Date(bDateStr).getTime() : Infinity;
        return aDate - bDate;
      }
      if (sortBy === 'priority') {
        const aPri = priorityBySubject.get(a.id) || priorityBySubject.get(a.name.toLowerCase().trim());
        const bPri = priorityBySubject.get(b.id) || priorityBySubject.get(b.name.toLowerCase().trim());
        const priScore = (p?: SubjectPriority) => {
          if (!p) return 0;
          if (p.priorityLevel === 'HIGH') return 3;
          if (p.priorityLevel === 'MEDIUM') return 2;
          if (p.priorityLevel === 'LOW') return 1;
          return 0;
        };
        return priScore(bPri) - priScore(aPri);
      }
      if (sortBy === 'target') {
        return (b.targetHours || 0) - (a.targetHours || 0);
      }
      return 0;
    });

    return result;
  }, [activeSubjects, searchQuery, sortBy, examsBySubject, priorityBySubject]);

  // ── Overview Metric Calculations (Real Data Only) ──────────────────────────
  const totalUpcomingExamsCount = useMemo(() => {
    let count = 0;
    activeSubjects.forEach((s) => {
      const sExams = examsBySubject.get(s.id) || examsBySubject.get(s.name.toLowerCase().trim()) || [];
      if (sExams.length > 0) {
        count += sExams.length;
      } else if (s.examDate) {
        const st = getExamDateStatus(s.examDate);
        if (st && st.status !== 'PAST') count += 1;
      }
    });
    return count;
  }, [activeSubjects, examsBySubject]);

  const subjectsNeedingAttentionCount = useMemo(() => {
    return activeSubjects.filter((s) => {
      const pri = priorityBySubject.get(s.id) || priorityBySubject.get(s.name.toLowerCase().trim());
      if (pri?.priorityLevel === 'HIGH') return true;
      const sExams = examsBySubject.get(s.id) || examsBySubject.get(s.name.toLowerCase().trim()) || [];
      const examDate = sExams[0]?.examDate || s.examDate;
      if (examDate) {
        const statusInfo = getExamDateStatus(examDate);
        if (statusInfo && (statusInfo.status === 'TODAY' || statusInfo.daysDiff <= 7)) {
          return true;
        }
      }
      return false;
    }).length;
  }, [activeSubjects, priorityBySubject, examsBySubject]);

  const totalMaterialsCount = useMemo(() => {
    let count = 0;
    activeSubjects.forEach((s) => {
      count += (materialsBySubject.get(s.id) || []).length;
    });
    return count;
  }, [activeSubjects, materialsBySubject]);

  const activeSubjectsCount = activeSubjects.length;
  const historyRecordsCount = historySubjects.length + (historyExams?.length || 0);

  // ── Action Handlers ────────────────────────────────────────────────────────
  const handleOpenAddSubject = () => {
    setEditingSubject(null);
    setSubjectModalOpen(true);
  };

  const handleOpenEditSubject = (subject: Subject) => {
    setEditingSubject(subject);
    setSubjectModalOpen(true);
    setOpenMenuId(null);
  };

  const handleOpenAddExam = (subjectId?: string) => {
    setExamModalSubjectId(subjectId);
    setExamModalOpen(true);
    setOpenMenuId(null);
  };

  const isLoading = activeTab === 'active' 
    ? loadingSubjects 
    : loadingSubjects || loadingHistoryExams;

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

  if (errorSubjects) {
    return (
      <div className="p-6">
        <ErrorState
          title="Could Not Load Subjects"
          message="We were unable to retrieve your subject curriculum from the server."
          suggestion="Please check your connection and retry."
          onRetry={refetchSubjects}
        />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* ── 1. Page Header with Single Primary Add Action ── */}
      <PageHeader
        title="My Subjects"
        subtitle="Open a subject to add marks, review notes or start a tutoring session."
        breadcrumb={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Subjects' }]}
        action={
          <AppButton leftIcon={<Plus size={16} />} onClick={handleOpenAddSubject}>
            Add Subject
          </AppButton>
        }
      />

      {/* ── 2. Compact Academic Overview Information Strip ── */}
      {activeSubjectsCount > 0 && (
        <div className={styles.overviewStrip} role="region" aria-label="Academic Workspace Overview">
          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Active Courses</span>
            <div className={styles.overviewValueRow}>
              <span className={styles.overviewValue}>{activeSubjectsCount}</span>
              <BookOpen size={16} className={styles.overviewIcon} />
            </div>
            <span className={styles.overviewMeta}>
              {activeSubjectsCount === 1 ? '1 active semester course' : `${activeSubjectsCount} active semester courses`}
            </span>
          </div>

          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Upcoming Exams</span>
            <div className={styles.overviewValueRow}>
              <span className={styles.overviewValue}>{totalUpcomingExamsCount}</span>
              <CalendarDays size={16} className={styles.overviewIcon} />
            </div>
            <span className={styles.overviewMeta}>
              {totalUpcomingExamsCount === 1 ? '1 scheduled test' : `${totalUpcomingExamsCount} scheduled tests`}
            </span>
          </div>

          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Needing Attention</span>
            <div className={styles.overviewValueRow}>
              <span className={`${styles.overviewValue} ${subjectsNeedingAttentionCount > 0 ? styles.textAmber : ''}`}>
                {subjectsNeedingAttentionCount}
              </span>
              {subjectsNeedingAttentionCount > 0 ? (
                <Flame size={16} className={styles.iconFire} />
              ) : (
                <CheckCircle2 size={16} className={styles.iconCompleted} />
              )}
            </div>
            <span className={styles.overviewMeta}>
              {subjectsNeedingAttentionCount > 0
                ? 'High priority or exam <= 7d'
                : 'All courses on track'}
            </span>
          </div>

          <div className={styles.overviewCard}>
            <span className={styles.overviewKey}>Linked Materials</span>
            <div className={styles.overviewValueRow}>
              <span className={styles.overviewValue}>{totalMaterialsCount}</span>
              <FileText size={16} className={styles.overviewIcon} />
            </div>
            <span className={styles.overviewMeta}>
              {totalMaterialsCount === 1 ? '1 uploaded study file' : `${totalMaterialsCount} uploaded study files`}
            </span>
          </div>
        </div>
      )}

      {/* ── 3. Segmented Navigation Tabs ── */}
      <div className={styles.viewTabs} role="tablist" aria-label="Subject Views">
        <button
          role="tab"
          aria-selected={activeTab === 'active'}
          onClick={() => setActiveTab('active')}
          className={`${styles.viewTab} ${activeTab === 'active' ? styles.viewTabActive : ''}`}
        >
          <BookOpen size={15} />
          <span>Active Subjects</span>
          <span className={styles.countBadge}>{activeSubjectsCount}</span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className={`${styles.viewTab} ${activeTab === 'history' ? styles.viewTabActive : ''}`}
        >
          <History size={15} />
          <span>Subject History</span>
          {historyRecordsCount > 0 && <span className={styles.countBadge}>{historyRecordsCount}</span>}
        </button>
      </div>

      {/* ── ACTIVE SUBJECTS TAB ── */}
      {activeTab === 'active' && (
        !activeSubjectsCount ? (
          <div className={styles.emptyWrap}>
            <EmptyState
              icon={subjects.length ? CheckCircle2 : BookOpen}
              title={subjects.length ? "All Course Exams Completed!" : "No Active Subjects Added Yet"}
              message={
                subjects.length
                  ? "You have completed exams for all your registered courses. Check the Subject History tab to review past milestones, or add new subjects for your upcoming term."
                  : "Add your academic subjects and courses to organize your daily schedule, log marks, and let AI allocate optimal study time."
              }
              action={{
                label: 'Add Your First Subject',
                onClick: handleOpenAddSubject,
                icon: Plus,
              }}
            />

            {/* Informational capabilities callout below empty state */}
            <div className={styles.capabilitiesBanner}>
              <span className={styles.capabilitiesTag}>What you can do with a subject</span>
              <div className={styles.capabilitiesGrid}>
                <div className={styles.capItem}>
                  <Calendar size={16} className={styles.capIcon} />
                  <div>
                    <strong className={styles.capTitle}>Dynamic Study Scheduling</strong>
                    <p className={styles.capDesc}>Connects exam dates and weekly study targets to synthesize daily slots.</p>
                  </div>
                </div>
                <div className={styles.capItem}>
                  <FileText size={16} className={styles.capIcon} />
                  <div>
                    <strong className={styles.capTitle}>Grounded Academic Knowledge</strong>
                    <p className={styles.capDesc}>Organizes uploaded textbook PDFs, notes, and syllabus chapters per subject.</p>
                  </div>
                </div>
                <div className={styles.capItem}>
                  <Bot size={16} className={styles.capIcon} />
                  <div>
                    <strong className={styles.capTitle}>Specialized AI Tutor Context</strong>
                    <p className={styles.capDesc}>Provides step-by-step doubt clearing tailored to each specific course syllabus.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.workspaceSection}>
            
            {/* ── Search & Filter Controls (When Multiple Subjects Exist) ── */}
            {activeSubjectsCount > 1 && (
              <div className={styles.toolbar}>
                <div className={styles.searchBox}>
                  <Search size={15} className={styles.searchIcon} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search subjects by name or code..."
                    className={styles.searchInput}
                    aria-label="Search subjects"
                  />
                  {searchQuery && (
                    <button 
                      type="button" 
                      onClick={() => setSearchQuery('')} 
                      className={styles.clearSearchBtn}
                      aria-label="Clear search"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className={styles.sortWrapper}>
                  <ArrowUpDown size={14} className={styles.sortIcon} />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className={styles.sortSelect}
                    aria-label="Sort subjects"
                  >
                    <option value="default">Default Order</option>
                    <option value="name">Name (A–Z)</option>
                    <option value="exam">Nearest Exam</option>
                    <option value="priority">Highest Priority</option>
                    <option value="target">Target Hours</option>
                  </select>
                </div>
              </div>
            )}

            {/* ── Rich Subject Workspace Cards List ── */}
            <div className={styles.subjectList}>
              {filteredActiveSubjects.map((subject, index) => {
                const subjectExams = examsBySubject.get(subject.id) || 
                                     examsBySubject.get(subject.name.toLowerCase().trim()) || 
                                     [];
                let nearestExam = subjectExams[0] || null;
                if (!nearestExam && subject.examDate) {
                  const statusCheck = getExamDateStatus(subject.examDate);
                  if (statusCheck && statusCheck.status !== 'PAST') {
                    nearestExam = {
                      id: `subj-exam-${subject.id}`,
                      subjectId: subject.id,
                      examName: `${subject.name} Exam`,
                      examDate: subject.examDate,
                      difficulty: 'medium',
                      daysRemaining: subject.daysUntilExam,
                      isCompleted: false,
                    };
                  }
                }
                const examStatus = nearestExam ? getExamDateStatus(nearestExam.examDate) : null;
                const isExamToday = examStatus?.status === 'TODAY';

                const subjectMaterials = materialsBySubject.get(subject.id) || [];
                const materialsCount = subjectMaterials.length;
                const SymbolIcon = /math|statistic|calculus/i.test(subject.name) ? Calculator :
                  /program|computer|database|sql|algorithm|software/i.test(subject.name) ? Code2 :
                  /physics|chem|biology|science/i.test(subject.name) ? Atom :
                  /history|geography|english|language/i.test(subject.name) ? Globe2 : BookOpen;

                const subjectSlots = slotsBySubject.get(subject.id) || [];
                const covered = subjectSlots.filter(s => s.isCompleted || s.status === 'completed').length;
                const topics = Array.from(new Set(subjectSlots.map(s => s.chapter || s.topic).filter(Boolean)));
                // Find next upcoming/pending session for this subject
                const nextSession = subjectSlots.find((s) => s.status !== 'completed' && s.status !== 'skipped');

                const priorityData = priorityBySubject.get(subject.id) || priorityBySubject.get(subject.name.toLowerCase().trim());
                const priorityLevel = priorityData?.priorityLevel || null;

                const performanceScore = performanceBySubject.get(subject.id) ?? performanceBySubject.get(subject.name.toLowerCase().trim());

                const isMenuOpen = openMenuId === subject.id;

                return (
                  <div
                    key={subject.id}
                    className={styles.workspaceCard}
                    style={{ animationDelay: `${index * 40}ms` }}
                  >
                    {/* Left Subject Color Accent Indicator */}
                    <div 
                      className={styles.cardColorStrip} 
                      style={{ backgroundColor: subject.color || 'hsl(var(--primary))' }} 
                    />

                    <div className={styles.cardMainContent}>
                      {/* Top Row: Title, Code, Priority, Overflow Menu */}
                      <div className={styles.cardHeaderRow}>
                        <div className={styles.cardTitleGroup}>
                          <span className={styles.subjectSpine} style={{backgroundColor:subject.color || 'hsl(var(--primary))'}} aria-hidden><SymbolIcon size={19}/></span>
                          <h3 className={styles.subjectName}><Link href={`/subjects/${subject.id}`}>{subject.name}</Link></h3>
                          {subject.subjectCode && (
                            <span className={styles.subjectCodePill}>{subject.subjectCode}</span>
                          )}
                          {priorityLevel && (
                            <span className={`${styles.priorityBadge} ${
                              priorityLevel === 'HIGH' ? styles.priorityHigh :
                              priorityLevel === 'MEDIUM' ? styles.priorityMedium : styles.priorityLow
                            }`}>
                              {priorityLevel} PRIORITY
                            </span>
                          )}
                        </div>

                        {/* Contextual Action Overflow Menu */}
                        <div className={styles.menuContainer}>
                          <button
                            type="button"
                            onClick={() => setOpenMenuId(isMenuOpen ? null : subject.id)}
                            className={styles.menuTriggerBtn}
                            aria-label={`Actions for ${subject.name}`}
                            aria-expanded={isMenuOpen}
                          >
                            <MoreVertical size={16} />
                          </button>

                          {isMenuOpen && (
                            <div className={styles.dropdownMenu} ref={menuRef} role="menu">
                              <button
                                type="button"
                                onClick={() => handleOpenEditSubject(subject)}
                                className={styles.dropdownItem}
                                role="menuitem"
                              >
                                <Pencil size={14} />
                                <span>Edit Subject</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenAddExam(subject.id)}
                                className={styles.dropdownItem}
                                role="menuitem"
                              >
                                <Calendar size={14} />
                                <span>Schedule Exam</span>
                              </button>

                              <Link
                                href={`/materials?subjectId=${encodeURIComponent(subject.id)}`}
                                className={styles.dropdownItem}
                                role="menuitem"
                                onClick={() => setOpenMenuId(null)}
                              >
                                <FileText size={14} />
                                <span>View Materials</span>
                              </Link>

                              <Link
                                href={`/chat?subject=${encodeURIComponent(subject.name)}`}
                                className={styles.dropdownItem}
                                role="menuitem"
                                onClick={() => setOpenMenuId(null)}
                              >
                                <Bot size={14} />
                                <span>Ask AI Tutor</span>
                              </Link>

                              <div className={styles.dropdownDivider} />

                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteTarget(subject);
                                  setOpenMenuId(null);
                                }}
                                className={`${styles.dropdownItem} ${styles.dropdownItemDanger}`}
                                role="menuitem"
                              >
                                <Trash2 size={14} />
                                <span>Delete Subject</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Secondary Metadata Info (target hours, credits, semester) */}
                      {Boolean(subject.targetHours || subject.credits || subject.semester || subject.difficultyLevel) && (
                        <div className={styles.metadataPillsRow}>
                          {subject.difficultyLevel != null && (
                            <span className={styles.metaPill}>
                              Difficulty {subject.difficultyLevel}/5
                            </span>
                          )}
                          {Boolean(subject.targetHours) && (
                            <span className={styles.metaPill}>
                              <Clock size={12} className={styles.metaPillIcon} />
                              Target: {subject.targetHours}h / week
                            </span>
                          )}
                          {subject.credits && (
                            <span className={styles.metaPill}>
                              <GraduationCap size={12} className={styles.metaPillIcon} />
                              {subject.credits} Credits
                            </span>
                          )}
                          {subject.semester && (
                            <span className={styles.metaPill}>
                              <Layers size={12} className={styles.metaPillIcon} />
                              Semester {subject.semester}
                            </span>
                          )}
                        </div>
                      )}

                      {/* ── 4-Dimension Academic Relational Grid ── */}
                      <div className={styles.relationalGrid}>
                        {/* 1. Next Exam */}
                        <div className={styles.gridCell}>
                          <span className={styles.cellLabel}>
                            <Calendar size={13} className={styles.cellLabelIcon} />
                            Next Exam
                          </span>
                          {loadingUpcomingExams ? (
                            <p className={styles.cellQuietText}>Loading upcoming exam…</p>
                          ) : errorUpcomingExams ? (
                            <div className={styles.cellErrorRow}>
                              <p className={styles.cellErrorText}>Unable to load exam information</p>
                              <button 
                                type="button" 
                                onClick={() => refetchUpcomingExams()} 
                                className={styles.cellRetryBtn}
                              >
                                Retry
                              </button>
                            </div>
                          ) : nearestExam && examStatus ? (
                            <div className={styles.cellContent}>
                              <p className={styles.cellMainText}>{nearestExam.examName || `${subject.name} Exam`}</p>
                              <p className={styles.cellDateText}>
                                {new Date(nearestExam.examDate).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </p>
                              <div className={styles.cellSubRow}>
                                <span className={`${styles.countdownChip} ${
                                  isExamToday ? styles.chipToday :
                                  examStatus.daysDiff <= 3 ? styles.chipUrgent :
                                  examStatus.daysDiff <= 13 ? styles.chipApproaching : styles.chipNormal
                                }`}>
                                  {isExamToday ? (
                                    <>
                                      <Flame size={11} className="inline mr-1 text-amber-400" />
                                      Exam Today
                                    </>
                                  ) : (
                                    examStatus.label
                                  )}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <p className={styles.cellQuietText}>No upcoming exam</p>
                          )}
                        </div>

                        {/* 2. Next Study Session */}
                        <div className={styles.gridCell}>
                          <span className={styles.cellLabel}>
                            <Clock size={13} className={styles.cellLabelIcon} />
                            Next Study Session
                          </span>
                          {nextSession ? (
                            <div className={styles.cellContent}>
                              <p className={styles.cellMainText}>
                                {nextSession.topic || nextSession.chapter || 'Scheduled Study'}
                              </p>
                              <div className={styles.cellSubRow}>
                                <span className={styles.sessionTimeText}>
                                  {formatTimeWindow(nextSession.startTime, nextSession.endTime)}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <p className={styles.cellQuietText}>No sessions scheduled</p>
                          )}
                        </div>

                        {/* 3. Materials Count */}
                        <div className={styles.gridCell}>
                          <span className={styles.cellLabel}>
                            <FileText size={13} className={styles.cellLabelIcon} />
                            Study Materials
                          </span>
                          {materialsCount > 0 ? (
                            <div className={styles.cellContent}>
                              <p className={styles.cellMainText}>
                                {materialsCount === 1 ? '1 study material' : `${materialsCount} study materials`}
                              </p>
                              <Link 
                                href={`/materials?subjectId=${encodeURIComponent(subject.id)}`}
                                className={styles.cellLink}
                              >
                                <span>View Files</span>
                                <ArrowRight size={11} />
                              </Link>
                            </div>
                          ) : (
                            <p className={styles.cellQuietText}>No materials uploaded</p>
                          )}
                        </div>

                        {/* 4. Performance Context */}
                        <div className={styles.gridCell}>
                          <span className={styles.cellLabel}>
                            <BarChart3 size={13} className={styles.cellLabelIcon} />
                            Performance
                          </span>
                          {performanceScore !== undefined && performanceScore !== null ? (
                            <div className={styles.cellContent}>
                              <p className={styles.cellMainText}>{Math.round(performanceScore)}% average</p>
                              <span className={styles.cellSubText}>Based on recorded marks</span>
                            </div>
                          ) : (
                            <p className={styles.cellQuietText}>No data yet</p>
                          )}
                        </div>
                      </div>

                      <details className={styles.outline}>
                        <summary>Chapters &amp; files · {covered}/{subjectSlots.length} sessions complete</summary>
                        <div>
                          {subjectSlots.length>0 && <progress aria-label="Completed sessions" value={covered} max={subjectSlots.length}/>}
                          <p>Topics · {topics.length ? topics.join(' · ') : 'No scheduled topics yet'}</p>
                          {subjectMaterials.map(file => <Link key={file.id} href={'/materials?subjectId='+encodeURIComponent(subject.id)+'&file='+encodeURIComponent(file.id)}>{file.title || file.fileName}</Link>)}
                          {!materialsCount && <Link href={'/materials?subjectId='+encodeURIComponent(subject.id)+'&upload=1'}>Add study material</Link>}
                        </div>
                      </details>
                      {/* ── Footer Quick Action Bar ── */}
                      <div className={styles.cardFooterBar}>
                        <div className={styles.footerLeftActions}>
                          <Link
                            href={`/chat?subject=${encodeURIComponent(subject.name)}`}
                            className={styles.footerBtnAi}
                            title={`Ask AI Tutor about ${subject.name}`}
                          >
                            <Bot size={13} />
                            <span>Ask AI Tutor</span>
                          </Link>

                          <Link
                            href={`/materials?subjectId=${encodeURIComponent(subject.id)}`}
                            className={styles.footerBtnSecondary}
                            title={`View materials for ${subject.name}`}
                          >
                            <FileText size={13} />
                            <span>Materials</span>
                          </Link>

                          {nearestExam ? (
                            <Link
                              href="/exams"
                              className={styles.footerBtnSecondary}
                              title="View exam details in Exam Command Center"
                            >
                              <Calendar size={13} />
                              <span>View Exam</span>
                            </Link>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenAddExam(subject.id)}
                              className={styles.footerBtnSecondary}
                              title="Schedule an upcoming exam"
                            >
                              <Plus size={13} />
                              <span>Schedule Exam</span>
                            </button>
                          )}
                        </div>

                        <div className={styles.footerRightActions}>
                          <button
                            type="button"
                            onClick={() => handleOpenEditSubject(subject)}
                            className={styles.footerIconBtn}
                            title="Edit subject"
                            aria-label={`Edit ${subject.name}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(subject)}
                            className={`${styles.footerIconBtn} ${styles.footerIconBtnDelete}`}
                            title="Delete subject"
                            aria-label={`Delete ${subject.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>

          </div>
        )
      )}

      {/* ── SUBJECT HISTORY TAB ── */}
      {activeTab === 'history' && (
        !historySubjects.length && !historyExams?.length ? (
          <EmptyState
            icon={History}
            title="Subject History is Empty"
            message="Completed courses and past exam records will automatically appear here as your academic milestones conclude."
          />
        ) : (
          <div className={styles.historyWorkspace}>
            
            {/* Completed Courses Section */}
            {historySubjects.length > 0 && (
              <div className={styles.historySection}>
                <div className={styles.sectionHeaderRow}>
                  <h3 className={styles.sectionHeaderTitle}>
                    Completed Semester Courses <span className={styles.countBadge}>{historySubjects.length}</span>
                  </h3>
                  <span className={styles.sectionHeaderSubtitle}>
                    Courses whose academic terms and examination windows have finished
                  </span>
                </div>

                <div className={styles.subjectList}>
                  {historySubjects.map((subject, index) => {
                    const formattedLastExam = subject.lastExamDate
                      ? new Date(subject.lastExamDate).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : null;

                    return (
                      <div
                        key={subject.id}
                        className={styles.historyCard}
                        style={{ animationDelay: `${index * 40}ms` }}
                      >
                        <div 
                          className={styles.cardColorStrip} 
                          style={{ backgroundColor: subject.color || 'hsl(var(--muted-foreground))' }} 
                        />
                        
                        <div className={styles.historyMainContent}>
                          <div className={styles.cardHeaderRow}>
                            <div>
                              <h4 className={styles.subjectName}>{subject.name}</h4>
                              {subject.subjectCode && (
                                <span className={styles.subjectCodePill}>{subject.subjectCode}</span>
                              )}
                            </div>

                            <div className={styles.historyStatusBadge}>
                              <CheckCircle2 size={13} />
                              <span>{formattedLastExam ? `Exam Done (${formattedLastExam})` : 'Course Completed'}</span>
                            </div>
                          </div>

                          <div className={styles.historyActionRow}>
                            <Link
                              href={`/chat?subject=${encodeURIComponent(subject.name)}`}
                              className={styles.footerBtnAi}
                            >
                              <Bot size={13} />
                              <span>Ask AI Review</span>
                            </Link>

                            <button
                              type="button"
                              onClick={() => setDeleteTarget(subject)}
                              className={styles.footerIconBtnDelete}
                              title="Delete subject record"
                              aria-label={`Delete ${subject.name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Past Exam Records Section */}
            {historyExams && historyExams.length > 0 && (
              <div className={styles.historySection}>
                <div className={styles.sectionHeaderRow}>
                  <h3 className={styles.sectionHeaderTitle}>
                    Past Exam Milestones <span className={styles.countBadge}>{historyExams.length}</span>
                  </h3>
                  <span className={styles.sectionHeaderSubtitle}>
                    Archived examination milestones from previous study periods
                  </span>
                </div>

                <div className={styles.historyMilestonesList}>
                  {historyExams.map((exam, index) => {
                    const subName = typeof exam.subject === 'string' ? exam.subject : exam.subject?.name || 'Subject';
                    const isCompleted = exam.isCompleted === true;
                    const formattedDate = new Date(exam.examDate).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    });

                    return (
                      <div 
                        key={exam.id} 
                        className={styles.milestoneCard} 
                        style={{ animationDelay: `${index * 30}ms` }}
                      >
                        <div className={styles.milestoneLeft}>
                          <span className={styles.milestoneSubjectTag}>{subName}</span>
                          <div>
                            <p className={styles.milestoneExamName}>{exam.examName || `${subName} Exam`}</p>
                            <div className={styles.milestoneMeta}>
                              <span><Calendar size={12} className="inline mr-1" /> {formattedDate}</span>
                              {exam.examType && <span>• {exam.examType}</span>}
                              {exam.difficulty && <span>• Difficulty: {exam.difficulty}</span>}
                            </div>
                          </div>
                        </div>

                        <div>
                          {isCompleted ? (
                            <span className={styles.statusDoneBadge}>
                              <CheckCircle2 size={12} /> Completed
                            </span>
                          ) : (
                            <span className={styles.statusPastBadge}>
                              <AlertCircle size={12} /> Past Milestone
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        )
      )}

      {/* ── Add / Edit Subject Modal ── */}
      <SubjectModal
        isOpen={subjectModalOpen}
        onClose={() => {
          setSubjectModalOpen(false);
          setEditingSubject(null);
        }}
        editSubject={editingSubject}
      />

      {/* ── Add Exam Modal ── */}
      <ExamModal
        isOpen={examModalOpen}
        onClose={() => {
          setExamModalOpen(false);
          setExamModalSubjectId(undefined);
        }}
        initialSubjectId={examModalSubjectId}
      />

      {/* ── Secure Delete Confirmation Dialog ── */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteSubject(deleteTarget.id)}
        title="Delete Subject"
        message={`Delete "${deleteTarget?.name}"? All associated deadlines, study targets, and logs will be removed.`}
        variant="danger"
        confirmLabel="Delete"
      />
    </div>
  );
}

