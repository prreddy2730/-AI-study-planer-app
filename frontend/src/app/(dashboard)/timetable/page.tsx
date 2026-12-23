'use client';

import React, { useOptimistic, useState, useTransition, useMemo, useRef, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { timetableApi } from '@/api/timetable.api';
import { PageHeader } from '@/components/layout/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { AppButton } from '@/components/ui/AppButton';
import { TimetableGridSkeleton } from '@/components/skeleton/TimetableGridSkeleton';
import { useToast } from '@/components/ui/ToastProvider';
import {
  CalendarDays,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Lock,
  Trash2,
  Eye,
  X,
  BookOpen,
  FolderArchive,
  MoreVertical,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AdaptationResult, AdaptationTrigger, Timetable, TimetableSlot } from '@/types/api.types';
import { QK } from '@/constants/queryKeys';
import { useAdaptTimetable, useArchiveTimetable, useTimetableHistory } from '@/hooks/useTimetable';
import { useSoundPreference } from '@/hooks/useSoundPreference';
import { ConfirmDialog } from '@/components/modals/ConfirmDialog';
import {
  parseSlotDate,
  dayLabel,
  dayKey,
  slotDayKey,
  mondayBasedIndex,
  formatFutureAvailability,
  evaluateSessionState,
  getSessionState,
  computeDayStudyCapacity,
  formatHoursAndMinutes,
  parseTimeToMinutes,
} from '@/utils/dateHelpers';
import { SlotDetailModal } from '@/components/timetable/SlotDetailModal';
import { StudyFocusStudioModal } from '@/components/timetable/StudyFocusStudioModal';
import styles from './timetable.module.css';
import { useAuthStore } from '@/stores/authStore';
import { authApi } from '@/api/auth.api';
import { calcStudyPeriod } from '@/utils/studyPeriodUtils';
import { fireCelebrationConfetti } from '@/lib/confetti';

function cleanTopic(topic?: string): string {
  if (!topic) return '';
  return topic.replace(/^[•\-\*\–\—\d+\.\)]+\s*/, '').trim();
}

function formatTime(value: string): string {
  try {
    const formatted = new Date(`1970-01-01T${value}`).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return formatted.toUpperCase();
  } catch {
    return value;
  }
}

function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

function formatDay(value?: string): string | null {
  if (!value) return null;
  const parsed = parseSlotDate(value);
  return parsed ? parsed.toLocaleDateString([], { day: 'numeric', month: 'short' }) : null;
}

function DayProgressBar({ slots }: { slots: TimetableSlot[] }) {
  const completed = slots.filter(s => s.isCompleted || s.status === 'completed').length;
  const total = slots.length;
  const pct = total ? Math.round((completed / total) * 100) : 0;

  return (
    <div className={styles.progressBlock} data-testid="today-progress-block">
      <div className={styles.progressHeader}>
        <p className={styles.progressLabel}>Today&apos;s Progress</p>
        <p className={styles.progressValue} data-testid="today-progress-value">
          {completed}/{total} sessions completed
        </p>
      </div>
      <div
        className={styles.progressTrack}
        role="progressbar"
        aria-label="Sessions completed today"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.progressFill} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SlotCardItem({
  slot,
  now = new Date(),
  onToggle,
  onOpenDetail,
  onOpenFocusStudio,
}: {
  slot: TimetableSlot;
  now?: Date;
  onToggle: (id: string, status: TimetableSlot['status']) => void;
  onOpenDetail: (slot: TimetableSlot) => void;
  onOpenFocusStudio?: (slot: TimetableSlot) => void;
}) {
  const {
    isLocked,
    isMissed,
    isActive,
    isCompleted,
    isCatchUpActive,
    isUpcoming,
  } = evaluateSessionState(slot, now);

  const nextStatus = (current: TimetableSlot['status']): TimetableSlot['status'] => {
    if (current === 'pending') return 'completed';
    if (current === 'completed') return 'pending';
    return current;
  };

  let statusClass = styles.slotPending;
  if (isCompleted) statusClass = styles.slotCompleted;
  else if (slot.status === 'skipped') statusClass = styles.slotSkipped;
  else if (isLocked) statusClass = styles.slotFuture;
  else if (isActive) statusClass = styles.slotActive;
  else if (isCatchUpActive) statusClass = styles.slotCatchUp;
  else if (isMissed) statusClass = styles.slotMissed;

  const rawSubject = slot.subject?.name || (slot.subject as { name?: string; subjectName?: string })?.subjectName || 'Study';
  const subject = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
  const duration = slot.durationMinutes || 60;
  const next = nextStatus(slot.status);
  const cleanedTopic = cleanTopic(slot.topic);

  const phase = slot.phase || (
    slot.topic?.startsWith('Final revision:')
      ? 'FINAL_PREP'
      : slot.topic?.startsWith('Revision:')
      ? 'REVISE'
      : slot.topic?.startsWith('Practice:')
      ? 'PRACTICE'
      : slot.topic?.startsWith('Weak-area drill:')
      ? 'DRILL'
      : 'LEARN'
  );

  const phaseClass =
    phase === 'FINAL_PREP'
      ? styles.phaseFinalPrep
      : phase === 'REVISE'
      ? styles.phaseRevise
      : phase === 'PRACTICE'
      ? styles.phasePractice
      : phase === 'DRILL'
      ? styles.phaseDrill
      : styles.phaseLearn;

  const phaseLabel =
    phase === 'FINAL_PREP'
      ? 'FINAL PREP'
      : phase === 'REVISE'
      ? 'REVISE'
      : phase === 'PRACTICE'
      ? 'PRACTICE'
      : phase === 'DRILL'
      ? 'DRILL'
      : 'LEARN';

  return (
    <div
      className={`${styles.slotCard} ${statusClass}`}
      onClick={() => onOpenDetail(slot)}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail(slot);
        }
      }}
      data-testid={`slot-card-${slot.id}`}
      aria-label={`${subject}, ${cleanedTopic || 'Session'} at ${formatTimeRange(slot.startTime, slot.endTime)}. ${isLocked ? 'Locked' : isMissed ? 'Missed' : isCompleted ? 'Completed' : isActive ? 'Active' : 'Upcoming'}. Press Enter for details.`}
    >
      {/* 1. Future Locked Badge */}
      {isLocked && !isCompleted && (
        <span className={styles.futureBadge} data-testid={`future-badge-${slot.id}`}>
          <Lock size={10} style={{ marginRight: '0.2rem' }} aria-hidden="true" /> Locked · {formatFutureAvailability(slot.date, now)}
        </span>
      )}

      {/* 2. Completed Badge */}
      {isCompleted && (
        <span className={styles.completedBadge} data-testid={`completed-badge-${slot.id}`}>
          ✅ COMPLETED
        </span>
      )}

      {/* 3. Catch-up indicator on actionable active/upcoming session on today */}
      {isCatchUpActive && !isCompleted && !isLocked && !isMissed && (
        isActive ? (
          <span className={styles.catchUpActiveBadge} data-testid="catchup-badge">
            ⚡ ACTIVE CATCH-UP
          </span>
        ) : (
          <span className={styles.catchUpBadge} data-testid="catchup-badge">
            📌 CATCH-UP TODAY
          </span>
        )
      )}

      {/* 4. Missed badge (historical uncompleted session or missed execution deadline) */}
      {isMissed && !isCompleted && !isLocked && (
        <span className={styles.missedBadge} data-testid="missed-badge">
          🔴 MISSED
        </span>
      )}

      {/* 5. Active in-progress session badge (standard session) */}
      {isActive && !isCompleted && !isCatchUpActive && (
        <span className={styles.activeBadge} data-testid={`active-badge-${slot.id}`}>
          ⚡ ACTIVE NOW
        </span>
      )}

      {/* 6. Upcoming session on today */}
      {isUpcoming && !isCompleted && !isLocked && !isCatchUpActive && !isMissed && !isActive && (
        <span className={styles.upcomingBadge} data-testid={`upcoming-badge-${slot.id}`}>
          ⏳ UPCOMING
        </span>
      )}

      <div className={styles.slotHeader}>
        <p className={styles.slotSubject} title={subject}>
          {subject}
        </p>
        <button
          type="button"
          disabled={isLocked}
          onClick={e => {
            e.stopPropagation();
            if (isLocked) return;
            onToggle(slot.id, next);
          }}
          className={`${styles.quickToggleBtn} ${isCompleted ? styles.quickToggleDone : ''} ${isLocked ? styles.quickToggleLocked : ''}`}
          title={isLocked ? `Locked · ${formatFutureAvailability(slot.date, now)}` : `Click to mark as ${next}`}
          aria-label={isLocked ? `Locked: future session` : `Mark session as ${next}`}
          data-testid={`quick-toggle-${slot.id}`}
        >
          {isLocked ? <Lock size={13} /> : isCompleted ? <CheckCircle2 size={14} /> : <Clock size={14} />}
        </button>
      </div>

      {/* Phase Badge */}
      <span className={`${styles.phaseBadge} ${phaseClass}`} data-testid={`phase-badge-${slot.id}`}>
        {phaseLabel}
      </span>

      {cleanedTopic ? (
        <p className={styles.slotTopic} title={cleanedTopic} data-testid={`slot-topic-${slot.id}`}>
          📖 {cleanedTopic}
        </p>
      ) : null}

      {/* Source Material & Page Traceability Box */}
      {(slot.materialTitle || slot.sourcePage || slot.chapter) && (
        <div className={styles.slotSourceBox} data-testid={`slot-source-${slot.id}`}>
          {slot.materialTitle && (
            <span className={styles.slotSourceMaterial} title={slot.materialTitle}>
              📄 {slot.materialTitle}
            </span>
          )}
          {(slot.sourcePage || slot.chapter) && (
            <span className={styles.slotSourcePage} title={`${slot.sourcePage || ''} ${slot.chapter ? '· ' + slot.chapter : ''}`}>
              {slot.sourcePage ? slot.sourcePage : ''}
              {slot.sourcePage && slot.chapter && slot.sourcePage !== slot.chapter ? ' · ' : ''}
              {slot.chapter && slot.sourcePage !== slot.chapter ? slot.chapter : ''}
            </span>
          )}
        </div>
      )}

      <div className={styles.slotFooter}>
        <span className={styles.slotTimeRange} data-testid={`slot-time-${slot.id}`}>
          {formatTimeRange(slot.startTime, slot.endTime)}
        </span>
        <span className={styles.slotDurationPill}>{duration}m</span>
      </div>

      {!isLocked && !isCompleted && onOpenFocusStudio && (
        <button
          type="button"
          className={styles.focusStudioQuickBtn}
          onClick={e => {
            e.stopPropagation();
            onOpenFocusStudio(slot);
          }}
          title="Start Focus Session in Focus Studio"
          aria-label="Start Focus Session in Focus Studio"
          data-testid={`focus-studio-btn-${slot.id}`}
        >
          ⏱️ Focus Studio
        </button>
      )}
    </div>
  );
}

