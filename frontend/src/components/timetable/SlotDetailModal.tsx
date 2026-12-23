'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Clock,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileText,
  Layers,
  Sparkles,
  Zap,
  Lock,
  Upload,
  RefreshCw,
  Check,
  ShieldCheck,
  Pencil,
  Trash2,
} from 'lucide-react';
import { TimetableSlot, StudyEvidenceResponse, VerificationStatus } from '@/types/api.types';
import { parseSlotDate, evaluateSessionState } from '@/utils/dateHelpers';
import { evidenceApi } from '@/api/evidence.api';
import { AppButton } from '@/components/ui/AppButton';
import { RevisionModal } from '@/components/timetable/RevisionModal';
import { SessionProgressionStepper } from '@/components/timetable/SessionProgressionStepper';
import type { SessionCanonicalState } from '@/components/ui/StatusIndicator';
import styles from './slotDetailModal.module.css';

function getApiErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const axiosError = error as { response?: { data?: { message?: string } } };
    return axiosError.response?.data?.message || 'Something went wrong. Please try again.';
  }
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Something went wrong. Please try again.';
}

interface SlotDetailModalProps {
  slot: TimetableSlot | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleStatus: (id: string, status: TimetableSlot['status']) => void;
  onSlotApproved?: (slotId: string, updatedSlot?: TimetableSlot) => void;
  onOpenFocusStudio?: (slot: TimetableSlot) => void;
  onUpdateSlot?: (
    slotId: string,
    payload: { subjectId?: string; topic?: string; date?: string; startTime?: string; endTime?: string }
  ) => Promise<TimetableSlot | void>;
  onDeleteSlot?: (slotId: string) => Promise<void>;
}

function formatFullDate(value?: string): string {
  if (!value) return 'Scheduled Study Session';
  const parsed = parseSlotDate(value);
  if (!parsed) return value;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatTime(value: string): string {
  try {
    return new Date(`1970-01-01T${value}`).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return value;
  }
}

function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

function cleanTopic(topic?: string): string {
  if (!topic) return '';
  return topic.replace(/^[•\-\*\–\—\d+\.\)]+\s*/, '').trim();
}

