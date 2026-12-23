'use client';

import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { roomBattleApi } from '@/api/features.api';
import { useMaterials } from '@/hooks/useMaterials';
import { Trophy, Swords, Loader2, CheckCircle2, Clock, Trash2 } from 'lucide-react';

interface Props {
  roomCode: string;
  defaultTopic?: string;
}

export default function RoomQuizBattlePanel({ roomCode, defaultTopic }: Props) {
  const { data: materials = [] } = useMaterials();
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
  const [customTopic, setCustomTopic] = useState<string>(defaultTopic || '');
  const [launching, setLaunching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [startedAtMs, setStartedAtMs] = useState<number>(Date.now());
  const [error, setError] = useState('');

  const { data: battle, refetch, isLoading } = useQuery({
    queryKey: ['room-quiz-battle', roomCode],
    queryFn: () => roomBattleApi.getBattle(roomCode),
    refetchInterval: 4000,
  });

  useEffect(() => {
    if (battle?.id) {
      setStartedAtMs(Date.now());
    }
  }, [battle?.id]);

  const handleLaunch = async () => {
    setLaunching(true);
    setError('');
    try {
      await roomBattleApi.launchBattle(roomCode, {
        materialId: selectedMaterialId || undefined,
        topic: customTopic.trim() || undefined,
      });
      setAnswers({});
      setStartedAtMs(Date.now());
      await refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to start Quiz Battle.');
    } finally {
      setLaunching(false);
    }
  };

  const handleSubmit = async () => {
    if (!battle) return;
    setSubmitting(true);
    setError('');
    const elapsedSec = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
    try {
      await roomBattleApi.submitBattle(roomCode, battle.id, answers, elapsedSec);
      await refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit battle answers.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBattle = async () => {
    if (!battle) return;
    setError('');
    try {
      await roomBattleApi.deleteBattle(roomCode, battle.id);
      setAnswers({});
      await refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to delete battle.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
      {/* Launch / New Battle Box */}
      <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3 space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <Swords size={14} />
          <span>Synchronized 5Q Room Battle</span>
        </div>

        <select
          aria-label="Choose material for battle"
          value={selectedMaterialId}
          onChange={(e) => setSelectedMaterialId(e.target.value)}
          className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1.5 text-xs text-foreground"
        >
          <option value="">Use Room Topic ({defaultTopic || 'General'})</option>
          {materials.map((m) => (
            <option key={m.id} value={m.id}>
              Material: {m.title || m.fileName}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={customTopic}
          onChange={(e) => setCustomTopic(e.target.value)}
          placeholder="Optional battle topic focus..."
          className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1.5 text-xs text-foreground"
        />

        <button
          type="button"
          onClick={handleLaunch}
          disabled={launching}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0284c7] to-[#0891b2] px-3 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50 cursor-pointer"
        >
          {launching ? <Loader2 size={13} className="animate-spin" /> : <Swords size={13} />}
          <span>{launching ? 'Generating 5 Questions...' : battle ? 'Start New Quiz Battle' : 'Launch 5Q Quiz Battle'}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-500">
          {error}
        </div>
      )}

      {/* Leaderboard */}
      {battle && (
        <div className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Trophy size={14} className="text-amber-500" />
              Live Leaderboard
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">
                {battle.leaderboard?.length || 0} finished
              </span>
              <button
                type="button"
                onClick={handleDeleteBattle}
                aria-label="Delete quiz battle"
                title="Delete battle"
                className="rounded-md p-1 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 size={12} />
              </button>
            </div>
          </div>

          {!battle.leaderboard?.length ? (
            <p className="text-xs text-muted-foreground">
              No scores submitted yet — finish first to claim Rank #1!
            </p>
          ) : (
            <div className="space-y-1.5">
              {battle.leaderboard.map((entry) => (
                <div
                  key={entry.studentId || `${entry.studentName}-${entry.rank}`}
                  className="flex items-center justify-between rounded-lg bg-[var(--glass-bg)] border border-[var(--glass-border)] px-2.5 py-1.5 text-xs"
                >
                  <span className="font-semibold text-foreground truncate">
                    #{entry.rank} {entry.studentName}
                  </span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="font-bold text-primary">{entry.scorePercent}%</span>
                    <span className="text-[10px] text-muted-foreground inline-flex items-center gap-0.5">
                      <Clock size={10} /> {entry.timeTakenSeconds}s
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Active Questions */}
      {isLoading ? (
        <div className="flex justify-center py-6">
          <Loader2 size={20} className="animate-spin text-primary" />
        </div>
      ) : battle && battle.questions?.length > 0 ? (
        <div className="space-y-3">
          <div className="text-xs font-semibold text-foreground">
            Topic: <span className="text-primary">{battle.topic}</span>
            {battle.hasSubmitted && battle.myScorePercent != null && (
              <span className="ml-2 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-300">
                Your Score: {battle.myScorePercent}%
              </span>
            )}
          </div>

          {battle.questions.map((q, qIdx) => {
            const key = String(q.id ?? qIdx);
            const picked = answers[key];
            return (
              <div
                key={key}
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3 space-y-2"
              >
                <div className="text-xs font-semibold text-foreground">
                  {qIdx + 1}. {q.question}
                </div>
                <div className="space-y-1.5">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = picked === optIdx;
                    const showRight = battle.hasSubmitted && q.correctOptionIndex === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={Boolean(battle.hasSubmitted)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [key]: optIdx }))}
                        className={`w-full text-left rounded-lg border px-2.5 py-1.5 text-[11px] flex items-center justify-between gap-2 transition-all ${
                          showRight
                            ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                            : isPicked
                            ? 'border-primary bg-sky-500/15 text-primary font-semibold'
                            : 'border-[var(--glass-border)] bg-[var(--glass-bg)] text-foreground'
                        } ${battle.hasSubmitted ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <span>{String.fromCharCode(65 + optIdx)}. {opt}</span>
                        {showRight && <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {!battle.hasSubmitted && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || Object.keys(answers).length === 0}
              className="w-full rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting Score...' : 'Submit Battle Answers'}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