function AdaptationSummary({ result }: { result: AdaptationResult }) {
  const changes = result.changes ?? [];
  const horizon =
    result.horizonStart && result.horizonEnd
      ? `${formatDay(result.horizonStart)} – ${formatDay(result.horizonEnd)}`
      : null;

  const stats: string[] = [];
  if (result.missedSessionsRescheduled) stats.push(`${result.missedSessionsRescheduled} missed rescheduled`);
  if (result.slotsCreated) stats.push(`${result.slotsCreated} sessions planned`);
  if (result.slotsPreserved) stats.push(`${result.slotsPreserved} kept as they were`);

  return (
    <div className={`${styles.planPanel} ${result.adapted ? '' : styles.planPanelQuiet}`} role="status">
      <p className={styles.planHeading}>
        {result.adapted ? 'Why the plan changed' : 'No changes needed'}
      </p>
      {result.summary && <p className={styles.planSummary}>{result.summary}</p>}
      {changes.length > 0 && (
        <ul className={styles.planChanges}>
          {changes.map((change, i) => (
            <li key={i}>{change}</li>
          ))}
        </ul>
      )}
      {(horizon || stats.length > 0) && (
        <p className={styles.planMeta}>
          {[horizon && `Covering ${horizon}`, ...stats].filter(Boolean).join(' · ')}
        </p>
      )}
    </div>
  );
}

export default function TimetablePage() {
  return (
    <React.Suspense fallback={<TimetableGridSkeleton />}>
      <TimetableContent />
    </React.Suspense>
  );
}