export const SlotDetailModal: React.FC<SlotDetailModalProps> = ({
  slot,
  isOpen,
  onClose,
  onToggleStatus,
  onSlotApproved,
  onOpenFocusStudio,
  onUpdateSlot,
  onDeleteSlot,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [evidence, setEvidence] = useState<StudyEvidenceResponse | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isCompleting, setIsCompleting] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isRevisionOpen, setIsRevisionOpen] = useState<boolean>(false);
  const [isEditingSlot, setIsEditingSlot] = useState<boolean>(false);
  const [editTopic, setEditTopic] = useState<string>('');
  const [editStartTime, setEditStartTime] = useState<string>('');
  const [editEndTime, setEditEndTime] = useState<string>('');
  const [savingSlotEdit, setSavingSlotEdit] = useState<boolean>(false);
  const [deletingSlot, setDeletingSlot] = useState<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Load existing evidence when modal opens
  useEffect(() => {
    let current = true;
    if (isOpen && slot?.id) {
      setUploadError(null);
      setIsUploading(false);
      setIsCompleting(false);

      if (slot.hasEvidence && slot.evidenceStatus) {
        setEvidence({
          id: slot.evidenceId || '',
          slotId: slot.id,
          fileName: 'Submitted Study Proof',
          fileUrl: '',
          verificationStatus: slot.evidenceStatus as VerificationStatus,
          score: slot.evidenceScore,
          summary: 'Verified evidence on record for this session.',
          matchedTopics: slot.topic ? [slot.topic] : [],
          missingTopics: [],
          feedback: 'Verified through AI examination.',
          confidence: 90,
          isUsedForCompletion: slot.isCompleted,
        });
      } else {
        setEvidence(null);
        evidenceApi.getLatestEvidence(slot.id).then((ev) => {
          if (current) setEvidence(ev);
        }).catch((err) => {
          if (current) setUploadError(getApiErrorMessage(err));
        });
      }
    } else {
      setEvidence(null);
    }
    return () => { current = false; };
  }, [isOpen, slot?.id, slot?.hasEvidence, slot?.evidenceStatus, slot?.evidenceScore, slot?.evidenceId, slot?.topic, slot?.isCompleted]);

  if (!isOpen || !slot) return null;

  const rawSubject = slot.subject?.name || 'Study Session';
  const subjectName = rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1);
  const cleanedTopic = cleanTopic(slot.topic);
  const {
    isLocked,
    isMissed,
    isActive,
    isCompleted,
    isCatchUpActive,
  } = evaluateSessionState(slot);

  const duration = slot.durationMinutes || 60;
  const whatToStudy = slot.whatToStudy && slot.whatToStudy.length > 0
    ? slot.whatToStudy
    : [
        `• Review core topics and textbook chapters for ${subjectName}`,
        `• Work through key formulas and standard solved problems`,
        `• Note down questions for revision and follow-up`,
      ];

  const priorityLevel: 'HIGH' | 'MEDIUM' | 'LOW' =
    (slot as unknown as { priorityLevel?: 'HIGH' | 'MEDIUM' | 'LOW' }).priorityLevel ||
    (slot.subject as unknown as { priorityLevel?: 'HIGH' | 'MEDIUM' | 'LOW' })?.priorityLevel ||
    (slot.daysUntilExam !== undefined && slot.daysUntilExam !== null && slot.daysUntilExam <= 7
      ? 'HIGH'
      : (slot.difficultyScore && slot.difficultyScore >= 70) || (slot.difficulty && slot.difficulty.toLowerCase() === 'hard')
      ? 'HIGH'
      : (slot.difficulty && slot.difficulty.toLowerCase() === 'easy')
      ? 'LOW'
      : 'MEDIUM');

  const handleFileSelect = async (file: File) => {
    if (!file) return;
    setUploadError(null);

    if (!/\.(pdf|png|jpe?g|txt|md)$/i.test(file.name)) {
      setUploadError('Choose a JPG, PNG, text PDF, TXT or Markdown file.');
      return;
    }

    // Validate size (15MB)
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File exceeds 15MB limit. Please upload a smaller document or notes image.');
      return;
    }

    try {
      setIsUploading(true);
      const res = await evidenceApi.uploadEvidence(slot.id, file);
      setEvidence(res);
    } catch (err) {
      setUploadError(getApiErrorMessage(err));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleApproveAndComplete = async () => {
    if (!evidence?.id || isCompleting) return;
    try {
      setIsCompleting(true);
      const updatedSlot = await evidenceApi.approveCompletion(slot.id, evidence.id);
      setEvidence((prev) => prev ? { ...prev, isUsedForCompletion: true } : null);
      if (onSlotApproved) {
        onSlotApproved(slot.id, updatedSlot);
      }
    } catch (err) {
      setUploadError(getApiErrorMessage(err));
    } finally {
      setIsCompleting(false);
    }
  };

  const handleMarkIncomplete = () => {
    onToggleStatus(slot.id, 'pending');
  };

  const openSlotEdit = () => {
    setEditTopic(cleanedTopic || slot.topic || '');
    setEditStartTime((slot.startTime || '09:00').slice(0, 5));
    setEditEndTime((slot.endTime || '10:00').slice(0, 5));
    setIsEditingSlot(true);
  };

  const handleSaveSlotEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSlotEdit || !onUpdateSlot) return;
    setSavingSlotEdit(true);
    setUploadError(null);
    try {
      const updated = await onUpdateSlot(slot.id, {
        subjectId: slot.subject?.id || slot.subjectId,
        topic: editTopic.trim() || slot.topic,
        date: slot.date,
        startTime: editStartTime ? `${editStartTime}:00`.slice(0, 8) : undefined,
        endTime: editEndTime ? `${editEndTime}:00`.slice(0, 8) : undefined,
      });
      setIsEditingSlot(false);
      if (updated) {
        onSlotApproved?.(slot.id, updated);
      }
    } catch (err) {
      setUploadError(getApiErrorMessage(err));
    } finally {
      setSavingSlotEdit(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (deletingSlot || !onDeleteSlot) return;
    setDeletingSlot(true);
    setUploadError(null);
    try {
      await onDeleteSlot(slot.id);
      onClose();
    } catch (err) {
      setUploadError(getApiErrorMessage(err));
    } finally {
      setDeletingSlot(false);
    }
  };

  const canonicalState: SessionCanonicalState = isCompleted
    ? 'COMPLETED'
    : isLocked
    ? 'LOCKED'
    : evidence?.verificationStatus === 'APPROVED' || evidence?.isUsedForCompletion
    ? 'VERIFIED'
    : isUploading || (evidence && evidence.verificationStatus === 'NEEDS_MORE_WORK') || (evidence && !evidence.verificationStatus)
    ? 'SUBMITTED'
    : isCatchUpActive && !isMissed
    ? 'CATCH_UP'
    : isMissed
    ? 'MISSED'
    : isActive
    ? 'ACTIVE'
    : 'UPCOMING';

  return (
    <div
      className={styles.overlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-slot-title"
      data-testid="slot-detail-modal"
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <div className={styles.headerLeft}>
            <span className={styles.subjectBadge}>
              <BookOpen size={13} aria-hidden="true" />
              {subjectName}
            </span>
            <h2 id="modal-slot-title" className={styles.dateTitle}>
              {formatFullDate(slot.date)}
            </h2>
          </div>
          <button
            onClick={onClose}
            className={styles.closeButton}
            aria-label="Close session details"
            data-testid="close-slot-modal-btn"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className={styles.modalBody}>
          {/* Progression Stepper */}
          <SessionProgressionStepper
            canonicalState={canonicalState}
            hasEvidenceSubmitted={!!evidence}
            isVerified={evidence?.verificationStatus === 'APPROVED'}
            isCompleted={isCompleted}
          />

          {/* Future Locked Alert Banner */}
          {isLocked && (
            <div className={styles.futureAlertBox} data-testid="modal-future-locked-banner">
              <Lock size={15} className={styles.futureAlertIcon} />
              <div>
                <p className={styles.futureAlertTitle}>Future Session (Locked)</p>
                <p className={styles.futureAlertDesc}>
                  This session is scheduled for {formatFullDate(slot.date)}. It will become available to complete on that day.
                </p>
              </div>
            </div>
          )}

          {/* Catch-up Carry-forward Context Banner */}
          {isCatchUpActive && slot.missedDate && (
            <div className={styles.catchUpContextBox} data-testid="modal-catchup-context">
              <div className={styles.catchUpContextIconWrapper}>
                <Zap size={16} className={styles.catchUpContextIcon} />
              </div>
              <div className={styles.catchUpContextBody}>
                <p className={styles.catchUpContextTitle}>Carry-Forward Catch-Up Session</p>
                <div className={styles.catchUpDatesRow}>
                  <span className={styles.catchUpDatePill}>
                    <strong>Original Missed:</strong> {formatFullDate(slot.missedDate)}
                  </span>
                  <span className={styles.catchUpArrow}>➔</span>
                  <span className={styles.catchUpDatePillActive}>
                    <strong>Rescheduled Execution:</strong> Today ({formatFullDate(slot.date)})
                  </span>
                </div>
                <p className={styles.catchUpContextDesc}>
                  This topic was carried forward into today&apos;s available study window to keep you on track before exams. It is actionable today and will clear the overdue topic once completed.
                </p>
              </div>
            </div>
          )}

          {/* Time and Status Banner */}
          <div className={styles.timeBanner}>
            <div className={styles.timeBlock}>
              <Clock size={16} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
              <span>{formatTimeRange(slot.startTime, slot.endTime)}</span>
              <span className={styles.durationPill}>{duration}m</span>
            </div>

            {isCompleted ? (
              <span className={styles.statusCompleted} data-testid="modal-status-badge">
                <CheckCircle2 size={14} /> Completed
              </span>
            ) : isLocked ? (
              <span className={styles.statusLocked} data-testid="modal-status-badge">
                <Lock size={14} /> Locked (Future)
              </span>
            ) : isCatchUpActive && !isMissed ? (
              <span className={styles.statusCatchUp} data-testid="modal-status-badge">
                <Zap size={14} /> Catch-up Required
              </span>
            ) : isMissed ? (
              <span className={styles.statusMissed} data-testid="modal-status-badge">
                <AlertTriangle size={14} /> Missed Session
              </span>
            ) : isActive ? (
              <span className={styles.statusActive} data-testid="modal-status-badge">
                <Clock size={14} /> Active Now
              </span>
            ) : (
              <span className={styles.statusUpcoming} data-testid="modal-status-badge">
                <Clock size={14} /> Upcoming (Today)
              </span>
            )}
          </div>

          {/* Today's Topic */}
          <div className={styles.section}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <p className={styles.sectionLabel} style={{ margin: 0 }}>Today&apos;s Topic</p>
              {(onUpdateSlot || onDeleteSlot) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  {onUpdateSlot && (
                    <button
                      type="button"
                      onClick={() => (isEditingSlot ? setIsEditingSlot(false) : openSlotEdit())}
                      aria-label="Edit session"
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--glass-border)] px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-primary/10 cursor-pointer"
                    >
                      <Pencil size={11} />
                      <span>{isEditingSlot ? 'Cancel' : 'Edit'}</span>
                    </button>
                  )}
                  {onDeleteSlot && (
                    <button
                      type="button"
                      disabled={deletingSlot}
                      onClick={handleDeleteSlot}
                      aria-label="Delete session"
                      className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-500 hover:bg-red-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 size={11} />
                      <span>{deletingSlot ? 'Deleting...' : 'Delete'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            {isEditingSlot ? (
              <form onSubmit={handleSaveSlotEdit} className="space-y-2 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3">
                <input
                  type="text"
                  value={editTopic}
                  onChange={(e) => setEditTopic(e.target.value)}
                  aria-label="Session topic"
                  placeholder="Topic title"
                  className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1.5 text-xs text-foreground"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="time"
                    value={editStartTime}
                    onChange={(e) => setEditStartTime(e.target.value)}
                    aria-label="Start time"
                    className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <input
                    type="time"
                    value={editEndTime}
                    onChange={(e) => setEditEndTime(e.target.value)}
                    aria-label="End time"
                    className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                  />
                  <button
                    type="submit"
                    disabled={savingSlotEdit}
                    className="ml-auto rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {savingSlotEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.topicCard}>
                <h3 className={styles.topicTitle} data-testid="modal-topic-title">
                  {cleanedTopic || `${subjectName} Core Focus`}
                </h3>
                {slot.chapter && (
                  <span style={{ fontSize: '0.8125rem', color: 'var(--color-muted-foreground)' }}>
                    Chapter: <strong style={{ color: 'var(--color-foreground)' }}>{slot.chapter}</strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Metadata Grid: Source Material, Page/Chapter, Study Phase, Difficulty, Priority */}
          <div className={styles.metaGrid}>
            <div className={styles.metaCard}>
              <span className={styles.sectionLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <FileText size={11} /> Source Material
              </span>
              <span className={styles.metaValue} data-testid="modal-source-material">
                {slot.materialTitle || 'Standard Curriculum'}
              </span>
            </div>

            <div className={styles.metaCard}>
              <span className={styles.sectionLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Layers size={11} /> Page & Chapter
              </span>
              <span className={styles.metaValue} data-testid="modal-chapter-name">
                {slot.sourcePage ? `${slot.sourcePage} · ` : ''}{slot.chapter || 'Unit 1'}
              </span>
            </div>

            <div className={styles.metaCard}>
              <span className={styles.sectionLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Sparkles size={11} /> Study Phase
              </span>
              <span className={styles.metaValue} data-testid="modal-study-phase">
                {slot.phase || (
                  slot.topic?.startsWith('Final revision:')
                    ? 'FINAL PREP'
                    : slot.topic?.startsWith('Revision:')
                    ? 'REVISE'
                    : slot.topic?.startsWith('Practice:')
                    ? 'PRACTICE'
                    : slot.topic?.startsWith('Weak-area drill:')
                    ? 'DRILL'
                    : 'LEARN'
                )}
              </span>
            </div>

            <div className={styles.metaCard}>
              <span className={styles.sectionLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Zap size={11} /> Difficulty
              </span>
              <span className={styles.metaValue} data-testid="modal-difficulty">
                {slot.difficulty || 'Medium'} {slot.difficultyScore ? `· ${slot.difficultyScore}/100` : ''}
              </span>
            </div>

            <div className={styles.metaCard}>
              <span className={styles.sectionLabel} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <AlertCircle size={11} /> Priority
              </span>
              <span className={styles.metaValue} data-testid="modal-priority">
                <span
                  className={
                    priorityLevel === 'HIGH'
                      ? styles.priorityHigh
                      : priorityLevel === 'LOW'
                      ? styles.priorityLow
                      : styles.priorityMedium
                  }
                >
                  {priorityLevel}
                </span>
              </span>
            </div>
          </div>

          {/* What to Study */}
          <div className={styles.section}>
            <p className={styles.sectionLabel}>What to Study</p>
            <ul className={styles.whatToStudyList} data-testid="modal-what-to-study-list">
              {whatToStudy.map((point, index) => (
                <li key={index} className={styles.whatToStudyItem}>
                  <span className={styles.bulletDot}>•</span>
                  <span>{point.replace(/^•\s*/, '')}</span>
                </li>
              ))}
            </ul>
          </div>



          {/* Evidence-Based Verification Section */}
          <div className={styles.section}>
            <p className={styles.sectionLabel}>Study Proof & AI Verification</p>

            {isCompleted || evidence?.isUsedForCompletion ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className={styles.verifiedCompletedCard} data-testid="modal-verified-completed">
                  <ShieldCheck size={24} style={{ color: '#10b981', flexShrink: 0 }} />
                  <div className={styles.verifiedCompletedBody}>
                    <p className={styles.verifiedCompletedTitle}>
                      <Check size={16} /> Verified & Completed
                    </p>
                    <p className={styles.verifiedCompletedMeta}>
                      {evidence?.score !== undefined ? `Verified Score: ${evidence.score}/100 · ` : ''}
                      {evidence?.fileName ? `Proof: ${evidence.fileName}` : 'Proof recorded on system'}
                    </p>
                  </div>
                </div>

                <div className={styles.revisionOfferCard} data-testid="modal-revision-offer-card">
                  <div className={styles.revisionOfferHeader}>
                    <div className={styles.revisionOfferTitleRow}>
                      <Sparkles size={16} className="text-sky-400" />
                      <span className={styles.revisionOfferTitle}>AI Revision Mode Available</span>
                    </div>
                    <span className={styles.revisionDurationPill}>⏱️ 5–15 min review</span>
                  </div>
                  <p className={styles.revisionOfferDesc}>
                    Solidify your understanding of <strong>{slot.topic || subjectName}</strong> with a concise summary, key formulas, common traps, and a fast 5-question interactive quiz.
                  </p>
                  <div style={{ marginTop: '0.75rem' }}>
                    <AppButton
                      variant="primary"
                      leftIcon={<Sparkles size={15} />}
                      onClick={() => setIsRevisionOpen(true)}
                      data-testid="modal-start-revision-btn"
                    >
                      Start Revision / Review Topic
                    </AppButton>
                  </div>
                </div>
              </div>
            ) : isLocked ? (
              <div className={styles.reasonBox} data-testid="modal-evidence-locked">
                <p className={styles.reasonText}>
                  Proof submission will unlock on the scheduled study date ({formatFullDate(slot.date)}).
                </p>
              </div>
            ) : (
              <div className={styles.evidenceSection}>
                {uploadError && (
                  <div className={styles.futureAlertBox} style={{ borderColor: 'rgba(239, 68, 68, 0.4)', background: 'rgba(239, 68, 68, 0.08)' }} data-testid="evidence-error-banner">
                    <AlertCircle size={16} style={{ color: '#ef4444' }} />
                    <p style={{ color: '#ef4444', fontSize: '0.8125rem', margin: 0 }}>{uploadError}</p>
                  </div>
                )}

                {isUploading ? (
                  <div className={styles.evidenceAnalyzingBox} data-testid="evidence-analyzing-box">
                    <div className={styles.analyzingSpinner} />
                    <p className={styles.analyzingTitle}>Analyzing Study Proof with AI...</p>
                    <p className={styles.analyzingDesc}>Evaluating notes, worked examples, and topic coverage against assigned curriculum.</p>
                  </div>
                ) : evidence ? (
                  <div
                    className={`${styles.verificationCard} ${
                      evidence.verificationStatus === 'APPROVED'
                        ? styles.verificationCardApproved
                        : evidence.verificationStatus === 'NEEDS_MORE_WORK'
                        ? styles.verificationCardNeedsWork
                        : styles.verificationCardReviewRequired
                    }`}
                    data-testid="evidence-verification-card"
                  >
                    <div className={styles.verificationHeader}>
                      <div>
                        {evidence.verificationStatus === 'APPROVED' && (
                          <span className={styles.statusApprovedBadge} data-testid="verification-status-approved">
                            <CheckCircle2 size={13} /> APPROVED
                          </span>
                        )}
                        {evidence.verificationStatus === 'NEEDS_MORE_WORK' && (
                          <span className={styles.statusNeedsWorkBadge} data-testid="verification-status-needs-work">
                            <AlertTriangle size={13} /> NEEDS MORE WORK
                          </span>
                        )}
                        {evidence.verificationStatus === 'REVIEW_REQUIRED' && (
                          <span className={styles.statusReviewBadge} data-testid="verification-status-review-required">
                            <FileText size={13} /> REVIEW REQUIRED
                          </span>
                        )}
                      </div>

                      {evidence.score !== undefined && (
                        <span className={styles.scorePill} data-testid="verification-score-pill">
                          Score: <strong>{evidence.score}/100</strong> {evidence.confidence ? `· ${evidence.confidence}% confidence` : ''}
                        </span>
                      )}
                    </div>

                    {evidence.summary && (
                      <p className={styles.verificationSummary} data-testid="verification-summary">
                        {evidence.summary}
                      </p>
                    )}

                    {/* Matched topics list */}
                    {evidence.matchedTopics && evidence.matchedTopics.length > 0 && (
                      <ul className={styles.topicChecksList} data-testid="verification-matched-topics">
                        {evidence.matchedTopics.map((topicItem, idx) => (
                          <li key={idx} className={styles.matchedTopicItem}>
                            <Check size={13} /> Verified concept: <strong>{topicItem}</strong>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* Missing topics list */}
                    {evidence.missingTopics && evidence.missingTopics.length > 0 && (
                      <ul className={styles.topicChecksList} data-testid="verification-missing-topics">
                        {evidence.missingTopics.map((topicItem, idx) => (
                          <li key={idx} className={styles.missingTopicItem}>
                            <AlertTriangle size={13} /> Missing coverage: <strong>{topicItem}</strong>
                          </li>
                        ))}
                      </ul>
                    )}

                    {/* AI Feedback */}
                    {evidence.feedback && (
                      <div className={styles.feedbackBox} data-testid="verification-feedback">
                        <strong>AI Guidance:</strong> {evidence.feedback}
                      </div>
                    )}

                    {/* Action buttons inside card */}
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                      {evidence.verificationStatus === 'APPROVED' ? (
                        <AppButton
                          variant="primary"
                          leftIcon={<CheckCircle2 size={15} />}
                          loading={isCompleting}
                          onClick={handleApproveAndComplete}
                          data-testid="modal-approve-and-complete-btn"
                        >
                          Approve & Complete Session
                        </AppButton>
                      ) : (
                        <AppButton
                          variant="outline"
                          leftIcon={<RefreshCw size={15} />}
                          onClick={() => {
                            setEvidence(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          data-testid="modal-reupload-evidence-btn"
                        >
                          Submit New Proof
                        </AppButton>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      className={styles.fileInputHidden}
                      accept=".pdf,.png,.jpg,.jpeg,.txt,.md"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          handleFileSelect(e.target.files[0]);
                        }
                      }}
                      data-testid="modal-evidence-file-input"
                    />

                    <div
                      className={`${styles.evidenceUploadBox} ${isDragOver ? styles.evidenceDropzoneActive : ''}`}
                      role="button"
                      tabIndex={0}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={handleDrop}
                      data-testid="modal-evidence-dropzone"
                    >
                      <div className={styles.dropzoneIconWrapper}>
                        <Upload size={20} />
                      </div>
                      <p className={styles.dropzoneTitle}>Upload Study Proof / Notes</p>
                      <p className={styles.dropzoneSubtitle}>
                        Choose or drop a JPG, PNG, text PDF, TXT or Markdown file up to 15 MB. Your work is sent to the AI provider for review. Remove personal details first.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Selection Reason & Exam Context */}
          <div className={styles.section}>
            <p className={styles.sectionLabel}>Why this was scheduled</p>
            <div className={styles.reasonBox}>
              <p className={styles.reasonText} data-testid="modal-selection-reason">
                {slot.selectionReason ||
                  'Scheduled by AI Study Planner to ensure progressive mastery of syllabus topics before upcoming deadlines.'}
              </p>
              {slot.examDeadline && (
                <div className={styles.examBadge} data-testid="modal-exam-deadline">
                  <Sparkles size={13} />
                  <span>
                    {slot.examName || 'Upcoming Exam'} on {formatFullDate(slot.examDeadline)}
                    {slot.daysUntilExam !== undefined && slot.daysUntilExam !== null && (
                      <strong> ({slot.daysUntilExam} day{slot.daysUntilExam === 1 ? '' : 's'} away)</strong>
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className={styles.modalFooter}>
          <AppButton variant="outline" onClick={onClose} data-testid="modal-close-btn">
            Close
          </AppButton>

          {isLocked ? (
            <AppButton
              variant="outline"
              leftIcon={<Lock size={16} />}
              disabled={true}
              data-testid="modal-toggle-status-btn"
            >
              Locked (Future)
            </AppButton>
          ) : isCompleted ? (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <AppButton
                variant="primary"
                leftIcon={<Sparkles size={16} />}
                onClick={() => setIsRevisionOpen(true)}
                data-testid="modal-footer-revision-btn"
              >
                Review Topic
              </AppButton>
              <AppButton
                variant="outline"
                leftIcon={<Clock size={16} />}
                onClick={handleMarkIncomplete}
                data-testid="modal-toggle-status-btn"
              >
                Mark Incomplete
              </AppButton>
            </div>
          ) : evidence?.verificationStatus === 'APPROVED' ? (
            <AppButton
              variant="primary"
              leftIcon={<CheckCircle2 size={16} />}
              loading={isCompleting}
              onClick={handleApproveAndComplete}
              data-testid="modal-toggle-status-btn"
            >
              Approve & Complete
            </AppButton>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {onOpenFocusStudio && (
                <AppButton
                  variant="primary"
                  leftIcon={<Zap size={16} />}
                  onClick={() => {
                    onClose();
                    onOpenFocusStudio(slot);
                  }}
                  data-testid="modal-start-focus-btn"
                >
                  Start Focus Session
                </AppButton>
              )}
              <AppButton
                variant="outline"
                leftIcon={<Upload size={16} />}
                onClick={() => fileInputRef.current?.click()}
                data-testid="modal-toggle-status-btn"
              >
                Submit Study Proof
              </AppButton>
            </div>
          )}
        </div>
      </div>

      <RevisionModal
        isOpen={isRevisionOpen}
        onClose={() => setIsRevisionOpen(false)}
        slotId={slot.id}
        topic={slot.topic || subjectName}
        subjectName={subjectName}
      />
    </div>
  );
};
