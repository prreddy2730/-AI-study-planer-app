'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useActiveStudyRooms, useCreateStudyRoom, useJoinStudyRoom } from '@/hooks/useStudyRoom';
import { useSubjects } from '@/hooks/useSubjects';
import { Users, Plus, LogIn, Clock, Sparkles, User, X, Video, MessageSquare } from 'lucide-react';
import styles from './studyTogether.module.css';

export default function StudyTogetherPage() {
  const router = useRouter();
  const { data: activeRooms, isLoading: loadingRooms, isError, refetch } = useActiveStudyRooms();
  const { data: subjects } = useSubjects();
  const createRoomMutation = useCreateStudyRoom();
  const joinRoomMutation = useJoinStudyRoom();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Create form state
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [topic, setTopic] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(50);
  const [maxParticipants, setMaxParticipants] = useState(4);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const subjectObj = subjects?.find((s) => s.id === selectedSubjectId);
    const subName = subjectObj ? subjectObj.name : customSubjectName.trim() || 'General Study';

    try {
      const newRoom = await createRoomMutation.mutateAsync({
        subjectId: selectedSubjectId || undefined,
        subjectName: subName,
        topic: topic.trim() || 'Focus Session',
        durationMinutes,
        maxParticipants,
      });

      setShowCreateModal(false);
      router.push(`/study-together/${newRoom.roomCode}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create study room.';
      setErrorMessage(msg);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setErrorMessage('');

    const code = joinCode.trim().split(/[?#]/)[0].replace(/\/+$/, '').split('/').pop()!
      .replace(/[\s–—]+/g, '-').toUpperCase();
    if (!/^[A-Z0-9-]{1,30}$/.test(code)) {
      setErrorMessage('Paste the room code or invitation link from your host.');
      return;
    }
    try {
      await joinRoomMutation.mutateAsync(code);
      setShowJoinModal(false);
      router.push(`/study-together/${code}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to join study room. Check room code.';
      setErrorMessage(msg);
    }
  };

  const formatTimer = (seconds?: number) => {
    if (!seconds || seconds <= 0) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className={styles.container}>
      {/* ── HERO SECTION ── */}
      <div className={styles.heroSection}>
        <div className={styles.heroMain}>
          <div className={styles.badgeRow}>
            <span className={styles.heroTag}>
              <Users size={13} className="mr-1 inline" /> Peer Study Rooms
            </span>
          </div>
          <h1 className={styles.title}>Study Together</h1>
          <p className={styles.subtitle}>
            Start a focus session or join a friend with their room code. Your mic and camera start off.
          </p>

          <div className={styles.actionButtonGroup}>
            <button
              onClick={() => {
                setShowCreateModal(true);
                setErrorMessage('');
              }}
              className={styles.btnPrimary}
              id="btn-create-study-room"
            >
              <Plus size={16} />
              Create Study Room
            </button>
            <button
              onClick={() => {
                setShowJoinModal(true);
                setErrorMessage('');
              }}
              className={styles.btnSecondary}
              id="btn-join-study-room"
            >
              <LogIn size={16} />
              Join with Code
            </button>
          </div>
        </div>

        {/* 4 Supporting Capability Indicators */}
        <div className={styles.capabilityRow}>
          <div className={styles.capabilityPill}>
            <Clock size={14} className={styles.pillIconTeal} />
            <span>Synchronized Timer</span>
          </div>
          <div className={styles.capabilityPill}>
            <Video size={14} className={styles.pillIconTeal} />
            <span>Video + Voice</span>
          </div>
          <div className={styles.capabilityPill}>
            <MessageSquare size={14} className={styles.pillIconTeal} />
            <span>Shared Chat</span>
          </div>
          <div className={styles.capabilityPill}>
            <Sparkles size={14} className={styles.pillIconTeal} />
            <span>AI Study Tutor</span>
          </div>
        </div>
      </div>

      {/* ── ACTIVE STUDY ROOMS ── */}
      <section className={styles.roomBoard}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitleWrap}>
          <h2 className={styles.sectionTitle}>Active Study Rooms</h2>
          <span className={styles.roomCountBadge}>
            {activeRooms?.length || 0} active {activeRooms?.length === 1 ? 'room' : 'rooms'}
          </span>
        </div>
      </div>

      {loadingRooms ? (
        <div className={styles.roomsGrid}>
          {[...Array(3)].map((_, i) => (
            <div key={i} className={styles.roomCardSkeleton}>
              <div className={styles.skeletonBar} style={{ width: '40%' }} />
              <div className={styles.skeletonBar} style={{ width: '70%', height: '20px' }} />
              <div className={styles.skeletonBar} style={{ width: '50%' }} />
            </div>
          ))}
        </div>
      ) : isError && !activeRooms ? (
        <div className={styles.emptyState} role="alert">
          <h3>Couldn’t load your rooms</h3>
          <p>Check your connection and try again.</p>
          <button type="button" className={styles.btnPrimary} onClick={() => void refetch()}>Retry</button>
        </div>
      ) : activeRooms && activeRooms.length > 0 ? (
        <div className={styles.roomsGrid}>
          {activeRooms.map((room) => (
            <div key={room.id} className={styles.roomCard}>
              <div className={styles.cardTop}>
                <div className={styles.cardHeader}>
                  <span className={styles.codeBadge}>{room.roomCode}</span>
                  <span className={styles.timerBadge}>
                    <Clock size={12} /> {formatTimer(room.secondsRemaining)}
                  </span>
                </div>

                <h3 className={styles.roomSubject}>{room.subjectName}</h3>
                <p className={styles.roomTopic}>{room.topic || 'Focus Study Session'}</p>

                <div className={styles.roomMetaRow}>
                  <div className={styles.metaItem}>
                    <Users size={13} />
                    <span>
                      {room.currentParticipantsCount} / {room.maxParticipants} participants
                    </span>
                  </div>
                  <div className={styles.metaItem}>
                    <Clock size={13} />
                    <span>{room.durationMinutes} mins</span>
                  </div>
                </div>
              </div>

              <div className={styles.cardFooter}>
                <div className={styles.hostInfo}>
                  <User size={13} />
                  <span>Host: {room.ownerName}</span>
                </div>
                <button
                  onClick={() => router.push(`/study-together/${room.roomCode}`)}
                  className={styles.btnJoinRoom}
                >
                  Join Room
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <div className={styles.connectionArt} aria-hidden="true">
            <span><User size={23} /></span>
            <span><Clock size={32} /></span>
            <span><User size={23} /></span>
          </div>
          <h3 className={styles.emptyTitle}>No active study rooms right now</h3>
          <p className={styles.emptyText}>
            Choose a timer, then share the room code. Your friends can join from the browser on their phone or laptop.
          </p>
          <button
            onClick={() => {
              setShowCreateModal(true);
              setErrorMessage('');
            }}
            className={styles.btnPrimary}
            style={{ marginTop: '0.25rem' }}
          >
            <Plus size={15} />
            Start a Study Room
          </button>
        </div>
      )}

      </section>

      {/* ── CREATE ROOM MODAL ── */}
      {showCreateModal && (
        <div className={styles.modalOverlay} onClick={() => setShowCreateModal(false)}>
          <div
            className={styles.modalBox}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-create-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={18} className="text-sky-500 dark:text-sky-400" />
                <h3 id="modal-create-title" className={styles.modalTitle}>
                  Create Study Room
                </h3>
              </div>
              <button
                className={styles.closeModalBtn}
                onClick={() => setShowCreateModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {errorMessage && (
              <div className={styles.modalError}>{errorMessage}</div>
            )}

            <form onSubmit={handleCreateRoom}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Select Subject</label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className={styles.formSelect}
                >
                  <option value="">-- Choose from your subjects or custom --</option>
                  {subjects?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {!selectedSubjectId && (
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Or Subject Name</label>
                  <input
                    type="text"
                    value={customSubjectName}
                    onChange={(e) => setCustomSubjectName(e.target.value)}
                    placeholder="e.g. Calculus II, Operating Systems"
                    className={styles.formInput}
                  />
                </div>
              )}

              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Topic or Chapter Goal</label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Chapter 4 Differential Equations, Midterm Prep"
                  className={styles.formInput}
                  required
                />
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Duration (Minutes)</label>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className={styles.formSelect}
                  >
                    <option value={25}>25 mins (Pomodoro)</option>
                    <option value={50}>50 mins (Standard)</option>
                    <option value={90}>90 mins (Deep Dive)</option>
                    <option value={120}>120 mins (Intense)</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Max Participants</label>
                  <select
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(Number(e.target.value))}
                    className={styles.formSelect}
                  >
                    <option value={2}>2 (Pair Study)</option>
                    <option value={4}>4 (Small Group)</option>
                    <option value={8}>8 (Group Session)</option>
                  </select>
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className={styles.btnSecondary}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createRoomMutation.isPending}
                  className={styles.btnPrimary}
                >
                  {createRoomMutation.isPending ? 'Creating...' : 'Launch Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── JOIN ROOM MODAL ── */}
      {showJoinModal && (
        <div className={styles.modalOverlay} onClick={() => setShowJoinModal(false)}>
          <div
            className={styles.modalBox}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-join-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <LogIn size={18} className="text-sky-500 dark:text-sky-400" />
                <h3 id="modal-join-title" className={styles.modalTitle}>
                  Join Study Room
                </h3>
              </div>
              <button
                className={styles.closeModalBtn}
                onClick={() => setShowJoinModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {errorMessage && (
              <div className={styles.modalError}>{errorMessage}</div>
            )}

            <form onSubmit={handleJoinRoom}>
              <div className={styles.formGroup}>
                <label htmlFor="room-invite" className={styles.formLabel}>Enter Room Code</label>
                <input id="room-invite"
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="e.g. MATH-7K42"
                  className={styles.formInput}
                  style={{
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                    fontWeight: 600,
                    fontSize: '1.05rem',
                  }}
                  required
                  autoFocus
                />
                <p className={styles.formHelpText}>
                  Paste the full code, including the dash, or a study room link.
                </p>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setShowJoinModal(false)}
                  className={styles.btnSecondary}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={joinRoomMutation.isPending || !joinCode.trim()}
                  className={styles.btnPrimary}
                >
                  {joinRoomMutation.isPending ? 'Joining...' : 'Enter Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