function TimetableContent() {
  const deepLink = useSearchParams().get('slot');
  const router = useRouter();
  const qc = useQueryClient();
  const [, startTransition] = useTransition();
  const { toast } = useToast();
  const { play } = useSoundPreference();
  const adapt = useAdaptTimetable();
  const archiveMutation = useArchiveTimetable();
  const { data: archivedTimetables = [], isLoading: historyLoading, isError: historyFailed, refetch: reloadHistory } = useTimetableHistory();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);
  const [viewingArchivedPlan, setViewingArchivedPlan] = useState<Timetable | null>(null);
  const [plan, setPlan] = useState<AdaptationResult | null>(null);
  const [manualSlot, setSelectedSlot] = useState<TimetableSlot | null>(null);
  const [focusSlot, setFocusSlot] = useState<TimetableSlot | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFocusStudioOpen, setIsFocusStudioOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'current' | 'history'>('current');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [userSelectedWeekIndex, setUserSelectedWeekIndex] = useState<number | null>(null);
  const [moving, setMoving] = React.useState<{slot: TimetableSlot; date: string} | null>(null);
  const [savingMove, setSavingMove] = React.useState(false);
  const [moveError, setMoveError] = React.useState('');
  const [agenda, setAgenda] = useState(true);
  const [viewAllWeeks, setViewAllWeeks] = useState<boolean>(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  // Close dropdown on click outside or Escape key press
  useEffect(() => {
    if (!isMenuOpen) return;

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);
  
  const storeUser = useAuthStore((s) => s.user);
  const { data: fetchedProfile } = useQuery({
    queryKey: ['studentProfile'],
    queryFn: () => authApi.getMe(),
    staleTime: 1000 * 30,
  });
  const user = fetchedProfile || storeUser;

  const { data: timetable, isLoading, error, refetch } = useQuery({
    queryKey: QK.timetable,
    queryFn: timetableApi.getActive,
    refetchInterval: 60000,
  });

  const hasActiveTimetable = Boolean(
    timetable && timetable.isActive !== false && timetable.slots && timetable.slots.length > 0
  );

  const handleGenerateClick = () => {
    if (hasActiveTimetable) {
      setShowRegenerateConfirm(true);
    } else {
      router.push('/timetable/generate');
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      await archiveMutation.mutateAsync();
      toast.success('Active timetable removed and moved to History.');
      setShowDeleteConfirm(false);
    } catch (_err: unknown) {
      toast.error('Failed to remove active timetable.');
    }
  };

  const [optimisticSlots, updateOptimistic] = useOptimistic(
    timetable?.slots ?? [],
    (current: TimetableSlot[], { id, status }: { id: string; status: TimetableSlot['status'] }) =>
      current.map(s => (s.id === id ? { ...s, status } : s))
  );

  const [today,setToday] = useState(() => new Date());
  const [daily,setDaily] = useState(false);
  const [chosenDay,chooseDay] = useState('');
  useEffect(()=>{
    const tick=()=>{ if(!document.hidden) setToday(new Date()); };
    const timer=setInterval(tick,30000);
    document.addEventListener('visibilitychange',tick);
    return ()=>{ clearInterval(timer);document.removeEventListener('visibilitychange',tick); };
  },[]);
  // Only open a linked session if it belongs to this student's current timetable.
  const linkedSlot = deepLink ? optimisticSlots.find(s => s.id === deepLink) : null;
  const selectedSlot = manualSlot ?? linkedSlot ?? null;
  const closeDetail = () => {
    setIsModalOpen(false);
    setSelectedSlot(null);
    if (deepLink) window.history.replaceState(null, '', '/timetable');
  };
  const todayIso = useMemo(() => dayKey(today), [today]);

  function openMove(slot: TimetableSlot, date: string) {
    setMoveError('');
    setMoving({slot, date:date < todayIso ? todayIso : date});
  }
  async function moveSession(event: React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(!moving || savingMove)return;
    const {slot}=moving;
    const form=new FormData(event.currentTarget);
    const date=String(form.get('date')), startTime=String(form.get('time'));
    const start=parseTimeToMinutes(startTime) ?? 0;
    const end=start+(parseTimeToMinutes(slot.endTime)??0)-(parseTimeToMinutes(slot.startTime)??0);
    if(end<=start || end>=1440){setMoveError('Choose a time that finishes before midnight.');return;}
    if(optimisticSlots.some(s=>s.id!==slot.id && slotDayKey(s.date)===date &&
        (parseTimeToMinutes(s.startTime)??1440)<end && (parseTimeToMinutes(s.endTime)??0)>start)){
      setMoveError('That time overlaps another session. Choose another start time.');return;
    }
    setSavingMove(true);
    try{
      await timetableApi.move(slot.id,date,startTime);
      await Promise.all([QK.timetable,QK.timetableInsights,QK.priority,QK.readiness].map(queryKey=>qc.invalidateQueries({queryKey})));
      setMoving(null);toast.success('Session moved to '+date+' at '+startTime);
    }catch(e){setMoveError(e instanceof Error ? e.message : 'Could not move this session. Try again.')}
    finally{setSavingMove(false)}
  }

  const slotDay = (slot: TimetableSlot): string | null => slotDayKey(slot.date);

  // Derive distinct calendar days in the active timetable
  const calendarDays = useMemo(() => {
    if (!optimisticSlots.length) return [];
    const dateSet = new Set<string>();
    optimisticSlots.forEach(s => {
      const d = slotDay(s);
      if (d) dateSet.add(d);
    });

    const sorted = Array.from(dateSet).sort();
    if (sorted.length === 0 && timetable?.weekStartDate) {
      // Fallback: 7 days starting from weekStartDate
      const start = parseSlotDate(timetable.weekStartDate) || today;
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return dayKey(d);
      });
    }

    // Ensure contiguous range from first date to last date
    if (sorted.length > 0) {
      const first = parseSlotDate(sorted[0]) || today;
      const last = parseSlotDate(sorted[sorted.length - 1]) || today;
      const totalDays = Math.max(1, Math.round((last.getTime() - first.getTime()) / (1000 * 60 * 60 * 24)) + 1);
      
      const contiguous: string[] = [];
      for (let i = 0; i < totalDays; i++) {
        const curr = new Date(first);
        curr.setDate(first.getDate() + i);
        contiguous.push(dayKey(curr));
      }
      return contiguous;
    }
    return sorted;
  }, [optimisticSlots, timetable, today]);

  // Group days into 7-day calendar weeks
  const weeks = useMemo(() => {
    if (!calendarDays.length) return [];
    const chunks: string[][] = [];
    for (let i = 0; i < calendarDays.length; i += 7) {
      chunks.push(calendarDays.slice(i, i + 7));
    }
    return chunks;
  }, [calendarDays]);

  // Determine current active week index (the week containing today)
  const activeWeekIndex = useMemo(() => {
    if (!weeks.length) return 0;
    const idx = weeks.findIndex(w => w.includes(todayIso));
    return idx >= 0 ? idx : 0;
  }, [weeks, todayIso]);

  // Derive active week index without cascading setState in useEffect
  const selectedWeekIndex = useMemo(() => {
    if (userSelectedWeekIndex !== null && userSelectedWeekIndex >= 0 && userSelectedWeekIndex < weeks.length) {
      return userSelectedWeekIndex;
    }
    return activeWeekIndex;
  }, [userSelectedWeekIndex, activeWeekIndex, weeks.length]);


  // Horizon range info
  const horizonInfo = useMemo(() => {
    if (!calendarDays.length) return null;
    const firstDate = parseSlotDate(calendarDays[0]);
    const lastDate = parseSlotDate(calendarDays[calendarDays.length - 1]);
    if (!firstDate || !lastDate) return null;

    const startMonth = firstDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const endMonth = lastDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const monthsLabel = startMonth === endMonth ? startMonth : `${startMonth} – ${endMonth}`;

    const startDateStr = firstDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endDateStr = lastDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    const rangeLabel = `${startDateStr} – ${endDateStr}`;

    return {
      months: monthsLabel.toUpperCase(),
      range: rangeLabel,
      totalDays: calendarDays.length,
      totalSessions: optimisticSlots.length,
    };
  }, [calendarDays, optimisticSlots]);

  const todaySlots = optimisticSlots.filter(s => {
    const iso = slotDay(s);
    return iso ? iso === todayIso : s.dayOfWeek === mondayBasedIndex(today);
  });

  /** Missed sessions: past slots not marked completed, or today's session where local time has passed endTime */
  const missedSlots = optimisticSlots.filter(s => getSessionState(s, today) === 'PAST_MISSED');

  // Past slots history (strictly date < todayIso)
  const pastSlots = useMemo(() => {
    return optimisticSlots.filter(s => {
      const d = slotDay(s);
      if (!d) return false;
      return d < todayIso;
    }).sort((a, b) => {
      const da = a.date || '';
      const db = b.date || '';
      return da.localeCompare(db);
    });
  }, [optimisticSlots, todayIso]);

  const pastCompletedSlots = useMemo(() => {
    return pastSlots.filter(s => s.isCompleted || s.status === 'completed');
  }, [pastSlots]);

  const pastMissedSlots = useMemo(() => {
    return pastSlots.filter(s => !s.isCompleted && s.status !== 'completed');
  }, [pastSlots]);

  const handleToggle = (id: string, status: TimetableSlot['status']) => {
    const targetSlot = optimisticSlots.find(s => s.id === id);
    if (targetSlot && getSessionState(targetSlot, today) === 'FUTURE_LOCKED' && status === 'completed') {
      toast.info('Future study sessions cannot be completed early.');
      return;
    }

    // Evidence requirement: if marking completed without approved evidence, open modal to submit proof
    if (status === 'completed' && targetSlot && (!targetSlot.hasEvidence || targetSlot.evidenceStatus !== 'APPROVED')) {
      setSelectedSlot(targetSlot);
      setIsModalOpen(true);
      return;
    }

    const finishesToday =
      status === 'completed' &&
      todaySlots.length > 0 &&
      todaySlots.every(s => s.id === id || s.status === 'completed');

    startTransition(async () => {
      updateOptimistic({ id, status });
      if (selectedSlot && selectedSlot.id === id) {
        setSelectedSlot(prev => (prev ? { ...prev, status, isCompleted: status === 'completed' } : null));
      }
      if (finishesToday) {
        fireCelebrationConfetti();
      }
      try {
        await timetableApi.updateSlotStatus(id);
        if (status === 'completed') play(finishesToday ? 'achievement' : 'sessionComplete');
        qc.invalidateQueries({ queryKey: QK.timetable });
        qc.invalidateQueries({ queryKey: QK.timetableInsights });
        qc.invalidateQueries({ queryKey: QK.priority });
        qc.invalidateQueries({ queryKey: QK.readiness });
      } catch (err) {
        console.error('[Timetable] Error updating slot status:', err);
        toast.error('Could not update session status. Please try again.');
        qc.invalidateQueries({ queryKey: QK.timetable });
      }
    });
  };

  const handleSlotApproved = (id: string, updatedSlot?: TimetableSlot) => {
    const finishesToday =
      todaySlots.length > 0 &&
      todaySlots.every(s => s.id === id || s.status === 'completed' || s.isCompleted);

    startTransition(async () => {
      updateOptimistic({ id, status: 'completed' });
      if (selectedSlot && selectedSlot.id === id) {
        setSelectedSlot(prev =>
          prev
            ? {
                ...prev,
                status: 'completed',
                isCompleted: true,
                hasEvidence: true,
                evidenceStatus: 'APPROVED',
                evidenceScore: updatedSlot?.evidenceScore ?? prev.evidenceScore,
                evidenceId: updatedSlot?.evidenceId ?? prev.evidenceId,
              }
            : null
        );
      }

      if (finishesToday) {
        fireCelebrationConfetti();
        play('achievement');
      } else {
        play('sessionComplete');
      }

      toast.success('Study session verified and completed!');

      qc.invalidateQueries({ queryKey: QK.timetable });
      qc.invalidateQueries({ queryKey: QK.timetableInsights });
      qc.invalidateQueries({ queryKey: QK.priority });
      qc.invalidateQueries({ queryKey: QK.readiness });
    });
  };

  const handleOpenDetail = (slot: TimetableSlot) => {
    const { isMissed, isCatchUpActive } = evaluateSessionState(slot, today);
    setSelectedSlot({
      ...slot,
      status: slot.status === 'completed' ? 'completed' : isMissed ? 'missed' : slot.status,
      isCatchUp: isCatchUpActive,
    });
    setIsModalOpen(true);
  };

  const handleOpenFocusStudio = (slot: TimetableSlot) => {
    setFocusSlot(slot);
    setIsFocusStudioOpen(true);
  };

  const handleExportIcs = async () => {
    try {
      setIsMenuOpen(false);
      await timetableApi.exportIcs();
      toast.success('Timetable exported to calendar (.ics) successfully!');
    } catch (err) {
      console.error('[Timetable] Error exporting .ics calendar:', err);
      toast.error('Could not export calendar at this moment.');
    }
  };

  const handleReplan = () => {
    const trigger: AdaptationTrigger = missedSlots.length > 0 ? 'MISSED_SESSIONS' : 'MANUAL';
    adapt.mutate(trigger, {
      onSuccess: result => {
        setPlan(result);
        if (result.adapted) toast.success(result.summary ?? 'Your study plan has been updated.');
        else toast.info(result.summary ?? 'Your plan already matches your latest data.');
      },
      onError: err => {
        console.error('[Timetable] Adaptation failed:', err);
        toast.error('Could not re-plan right now. Please try again.');
      },
    });
  };

  if (isLoading) return <div className="p-6"><TimetableGridSkeleton /></div>;
  if (error) {
    return (
      <div className="p-6">
        <ErrorState
          title="Could Not Load Timetable"
          message="We were unable to load your active study timetable."
          suggestion="Please check your connection and retry."
          onRetry={refetch}
        />
      </div>
    );
  }

  const currentWeekDays = weeks[selectedWeekIndex] || calendarDays.slice(0, 7);

  return (
    <div className={styles.container}>
      <PageHeader
        title="My Timetable"
        subtitle="Plan your week, open study sessions and review missed work."
        breadcrumb={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Timetable' }]}
        action={
          <div className={styles.headerActions}>
            <div className={styles.menuContainer} ref={menuRef}>
              <button
                ref={menuButtonRef}
                type="button"
                className={styles.menuTrigger}
                onClick={() => setIsMenuOpen(prev => !prev)}
                aria-label="Timetable actions"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                data-testid="timetable-overflow-menu-btn"
              >
                <MoreVertical size={18} aria-hidden="true" />
              </button>

              {isMenuOpen && (
                <div className={styles.menuDropdown} role="menu" aria-label="Timetable actions menu">
                  <button
                    type="button"
                    role="menuitem"
                    className={`${styles.menuItem} ${viewMode === 'current' ? styles.menuItemActive : ''}`}
                    onClick={() => {
                      setViewMode('current');
                      setIsMenuOpen(false);
                    }}
                    data-testid="menu-item-current"
                  >
                    <CalendarDays size={16} aria-hidden="true" />
                    <span>Current Timetable</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className={styles.menuItem}
                    onClick={() => {
                      setIsMenuOpen(false);
                      handleGenerateClick();
                    }}
                    data-testid="menu-item-generate"
                  >
                    <Sparkles size={16} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                    <span>Generate New Timetable</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className={`${styles.menuItem} ${viewMode === 'history' ? styles.menuItemActive : ''}`}
                    onClick={() => {
                      setViewMode('history');
                      setIsMenuOpen(false);
                    }}
                    data-testid="menu-item-history"
                  >
                    <Clock size={16} aria-hidden="true" />
                    <span>History & Archive</span>
                    {pastMissedSlots.length > 0 ? (
                      <span className={styles.menuBadge} style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444' }}>
                        {pastMissedSlots.length}
                      </span>
                    ) : archivedTimetables.length > 0 ? (
                      <span className={styles.menuBadge}>
                        {archivedTimetables.length}
                      </span>
                    ) : null}
                  </button>

                  {hasActiveTimetable && (
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.menuItem}
                      onClick={handleExportIcs}
                      data-testid="menu-item-export-ics"
                    >
                      <Calendar size={16} aria-hidden="true" />
                      <span>Export to Calendar (.ics)</span>
                    </button>
                  )}

                  {hasActiveTimetable && (
                    <>
                      <div className={styles.menuDivider} role="separator" />
                      <button
                        type="button"
                        role="menuitem"
                        className={`${styles.menuItem} ${styles.menuItemDestructive}`}
                        onClick={() => {
                          setIsMenuOpen(false);
                          setShowDeleteConfirm(true);
                        }}
                        data-testid="menu-item-delete"
                      >
                        <Trash2 size={16} aria-hidden="true" />
                        <span>Delete Current Timetable</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* ════════════ VIEW 1: CURRENT TIMETABLE ════════════ */}
      {viewMode === 'current' && (
        !hasActiveTimetable ? (
          <section className={styles.setup} aria-label="Timetable setup">
            <div>
              <CalendarDays size={32} aria-hidden="true" />
              <h2>Plan your first week</h2>
              <p>Choose your subjects, daily hours and study style. Review your choices before generating a schedule.</p>
              <AppButton onClick={handleGenerateClick} leftIcon={<Sparkles size={16} />}>
                Generate New Timetable
              </AppButton>
            </div>
            <div>
              <h3>Before you start</h3>
              <Link href="/subjects"><BookOpen size={20} />Add or review subjects<ChevronRight size={16} /></Link>
              <Link href="/exams"><Calendar size={20} />Check exam dates<ChevronRight size={16} /></Link>
              <Link href="/settings#section-study-preferences"><Clock size={20} />Set your study hours<ChevronRight size={16} /></Link>
            </div>
          </section>
        ) : (
          <>
            <div className={styles.planOverview}>
            {horizonInfo && (
              <div className={styles.horizonHeader} data-testid="calendar-horizon-header">
                <div className={styles.horizonInfo}>
                  <h2 className={styles.horizonMonths} data-testid="horizon-months-label">
                    <CalendarDays size={20} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                    {horizonInfo.months}
                  </h2>
                  <p className={styles.horizonDates} data-testid="horizon-dates-label">
                    {horizonInfo.range}
                  </p>
                </div>
                <div className={styles.horizonStats}>
                  <span className={styles.statPill}>
                    {horizonInfo.totalDays} Days Preparation Plan
                  </span>
                  <span className={styles.statPill}>
                    {horizonInfo.totalSessions} Total Sessions
                  </span>
                </div>
              </div>
            )}

            {/* Daily study window & capacity banner based on user's saved preferences */}
            {timetable && user && (() => {
              const windowEnum = user.preferredStudyTime ?? 'EVENING';
              const hours = user.availableHoursPerDay ?? 2;
              const period = calcStudyPeriod(windowEnum, hours);
              const startLabel = period.start;
              const capacity = computeDayStudyCapacity(hours, todaySlots);

              return (
                <div className={styles.capacityBanner} data-testid="study-window-banner">
                  <div className={styles.capacityBannerTop}>
                    <div className={styles.capacityStudyWindow}>
                      <Clock size={15} style={{ flexShrink: 0, color: 'var(--color-primary)' }} aria-hidden="true" />
                      <span>
                        {`Your daily study window: `}
                        <strong style={{ color: 'var(--color-foreground)' }} data-testid="timetable-study-window-value">
                          <span data-testid="study-window-range">{period.label}</span>
                        </strong>
                        <span data-testid="study-window-meta">{` · (${startLabel} start, ${hours}h/day)`}</span>
                      </span>
                    </div>
                    <a
                      href="/settings#section-study-preferences"
                      style={{ color: 'var(--color-primary)', fontSize: '0.8125rem', textDecoration: 'underline' }}
                    >
                      Change in Settings
                    </a>
                  </div>

                  <div className={styles.capacityStatsGrid}>
                    <div className={styles.capacityStatItem} data-testid="capacity-total-pill">
                      <span>Daily capacity:</span>
                      <strong>{capacity.capacityFormatted}</strong>
                    </div>
                    <div className={`${styles.capacityStatItem} ${styles.capacityStatItemHighlight}`} data-testid="capacity-scheduled-pill">
                      <span>Scheduled today:</span>
                      <strong>{capacity.scheduledFormatted}</strong>
                    </div>
                    <div
                      className={`${styles.capacityStatItem} ${capacity.isOverAllocated ? styles.capacityStatItemAlert : ''}`}
                      data-testid="capacity-remaining-pill"
                    >
                      <span>{capacity.isOverAllocated ? 'Over-allocated:' : 'Remaining:'}</span>
                      <strong>
                        {capacity.isOverAllocated
                          ? `+${formatHoursAndMinutes(capacity.scheduledMinutes - capacity.capacityMinutes)}`
                          : capacity.remainingFormatted}
                      </strong>
                    </div>
                    <div className={styles.capacityStatItem} style={{ marginLeft: 'auto', fontSize: '0.6875rem', opacity: 0.8 }}>
                      <span>Utilization: {capacity.utilizationPercent}%</span>
                    </div>
                  </div>

                  <div
                    className={styles.capacityTrack}
                    role="progressbar"
                    aria-label="Daily study capacity utilized"
                    aria-valuenow={Math.min(100, capacity.utilizationPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    data-testid="study-capacity-bar"
                  >
                    <div
                      className={`${styles.capacityFill} ${capacity.isOverAllocated ? styles.capacityFillOver : ''}`}
                      style={{ width: `${Math.min(100, capacity.utilizationPercent)}%` }}
                    />
                  </div>
                </div>
              );
            })()}

            </div>

            {/* Today's Progress Bar */}
            {todaySlots.length > 0 && <DayProgressBar slots={todaySlots} />}

            {/* Missed Sessions Urgent Alert Banner (if missed slots exist) */}
            {missedSlots.length > 0 && (
              <div className={styles.missedAlertBanner} data-testid="missed-sessions-alert-banner">
                <div className={styles.missedAlertContent}>
                  <AlertTriangle size={20} className={styles.missedAlertIcon} aria-hidden="true" />
                  <div>
                    <strong style={{ color: '#ef4444' }}>🔴 MISSED SESSIONS REQUIRE ATTENTION:</strong>{' '}
                    You have {missedSlots.length} session{missedSlots.length === 1 ? '' : 's'} from past days that were not completed.
                    Catch-up has been prioritized for today.
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <AppButton
                    size="sm"
                    variant="outline"
                    onClick={() => setViewMode('history')}
                    data-testid="view-missed-history-btn"
                  >
                    View Archive ({pastMissedSlots.length})
                  </AppButton>
                  <AppButton
                    size="sm"
                    variant="primary"
                    leftIcon={<RefreshCw size={14} />}
                    loading={adapt.isPending}
                    onClick={handleReplan}
                    data-testid="replan-missed-btn"
                  >
                    Re-plan with Adaptive AI
                  </AppButton>
                </div>
              </div>
            )}

            {/* Week Switcher & Multi-Week Controls */}
            {weeks.length > 1 && (
              <div className={styles.weekNavBlock} data-testid="week-navigation-block">
                <div className={styles.weekPager}>
                  <AppButton
                    size="sm"
                    variant="outline"
                    leftIcon={<ChevronLeft size={14} />}
                    disabled={selectedWeekIndex === 0 || viewAllWeeks}
                    onClick={() => {
                      setUserSelectedWeekIndex(Math.max(0, selectedWeekIndex - 1));
                    }}
                    data-testid="prev-week-btn"
                  >
                    Prev
                  </AppButton>

                  <div className={styles.weekTitle} data-testid="current-week-title">
                    {viewAllWeeks
                      ? `All ${weeks.length} Weeks View`
                      : `Week ${selectedWeekIndex + 1} of ${weeks.length} (${formatDay(currentWeekDays[0])} – ${formatDay(currentWeekDays[currentWeekDays.length - 1])})`}
                  </div>

                  <AppButton
                    size="sm"
                    variant="outline"
                    rightIcon={<ChevronRight size={14} />}
                    disabled={selectedWeekIndex === weeks.length - 1 || viewAllWeeks}
                    onClick={() => {
                      setUserSelectedWeekIndex(Math.min(weeks.length - 1, selectedWeekIndex + 1));
                    }}
                    data-testid="next-week-btn"
                  >
                    Next
                  </AppButton>
                </div>

                {/* Quick Jump Tabs */}
                <div className={styles.quickJumpTabs}>
                  <button
                    type="button"
                    className={`${styles.quickTab} ${!viewAllWeeks && selectedWeekIndex === activeWeekIndex ? styles.quickTabActive : ''}`}
                    onClick={() => {
                      setViewAllWeeks(false);
                      setUserSelectedWeekIndex(null);
                    }}
                    data-testid="quick-jump-today"
                  >
                    Today&apos;s Week
                  </button>
                  {weeks.map((_, wIdx) => (
                    <button
                      key={wIdx}
                      type="button"
                      className={`${styles.quickTab} ${!viewAllWeeks && selectedWeekIndex === wIdx ? styles.quickTabActive : ''}`}
                      onClick={() => {
                        setViewAllWeeks(false);
                        setUserSelectedWeekIndex(wIdx);
                      }}
                      data-testid={`quick-jump-week-${wIdx + 1}`}
                    >
                      Week {wIdx + 1}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`${styles.quickTab} ${viewAllWeeks ? styles.quickTabActive : ''}`}
                    onClick={() => {setDaily(false);setViewAllWeeks(prev => !prev)}}
                    data-testid="quick-jump-all-weeks"
                  >
                    {viewAllWeeks ? 'Single Week View' : 'All Weeks View'}
                  </button>
                </div>
              </div>
            )}

            <div className={styles.weekDisplay}>
              <h2>{daily ? 'Daily schedule' : viewAllWeeks ? 'Full schedule' : 'Weekly schedule'}</h2>
              <div role="group" aria-label="Schedule layout">
                <button type="button" aria-pressed={daily} onClick={()=>{setDaily(true);setAgenda(true);setViewAllWeeks(false)}}>Day</button>
                <button type="button" aria-pressed={agenda&&!daily} onClick={() => {setDaily(false);setAgenda(true)}}>Agenda</button>
                <button type="button" aria-pressed={!agenda} onClick={() => {setDaily(false);setAgenda(false)}}>Calendar</button>
              </div>
            </div>
            {daily&&<div className={styles.pickDay} role="group" aria-label="Choose day">
              {currentWeekDays.map(day=><button type="button" key={day} aria-pressed={day===(currentWeekDays.includes(chosenDay)?chosenDay:currentWeekDays.includes(todayIso)?todayIso:currentWeekDays[0])} onClick={()=>chooseDay(day)}>{formatDay(day)}</button>)}
            </div>}
            {(viewAllWeeks ? weeks : [currentWeekDays]).map((days, wIndex) => {
              const weekDaysList = daily ? [days.includes(chosenDay)?chosenDay:days.includes(todayIso)?todayIso:days[0]] : days;
              const firstDayParsed = parseSlotDate(weekDaysList[0]);
              const weekMonth = firstDayParsed ? firstDayParsed.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase() : '';

              return (
                <div key={wIndex} className={styles.gridBlock} style={{ marginBottom: '1.5rem' }}>
                  {viewAllWeeks && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      <h3 style={{ fontSize: '0.9375rem', fontWeight: 800, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                        Week {wIndex + 1} · {weekMonth}
                      </h3>
                      <span style={{ fontSize: '0.8125rem', color: 'var(--color-muted-foreground)' }}>
                        {formatDay(weekDaysList[0])} – {formatDay(weekDaysList[weekDaysList.length - 1])}
                      </span>
                    </div>
                  )}

                  <div className={agenda ? styles.agendaList : undefined}>
                  <div className={styles.gridHeaders}>
                    {weekDaysList.map((dayIsoStr, dIdx) => {
                      const parsedDate = parseSlotDate(dayIsoStr);
                      const isToday = dayIsoStr === todayIso;
                      const weekday = parsedDate ? dayLabel(parsedDate) : `Day ${dIdx + 1}`;
                      const dayNum = parsedDate ? parsedDate.getDate() : dIdx + 1;
                      const monthShort = parsedDate ? parsedDate.toLocaleDateString('en-US', { month: 'short' }).toUpperCase() : '';
                      const showMonthTag = dIdx === 0 || (parsedDate && parsedDate.getDate() === 1);

                      return (
                        <div
                          key={dayIsoStr}
                          className={`${styles.dayHeader} ${isToday ? styles.dayHeaderActive : ''}`}
                          style={agenda ? { gridRow: dIdx + 1, gridColumn: 1 } : undefined}
                          data-testid={`day-header-${dayIsoStr}`}
                        >
                          <span className={styles.dayHeaderWeekday}>{weekday}</span>
                          <span className={styles.dayHeaderDate}>{dayNum}</span>
                          {isToday ? (
                            <span className={styles.todayPillBadge}>TODAY</span>
                          ) : showMonthTag ? (
                            <span className={styles.dayHeaderMonthTag}>{monthShort}</span>
                          ) : (
                            <span className={styles.dayHeaderSpacer} />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className={styles.gridColumns}>
                    {weekDaysList.map((dayIsoStr, dIdx) => {
                      const daySlots = optimisticSlots.filter(s => {
                        const d = slotDay(s);
                        return d ? d === dayIsoStr : false;
                      }).sort((x, y) => (parseTimeToMinutes(x.startTime) ?? 1440) - (parseTimeToMinutes(y.startTime) ?? 1440));

                      return (
                        <div key={dayIsoStr} className={styles.dayColumn}
                          onDragOver={e=>{if(e.dataTransfer.types.includes('application/x-study-slot')){e.preventDefault();e.currentTarget.dataset.over='true'}}}
                          onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))delete e.currentTarget.dataset.over}}
                          onDrop={e=>{
                            e.preventDefault(); delete e.currentTarget.dataset.over;
                            const id=e.dataTransfer.getData('application/x-study-slot');
                            const slot=optimisticSlots.find(s=>s.id===id);
                            if(slot&&!slot.isCompleted)openMove(slot,dayIsoStr);
                          }} style={agenda ? { gridRow: dIdx + 1, gridColumn: 2 } : undefined} data-testid={`day-column-${dayIsoStr}`}>
                          {dayIsoStr===todayIso && <time className={styles.currentTime}>Now · {today.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</time>}
                          {daySlots.length === 0 ? (
                            <div className={styles.emptyDayText}>Rest / Review</div>
                          ) : (
                            daySlots.map(slot => (
                              <div key={slot.id} className={styles.sessionWrap}
                                draggable={!slot.isCompleted} onDragStart={e=>{e.dataTransfer.setData('application/x-study-slot',slot.id);e.dataTransfer.effectAllowed='move'}}>
                              {daySlots.some(other=>other.id!==slot.id && other.startTime<slot.endTime && slot.startTime<other.endTime) &&
                                <span className={styles.clash}>Time conflict · move a session</span>}
                              <SlotCardItem
                                slot={slot}
                                now={today}
                                onToggle={handleToggle}
                                onOpenDetail={handleOpenDetail}
                                onOpenFocusStudio={handleOpenFocusStudio}
                              />
                              {!slot.isCompleted&&<button type="button" className={styles.moveBtn} onClick={()=>openMove(slot,dayIsoStr)}>Move session</button>}
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                </div>
              );
            })}

            {/* Adaptive Plan Section */}
            <section className={styles.adaptBlock} aria-labelledby="timetable-adapt-heading">
              <div className={styles.adaptRow}>
                <span
                  className={`${styles.adaptIcon} ${missedSlots.length > 0 ? styles.adaptIconAlert : ''}`}
                  aria-hidden="true"
                >
                  {missedSlots.length > 0 ? <AlertTriangle size={16} /> : <Sparkles size={16} />}
                </span>
                <div className={styles.adaptText}>
                  <h2 id="timetable-adapt-heading" className={styles.adaptTitle}>
                    {missedSlots.length > 0 ? 'You have catching up to do' : 'Adaptive plan'}
                  </h2>
                  <p className={styles.adaptSubtitle}>
                    {missedSlots.length > 0
                      ? `${missedSlots.length} session${missedSlots.length === 1 ? '' : 's'} passed without being marked done. Re-planning fits ${missedSlots.length === 1 ? 'it' : 'them'} back into your preferred study hours before your exams.`
                      : 'Rebuild the days ahead from your latest marks, uploaded material and exam dates. Sessions you have already finished stay untouched.'}
                  </p>
                </div>
                <AppButton
                  variant={missedSlots.length > 0 ? 'primary' : 'outline'}
                  leftIcon={<RefreshCw size={16} />}
                  loading={adapt.isPending}
                  onClick={handleReplan}
                  data-testid="replan-main-btn"
                >
                  {adapt.isPending ? 'Re-planning…' : 'Re-plan upcoming days'}
                </AppButton>
              </div>

              {plan && <AdaptationSummary result={plan} />}
            </section>
          </>
        )
      )}

      {/* ════════════ VIEW 2: HISTORY & MISSED ARCHIVE ════════════ */}
      {viewMode === 'history' && (
        <div className={styles.historyArchive} data-testid="history-archive-container">
          <div className={styles.historyHeaderBanner}>
            <div className={styles.historyHeaderInfo}>
              <AppButton
                size="sm"
                variant="outline"
                leftIcon={<ArrowLeft size={14} />}
                onClick={() => setViewMode('current')}
                data-testid="back-to-current-btn"
              >
                Back to Current Timetable
              </AppButton>
              <div>
                <h3 className={styles.historyHeaderTitle}>Historical Study Record</h3>
                <p className={styles.historyHeaderSubtitle}>
                  All past study sessions, evidence submissions, and archived plans are durably preserved.
                </p>
              </div>
            </div>
            {hasActiveTimetable && pastMissedSlots.length > 0 && (
              <AppButton
                size="sm"
                variant="primary"
                leftIcon={<RefreshCw size={14} />}
                loading={adapt.isPending}
                onClick={handleReplan}
                data-testid="history-replan-btn"
              >
                Re-plan {pastMissedSlots.length} Missed with AI
              </AppButton>
            )}
          </div>
          <div className={styles.historySummaryCard}>
            <div className={styles.historySummaryTop}>
              <div>
                <h3 className={styles.historySummaryTitle}>
                  <Clock size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                  Historical Study Record
                </h3>
                <p className={styles.historySummaryMeta}>
                  Record of completed and uncompleted sessions from past days across your active study plan, plus archived study timetables.
                </p>
              </div>
              {hasActiveTimetable && pastMissedSlots.length > 0 && (
                <AppButton
                  size="sm"
                  variant="primary"
                  leftIcon={<RefreshCw size={14} />}
                  loading={adapt.isPending}
                  onClick={handleReplan}
                  data-testid="history-replan-btn"
                >
                  Re-plan {pastMissedSlots.length} Missed with AI
                </AppButton>
              )}
            </div>

            <div className={styles.historyStatsRow}>
              <div className={styles.historyStatBox}>
                <span className={styles.historyStatBoxLabel}>Total Past Sessions</span>
                <span className={styles.historyStatBoxValue}>{pastSlots.length}</span>
              </div>
              <div className={styles.historyStatBox}>
                <span className={styles.historyStatBoxLabel}>Completed</span>
                <span className={`${styles.historyStatBoxValue} ${styles.historyStatBoxValueGreen}`}>
                  {pastCompletedSlots.length}
                </span>
              </div>
              <div className={styles.historyStatBox}>
                <span className={styles.historyStatBoxLabel}>Missed</span>
                <span className={`${styles.historyStatBoxValue} ${styles.historyStatBoxValueRed}`}>
                  {pastMissedSlots.length}
                </span>
              </div>
              <div className={styles.historyStatBox}>
                <span className={styles.historyStatBoxLabel}>Archived Plans</span>
                <span className={styles.historyStatBoxValue}>
                  {archivedTimetables.length}
                </span>
              </div>
            </div>
          </div>

          {/* 📁 Archived Timetable Plans */}
          <div className={styles.historySection} data-testid="archived-timetables-section">
            <div className={styles.historySectionHeader}>
              <h4 className={styles.historySectionTitle} style={{ color: 'var(--color-primary)' }}>
                <FolderArchive size={18} aria-hidden="true" />
                Archived Study Plans ({archivedTimetables.length})
              </h4>
              <span style={{ fontSize: '0.75rem', color: 'hsl(var(--muted-foreground))' }}>
                Past generated timetables safely archived · Zero data loss
              </span>
            </div>

            {historyFailed ? (
              <p role="alert">Could not load archived plans. <button type="button" onClick={() => void reloadHistory()}>Retry</button></p>
            ) : historyLoading ? (
              <p role="status">Loading archived plans…</p>
            ) : archivedTimetables.length === 0 ? (
              <p style={{ fontSize: '0.875rem', color: 'hsl(var(--muted-foreground))', margin: 0 }}>
                No archived study plans found. When you replace or delete an active timetable, it is safely stored here.
              </p>
            ) : (
              <div className={styles.archivedPlansList}>
                {archivedTimetables.map(archivedPlan => {
                  const title = archivedPlan.title || 'Archived AI Study Plan';
                  const dateRange = `${archivedPlan.weekStartDate || 'Start'} – ${archivedPlan.endDate || 'End'}`;
                  const total = archivedPlan.totalSessions ?? archivedPlan.slots?.length ?? 0;
                  const completed = archivedPlan.completedSessions ?? archivedPlan.slots?.filter(s => s.isCompleted || s.status === 'completed').length ?? 0;
                  const missed = archivedPlan.missedSessions ?? (total - completed);

                  return (
                    <div
                      key={archivedPlan.id}
                      className={styles.archivedPlanCard}
                      data-testid={`archived-plan-card-${archivedPlan.id}`}
                    >
                      <div className={styles.archivedPlanInfo}>
                        <div className={styles.archivedPlanTitle}>
                          <BookOpen size={16} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
                          {title}
                        </div>
                        <div className={styles.archivedPlanMeta}>
                          <span>📅 {dateRange}</span>
                          {archivedPlan.createdAt && (
                            <span>Created: {new Date(archivedPlan.createdAt).toLocaleDateString()}</span>
                          )}
                        </div>
                      </div>

                      <div className={styles.archivedPlanStats}>
                        <span className={styles.archivedStatBadge}>
                          {total} Sessions
                        </span>
                        <span className={`${styles.archivedStatBadge} ${styles.archivedStatBadgeGreen}`}>
                          {completed} Completed
                        </span>
                        {missed > 0 && (
                          <span className={`${styles.archivedStatBadge} ${styles.archivedStatBadgeRed}`}>
                            {missed} Missed
                          </span>
                        )}
                        <AppButton
                          size="sm"
                          variant="outline"
                          leftIcon={<Eye size={14} />}
                          onClick={() => setViewingArchivedPlan(archivedPlan)}
                          data-testid={`view-archived-plan-${archivedPlan.id}`}
                        >
                          View Plan
                        </AppButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 🔴 Past Missed Sessions */}
          <div className={styles.historySection}>
            <div className={styles.historySectionHeader}>
              <h4 className={styles.historySectionTitle} style={{ color: '#ef4444' }}>
                🔴 Missed Sessions from Past Days ({pastMissedSlots.length})
              </h4>
              <span style={{ fontSize: '0.75rem', color: 'hsl(var(--muted-foreground))' }}>
                Historical record preserved · Automatically prioritized for catch-up
              </span>
            </div>

            {pastMissedSlots.length === 0 ? (
              <p style={{ fontSize: '0.875rem', color: 'hsl(var(--muted-foreground))', margin: 0 }}>
                ✨ Excellent! You have zero missed sessions in your history.
              </p>
            ) : (
              <div className={styles.historySlotList}>
                {pastMissedSlots.map(slot => {
                  const rawSubject = slot.subject?.name || (slot.subject as { name?: string; subjectName?: string })?.subjectName || 'Study Session';
                  const subject = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
                  const parsed = slot.date ? parseSlotDate(slot.date) : null;
                  const dateStr = parsed ? parsed.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'Past Date';
                  const cleanedTopic = cleanTopic(slot.topic);

                  return (
                    <div
                      key={slot.id}
                      className={`${styles.historySlotRow} ${styles.historySlotRowMissed}`}
                      onClick={() => handleOpenDetail(slot)}
                      role="button"
                      tabIndex={0}
                      data-testid={`history-missed-slot-${slot.id}`}
                    >
                      <div className={styles.historySlotInfo}>
                        <span className={styles.historySlotDate}>📅 {dateStr} · {formatTimeRange(slot.startTime, slot.endTime)}</span>
                        <span className={styles.historySlotSubject}>{subject}</span>
                        {cleanedTopic ? <span className={styles.historySlotTopic}>📖 {cleanedTopic}</span> : null}
                      </div>
                      <div className={styles.historySlotMeta}>
                        <span className={styles.missedBadge}>🔴 MISSED</span>
                        <AppButton size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); handleOpenDetail(slot); }}>
                          Details
                        </AppButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ✅ Past Completed Sessions */}
          <div className={styles.historySection}>
            <div className={styles.historySectionHeader}>
              <h4 className={styles.historySectionTitle} style={{ color: '#10b981' }}>
                ✅ Completed Past Sessions ({pastCompletedSlots.length})
              </h4>
              <span style={{ fontSize: '0.75rem', color: 'hsl(var(--muted-foreground))' }}>
                Verified and approved study achievements
              </span>
            </div>

            {pastCompletedSlots.length === 0 ? (
              <p style={{ fontSize: '0.875rem', color: 'hsl(var(--muted-foreground))', margin: 0 }}>
                No completed sessions recorded from past days yet.
              </p>
            ) : (
              <div className={styles.historySlotList}>
                {pastCompletedSlots.map(slot => {
                  const rawSubject = slot.subject?.name || (slot.subject as { name?: string; subjectName?: string })?.subjectName || 'Study Session';
                  const subject = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
                  const parsed = slot.date ? parseSlotDate(slot.date) : null;
                  const dateStr = parsed ? parsed.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'Past Date';
                  const cleanedTopic = cleanTopic(slot.topic);

                  return (
                    <div
                      key={slot.id}
                      className={`${styles.historySlotRow} ${styles.historySlotRowCompleted}`}
                      onClick={() => handleOpenDetail(slot)}
                      role="button"
                      tabIndex={0}
                      data-testid={`history-completed-slot-${slot.id}`}
                    >
                      <div className={styles.historySlotInfo}>
                        <span className={styles.historySlotDate}>📅 {dateStr} · {formatTimeRange(slot.startTime, slot.endTime)}</span>
                        <span className={styles.historySlotSubject}>{subject}</span>
                        {cleanedTopic ? <span className={styles.historySlotTopic}>📖 {cleanedTopic}</span> : null}
                      </div>
                      <div className={styles.historySlotMeta}>
                        <span className={styles.completedBadge}>✅ COMPLETED</span>
                        <AppButton size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); handleOpenDetail(slot); }}>
                          Review Details
                        </AppButton>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {moving && <dialog className={styles.moveDialog} aria-labelledby="move-heading"
        ref={el=>{if(el&&!el.open)el.showModal()}} onCancel={e=>{e.preventDefault();if(!savingMove)setMoving(null)}}>
        <form onSubmit={moveSession}>
          <h2 id="move-heading">Move session</h2>
          <p>{moving.slot.topic || moving.slot.subject?.name || 'Study session'}</p>
          <label>Study date<input type="date" name="date" min={todayIso} defaultValue={moving.date} required/></label>
          <label>Start time<input type="time" name="time" defaultValue={moving.slot.startTime.slice(0,5)} required/></label>
          <small>The session keeps its original length.</small>
          {moveError&&<p role="alert">{moveError}</p>}
          <footer><button type="button" disabled={savingMove} onClick={()=>setMoving(null)}>Cancel</button>
          <button type="submit" disabled={savingMove}>{savingMove?'Saving…':'Confirm move'}</button></footer>
        </form>
      </dialog>}
      {/* Delete Current Timetable Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete current timetable?"
        message="Your current active study plan will be archived. Historical sessions, completed work and evidence will remain preserved."
        confirmLabel="Delete / Archive Timetable"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
      />

      {/* Regenerate Plan Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showRegenerateConfirm}
        title="Generate a new timetable?"
        message="Your current timetable will be moved to History and a new timetable will become active."
        confirmLabel="Archive & Generate New"
        variant="primary"
        onConfirm={() => {
          setShowRegenerateConfirm(false);
          router.push('/timetable/generate');
        }}
        onClose={() => setShowRegenerateConfirm(false)}
      />

      {/* Study Session Detail Modal */}
      <SlotDetailModal
        slot={selectedSlot}
        isOpen={isModalOpen || Boolean(linkedSlot)}
        onClose={closeDetail}
        onToggleStatus={handleToggle}
        onSlotApproved={handleSlotApproved}
        onOpenFocusStudio={handleOpenFocusStudio}
        onUpdateSlot={async (slotId, payload) => {
          const updated = await timetableApi.updateSlot(slotId, payload);
          setSelectedSlot(updated);
          await Promise.all(
            [QK.timetable, QK.timetableInsights, QK.priority, QK.readiness].map((queryKey) =>
              qc.invalidateQueries({ queryKey })
            )
          );
          toast.success('Study session updated');
          return updated;
        }}
        onDeleteSlot={async (slotId) => {
          await timetableApi.deleteSlot(slotId);
          setSelectedSlot(null);
          await Promise.all(
            [QK.timetable, QK.timetableInsights, QK.priority, QK.readiness].map((queryKey) =>
              qc.invalidateQueries({ queryKey })
            )
          );
          toast.success('Study session removed');
        }}
      />

      {/* Live Study Focus Studio Modal */}
      <StudyFocusStudioModal
        slot={focusSlot}
        isOpen={isFocusStudioOpen}
        onClose={() => setIsFocusStudioOpen(false)}
        onFinishSession={slot => {
          setIsFocusStudioOpen(false);
          handleOpenDetail(slot);
        }}
      />

      {/* Archived Plan Inspection Modal */}
      {viewingArchivedPlan && (
        <div className={styles.planModalOverlay} onClick={() => setViewingArchivedPlan(null)}>
          <div className={styles.planModalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.planModalHeader}>
              <div>
                <h3 className={styles.planModalTitle}>
                  📁 {viewingArchivedPlan.title || 'Archived Study Plan'}
                </h3>
                <p style={{ fontSize: '0.8125rem', color: 'hsl(var(--muted-foreground))', margin: '0.25rem 0 0 0' }}>
                  {viewingArchivedPlan.weekStartDate} {viewingArchivedPlan.endDate ? `to ${viewingArchivedPlan.endDate}` : ''} · {viewingArchivedPlan.slots?.length ?? 0} sessions
                </p>
              </div>
              <button
                type="button"
                className={styles.planModalCloseBtn}
                onClick={() => setViewingArchivedPlan(null)}
                aria-label="Close archived plan preview"
              >
                <X size={20} />
              </button>
            </div>
            <div className={styles.planModalBody}>
              {(!viewingArchivedPlan.slots || viewingArchivedPlan.slots.length === 0) ? (
                <p style={{ color: 'hsl(var(--muted-foreground))', fontSize: '0.875rem' }}>No sessions found in this archived plan.</p>
              ) : (
                <div className={styles.historySlotList}>
                  {viewingArchivedPlan.slots.map(slot => {
                    const rawSubject = slot.subject?.name || (slot.subject as { name?: string; subjectName?: string })?.subjectName || 'Study Session';
                    const subjectName = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
                    const parsed = slot.date ? parseSlotDate(slot.date) : null;
                    const dateStr = parsed ? parsed.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : `Day ${(slot.dayOfWeek ?? 0) + 1}`;
                    const isDone = slot.isCompleted || slot.status === 'completed';
                    const cleanedTopic = cleanTopic(slot.topic);

                    return (
                      <div
                        key={slot.id}
                        className={`${styles.historySlotRow} ${isDone ? styles.historySlotRowCompleted : styles.historySlotRowMissed}`}
                      >
                        <div className={styles.historySlotInfo}>
                          <span className={styles.historySlotDate}>📅 {dateStr} · {formatTimeRange(slot.startTime, slot.endTime)}</span>
                          <span className={styles.historySlotSubject}>{subjectName}</span>
                          {cleanedTopic ? <span className={styles.historySlotTopic}>📖 {cleanedTopic}</span> : null}
                        </div>
                        <div className={styles.historySlotMeta}>
                          <span className={isDone ? styles.completedBadge : styles.missedBadge}>
                            {isDone ? '✅ COMPLETED' : '⚪ MISSED / INCOMPLETE'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
