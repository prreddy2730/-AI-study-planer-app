'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { TimetableSlot } from '@/types/api.types';
import {
  SOUNDSCAPE_PRESETS,
  SoundscapeType,
  playAmbientSoundscape,
  stopAmbientSoundscape,
  setSoundscapeVolume,
} from '@/utils/ambientSoundscapes';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Sparkles,
  CheckCircle2,
  Circle,
  X,
  FileText,
  Target,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import Link from 'next/link';
import styles from './studyFocusStudio.module.css';

interface StudyFocusStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  slot: TimetableSlot | null;
  onFinishSession: (slot: TimetableSlot) => void;
}

export function StudyFocusStudioModal({
  isOpen,
  onClose,
  slot,
  onFinishSession,
}: StudyFocusStudioModalProps) {
  // Derive session length in minutes
  const totalMinutes = (() => {
    if (!slot) return 45;
    if (slot.durationMinutes && slot.durationMinutes > 0) return slot.durationMinutes;
    if (slot.startTime && slot.endTime) {
      const [sh, sm] = slot.startTime.split(':').map(Number);
      const [eh, em] = slot.endTime.split(':').map(Number);
      const diff = (eh * 60 + em) - (sh * 60 + sm);
      if (diff > 0) return diff;
    }
    return 45;
  })();

  const totalSeconds = totalMinutes * 60;
  const [secondsRemaining, setSecondsRemaining] = useState(totalSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedSoundscape, setSelectedSoundscape] = useState<SoundscapeType>('off');
  const [volume, setVolume] = useState(0.5);
  const [completedItems, setCompletedItems] = useState<Record<number, boolean>>({});
  const [distractions, setDistractions] = useState(0);

  // Reset when slot changes or modal opens
  useEffect(() => {
    if (isOpen && slot) {
      setSecondsRemaining(totalSeconds);
      setIsRunning(true);
      setCompletedItems({});
      setDistractions(0);
    } else {
      setIsRunning(false);
      stopAmbientSoundscape();
      setSelectedSoundscape('off');
    }
  }, [isOpen, slot, totalSeconds]);

  // Clean up sound on unmount
  useEffect(() => {
    return () => {
      stopAmbientSoundscape();
    };
  }, []);

  // Timer interval countdown
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning && secondsRemaining > 0) {
      interval = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, secondsRemaining]);

  const handleSoundscapeChange = (type: SoundscapeType) => {
    if (selectedSoundscape === type || type === 'off') {
      setSelectedSoundscape('off');
      stopAmbientSoundscape();
    } else {
      setSelectedSoundscape(type);
      playAmbientSoundscape(type, volume);
    }
  };

  const handleVolumeChange = (newVol: number) => {
    setVolume(newVol);
    setSoundscapeVolume(newVol);
  };

  const toggleTimer = () => {
    setIsRunning((prev) => !prev);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setSecondsRemaining(totalSeconds);
  };

  const handleClose = useCallback(() => {
    stopAmbientSoundscape();
    setSelectedSoundscape('off');
    setIsRunning(false);
    onClose();
  }, [onClose]);

  const handleFinish = () => {
    stopAmbientSoundscape();
    setSelectedSoundscape('off');
    setIsRunning(false);
    const elapsedMinutes = Math.max(1, Math.round((totalSeconds - secondsRemaining) / 60));
    if (slot) {
      import('@/api/features.api')
        .then(({ focusApi }) =>
          focusApi.logSession({
            subjectId: slot.subjectId || slot.subject?.id,
            timetableSlotId: slot.id,
            topic: slot.topic || 'Focused Study',
            mode: totalMinutes >= 45 ? 'DEEP_50' : 'POMODORO_25',
            focusMinutes: elapsedMinutes,
            breakMinutes: 5,
            distractionCount: distractions,
            soundscape: selectedSoundscape,
            completed: true,
          })
        )
        .catch(() => {});
      onFinishSession(slot);
    }
  };

  // Keyboard Escape listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen || !slot) return null;

  // Formatting MM:SS
  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // SVG Progress calculation
  const radius = 90;
  const circumference = 2 * Math.PI * radius;
  const progressRatio = totalSeconds > 0 ? (totalSeconds - secondsRemaining) / totalSeconds : 0;
  const strokeDashoffset = circumference - progressRatio * circumference;

  const checklist = (slot.whatToStudy && slot.whatToStudy.length > 0)
    ? slot.whatToStudy
    : [
        `Master core definitions & concepts for ${slot.topic || 'assigned topic'}`,
        'Work through step-by-step textbook derivations and practice problems',
        'Review edge-case questions and note any doubts for the AI Tutor',
      ];

  const subjectName = slot.subject?.name || (slot.subject as unknown as { subjectName?: string })?.subjectName || 'Academic Subject';
  const topicTitle = slot.topic || 'Core Syllabus Topic';
  const phase = slot.phase || (topicTitle.startsWith('Final revision:') ? 'FINAL PREP' : topicTitle.startsWith('Revision:') ? 'REVISE' : 'LEARN');

  return (
    <div className={styles.backdrop} onClick={handleClose}>
      <div
        className={styles.studioContainer}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Focus Studio: ${topicTitle}`}
        data-testid="focus-studio-modal"
      >
        {/* Header */}
        <div className={styles.studioHeader}>
          <div className={styles.headerLeft}>
            <span className={styles.studioBadge}>
              <span className={styles.pulseDot} />
              Live Study Focus Studio
            </span>
            <span className={styles.studioBadge} style={{ color: '#38bdf8', borderColor: 'rgba(56,189,248,0.3)', backgroundColor: 'rgba(56,189,248,0.1)' }}>
              {phase}
            </span>
          </div>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.closeBtn}
              onClick={handleClose}
              aria-label="Close Focus Studio"
              data-testid="focus-studio-close-btn"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Main Body */}
        <div className={styles.studioBody}>
          {/* Left Stage: Timer & Topic Hero */}
          <div className={styles.timerStage}>
            <div className={styles.topicHero}>
              <div className={styles.subjectTitle}>{subjectName}</div>
              <h2 className={styles.topicName} data-testid="focus-studio-topic">{topicTitle}</h2>

              {(slot.materialTitle || slot.sourcePage || slot.chapter) && (
                <div className={styles.sourceLine} data-testid="focus-studio-source-line">
                  <FileText size={13} />
                  <span>
                    {slot.materialTitle && <span data-testid="focus-studio-material">{slot.materialTitle}</span>}
                    {slot.materialTitle && (slot.sourcePage || slot.chapter) && ' · '}
                    {slot.sourcePage && <span data-testid="focus-studio-page">{slot.sourcePage}</span>}
                    {slot.sourcePage && slot.chapter && slot.sourcePage !== slot.chapter && ' · '}
                    {slot.chapter && slot.sourcePage !== slot.chapter && <span>{slot.chapter}</span>}
                  </span>
                </div>
              )}
            </div>

            {/* Circular Timer Display */}
            <div className={styles.timerWrapper}>
              <svg className={styles.timerSvg} viewBox="0 0 200 200">
                <circle
                  className={styles.timerTrack}
                  cx="100"
                  cy="100"
                  r={radius}
                />
                <circle
                  className={styles.timerProgress}
                  cx="100"
                  cy="100"
                  r={radius}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>

              <div className={styles.timerInner}>
                <div className={styles.timeDisplay} data-testid="focus-timer-display">
                  {timeFormatted}
                </div>
                <div className={styles.timeRemainingLabel}>
                  {isRunning ? 'Deep Focus Sprint' : secondsRemaining === 0 ? 'Sprint Completed' : 'Paused'}
                </div>
              </div>
            </div>

            {/* Timer Controls */}
            <div className={styles.timerControls}>
              <button
                type="button"
                className={styles.playPauseBtn}
                onClick={toggleTimer}
                aria-label={isRunning ? 'Pause Timer' : 'Start Timer'}
                data-testid="focus-timer-toggle"
              >
                {isRunning ? (
                  <>
                    <Pause size={18} /> Pause
                  </>
                ) : (
                  <>
                    <Play size={18} fill="currentColor" /> Start Focus
                  </>
                )}
              </button>

              <button
                type="button"
                className={styles.resetBtn}
                onClick={resetTimer}
                aria-label="Reset Timer"
              >
                <RotateCcw size={16} />
              </button>

              <button
                type="button"
                className={styles.resetBtn}
                onClick={() => setDistractions((d) => d + 1)}
                title="Log a distraction interrupt to track focus hygiene"
                style={{ width: 'auto', padding: '0 12px', gap: 6, display: 'inline-flex', alignItems: 'center', fontSize: '0.78rem' }}
              >
                <AlertCircle size={14} /> Interrupt ({distractions})
              </button>

              <button
                type="button"
                className={styles.finishBtn}
                onClick={handleFinish}
                data-testid="focus-studio-finish-btn"
              >
                <CheckCircle2 size={16} color="#0284c7" /> Finish & Submit Proof
              </button>
            </div>
          </div>

          {/* Right Rail: Ambient Soundscapes & Checklist */}
          <div className={styles.sidebarRail}>
            {/* Ambient Soundscapes */}
            <div>
              <div className={styles.railSectionTitle}>
                <Volume2 size={13} /> Ambient Soundscapes
              </div>

              <div className={styles.soundscapeGrid}>
                {SOUNDSCAPE_PRESETS.map((preset) => {
                  const isActive = selectedSoundscape === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      className={`${styles.soundOption} ${isActive ? styles.soundOptionActive : ''}`}
                      onClick={() => handleSoundscapeChange(preset.id)}
                      data-testid={`soundscape-${preset.id}`}
                    >
                      <div className={styles.soundLeft}>
                        <span className={styles.soundEmoji}>{preset.emoji}</span>
                        <span className={styles.soundName}>{preset.name}</span>
                      </div>
                      {isActive && <CheckCircle2 size={14} color="#0284c7" />}
                    </button>
                  );
                })}
              </div>

              {selectedSoundscape !== 'off' && (
                <div className={styles.volumeControl}>
                  {volume === 0 ? <VolumeX size={14} color="#94a3b8" /> : <Volume2 size={14} color="#0284c7" />}
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                    className={styles.volumeSlider}
                    aria-label="Soundscape volume"
                  />
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', minWidth: '2.5rem' }}>
                    {Math.round(volume * 100)}%
                  </span>
                </div>
              )}
            </div>

            {/* Checklist */}
            <div>
              <div className={styles.railSectionTitle}>
                <Target size={13} /> Syllabus Checklist
              </div>

              <div className={styles.checklistList}>
                {checklist.map((item, idx) => {
                  const isDone = completedItems[idx];
                  return (
                    <div
                      key={idx}
                      className={`${styles.checklistItem} ${isDone ? styles.checklistItemDone : ''}`}
                      onClick={() => setCompletedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      data-testid={`focus-checklist-item-${idx}`}
                    >
                      {isDone ? (
                        <CheckCircle2 size={15} className={styles.checkboxIcon} />
                      ) : (
                        <Circle size={15} className={styles.checkboxIcon} />
                      )}
                      <span>{item.replace(/^[•\-\*]\s*/, '')}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* AI Doubt Assistant Drawer Tile */}
            <div className={styles.aiTutorTile}>
              <div className={styles.aiTutorHeader}>
                <Sparkles size={14} /> AI Doubt Assistant
              </div>
              <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0 }}>
                Grounded in your current topic & notes:
              </p>

              <Link
                href={`/chat?materialId=${slot.materialId || ''}&topic=${encodeURIComponent(topicTitle)}`}
                target="_blank"
                className={styles.aiPromptBtn}
                style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <span>✨ Ask AI Tutor about this page</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
