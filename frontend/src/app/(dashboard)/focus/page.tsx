'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { focusApi } from '@/api/features.api';
import { useSubjects } from '@/hooks/useSubjects';
import {
  SOUNDSCAPE_PRESETS,
  SoundscapeType,
  playAmbientSoundscape,
  stopAmbientSoundscape,
  setSoundscapeVolume,
} from '@/utils/ambientSoundscapes';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  Coffee,
  AlertTriangle,
  Volume2,
  Flame,
  CheckCircle2,
  Sparkles,
  Pencil,
  Trash2,
} from 'lucide-react';

export default function FocusPage() {
  const qc = useQueryClient();
  const { data: subjects = [] } = useSubjects();
  const { data: analytics } = useQuery({
    queryKey: ['focus-analytics'],
    queryFn: focusApi.getAnalytics,
  });

  const [mode, setMode] = useState<'POMODORO' | 'DEEP_WORK' | 'BREAK'>('POMODORO');
  const [focusMins, setFocusMins] = useState(25);
  const [breakMins, setBreakMins] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [distractions, setDistractions] = useState(0);
  const [subjectId, setSubjectId] = useState('');
  const [topic, setTopic] = useState('');
  const [soundscape, setSoundscape] = useState<SoundscapeType>('brown_noise');
  const [volume, setVolume] = useState(0.45);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState('');
  const [editingSessId, setEditingSessId] = useState<string | null>(null);
  const [editSessTopic, setEditSessTopic] = useState('');
  const [editSessMins, setEditSessMins] = useState(25);
  const completedRef = useRef(false);

  const handleSaveSessEdit = async (sessionId: string) => {
    if (!editSessTopic.trim()) return;
    await focusApi.updateSession(sessionId, {
      topic: editSessTopic.trim(),
      focusMinutes: editSessMins,
    });
    setEditingSessId(null);
    await qc.invalidateQueries({ queryKey: ['focus-analytics'] });
  };

  const handleDeleteSess = async (sessionId: string) => {
    await focusApi.deleteSession(sessionId);
    await qc.invalidateQueries({ queryKey: ['focus-analytics'] });
  };

  const selectPreset = (nextMode: 'POMODORO' | 'DEEP_WORK' | 'BREAK', fMins: number, bMins: number) => {
    setRunning(false);
    stopAmbientSoundscape();
    completedRef.current = false;
    setMode(nextMode);
    if (nextMode === 'BREAK') {
      setSecondsLeft(bMins * 60);
    } else {
      setFocusMins(fMins);
      setBreakMins(bMins);
      setSecondsLeft(fMins * 60);
    }
  };

  useEffect(() => {
    if (!running) {
      stopAmbientSoundscape();
      return;
    }
    if (soundscape !== 'off') {
      playAmbientSoundscape(soundscape, volume);
    }
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          stopAmbientSoundscape();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, soundscape, volume]);

  useEffect(() => {
    return () => stopAmbientSoundscape();
  }, []);

  const handleSoundChange = (next: SoundscapeType) => {
    setSoundscape(next);
    if (running) {
      if (next === 'off') stopAmbientSoundscape();
      else playAmbientSoundscape(next, volume);
    }
  };

  const handleCompleteAndLog = async () => {
    setSaving(true);
    setBanner('');
    try {
      const elapsedMins =
        mode === 'BREAK'
          ? 0
          : Math.max(1, Math.round((focusMins * 60 - secondsLeft) / 60) || focusMins);
      await focusApi.logSession({
        subjectId: subjectId || undefined,
        topic: topic.trim() || (mode === 'BREAK' ? 'Mindful Break' : 'Pomodoro Deep Work'),
        mode,
        focusMinutes: elapsedMins,
        breakMinutes: mode === 'BREAK' ? breakMins : 0,
        completedBlocks: 1,
        distractionCount: distractions,
        soundscape,
        completed: true,
      });
      await qc.invalidateQueries({ queryKey: ['focus-analytics'] });
      setBanner(`Logged ${elapsedMins}m focus session cleanly and synced with your study streak.`);
      setDistractions(0);
    } finally {
      setSaving(false);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-semibold text-primary mb-2">
          <Timer size={13} />
          <span>Smart Pomodoro &amp; Break Studio</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
          Deep Focus &amp; Break Analytics
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Run timed focus/break cycles with built-in brown noise &amp; rain soundscapes, distraction logging, and streak sync.
        </p>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-muted-foreground font-medium">Today Focus</div>
          <div className="text-2xl font-bold text-foreground mt-1">{analytics?.todayFocusMinutes ?? 0}m</div>
          <div className="text-[11px] text-primary mt-0.5">{analytics?.weekFocusMinutes ?? 0}m this week</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground font-medium">Completed Blocks</div>
          <div className="text-2xl font-bold text-foreground mt-1">{analytics?.completedBlocks ?? 0}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{analytics?.totalBreakMinutes ?? 0}m breaks</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground font-medium">Focus Efficiency</div>
          <div className="text-2xl font-bold text-primary mt-1">{analytics?.focusEfficiencyScore ?? 100}%</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">{analytics?.totalDistractions ?? 0} logged interrupts</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            <Flame size={13} className="text-amber-500" /> Active Streak
          </div>
          <div className="text-2xl font-bold text-foreground mt-1">{analytics?.currentStreak ?? 0} days</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Fav: {analytics?.favoriteSoundscape || 'brown_noise'}</div>
        </Card>
      </div>

      {banner && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{banner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Timer Card */}
        <Card className="lg:col-span-2 p-6 space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => selectPreset('POMODORO', 25, 5)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold border cursor-pointer ${
                mode === 'POMODORO'
                  ? 'bg-primary text-white border-primary'
                  : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-foreground'
              }`}
            >
              Pomodoro (25m / 5m)
            </button>
            <button
              type="button"
              onClick={() => selectPreset('DEEP_WORK', 50, 10)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold border cursor-pointer ${
                mode === 'DEEP_WORK'
                  ? 'bg-primary text-white border-primary'
                  : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-foreground'
              }`}
            >
              Deep Block (50m / 10m)
            </button>
            <button
              type="button"
              onClick={() => selectPreset('BREAK', focusMins, breakMins)}
              className={`inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold border cursor-pointer ${
                mode === 'BREAK'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-foreground'
              }`}
            >
              <Coffee size={13} />
              Break ({breakMins}m)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              aria-label="Subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-sm text-foreground"
            >
              <option value="">General Study Session</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What topic are you focusing on?"
              className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div className="py-6 text-center space-y-4">
            <div className="font-display text-6xl sm:text-7xl font-bold tracking-tight tabular-nums text-foreground">
              {mm}:{ss}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => setRunning((r) => !r)} size="lg" className="min-w-[140px]">
                {running ? <Pause size={17} /> : <Play size={17} />}
                <span>{running ? 'Pause' : 'Start Focus'}</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => selectPreset(mode, focusMins, breakMins)}
              >
                <RotateCcw size={15} />
                <span>Reset</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => setDistractions((d) => d + 1)}
              >
                <AlertTriangle size={15} className="text-amber-500" />
                <span>Distraction ({distractions})</span>
              </Button>
              <Button
                variant="secondary"
                loading={saving}
                onClick={handleCompleteAndLog}
              >
                <Sparkles size={15} />
                <span>Complete &amp; Sync Block</span>
              </Button>
            </div>
          </div>
        </Card>

        {/* Soundscapes & Recent Log */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-foreground flex items-center gap-2">
              <Volume2 size={16} className="text-primary" />
              <span>Ambient Soundscapes</span>
            </h2>
            <span className="text-xs text-muted-foreground">{Math.round(volume * 100)}%</span>
          </div>

          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            aria-label="Soundscape volume"
            value={volume}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setVolume(v);
              setSoundscapeVolume(v);
            }}
            className="w-full accent-indigo-600"
          />

          <div className="space-y-2">
            {SOUNDSCAPE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSoundChange(preset.id)}
                className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                  soundscape === preset.id
                    ? 'border-primary bg-sky-500/14 text-primary font-semibold'
                    : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-foreground'
                }`}
              >
                <span>{preset.emoji} {preset.name}</span>
                {soundscape === preset.id && <CheckCircle2 size={13} />}
              </button>
            ))}
          </div>

          {(analytics?.recentSessions?.length ?? 0) > 0 && (
            <div className="pt-3 border-t border-[var(--glass-border)] space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">Recent Sessions</div>
              {analytics!.recentSessions.slice(0, 6).map((sess) => (
                <div key={sess.id} className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2.5 py-2 text-xs space-y-1.5">
                  {editingSessId === sess.id ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        value={editSessTopic}
                        onChange={(e) => setEditSessTopic(e.target.value)}
                        aria-label="Edit session topic"
                        className="flex-1 min-w-[110px] rounded-md border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2 py-1 text-xs text-foreground"
                      />
                      <input
                        type="number"
                        min={1}
                        max={240}
                        value={editSessMins}
                        onChange={(e) => setEditSessMins(Number(e.target.value) || 25)}
                        aria-label="Edit focus minutes"
                        className="w-14 rounded-md border border-[var(--glass-border)] bg-[var(--glass-bg)] px-1.5 py-1 text-xs text-foreground"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveSessEdit(sess.id)}
                        className="rounded-md bg-primary px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSessId(null)}
                        className="rounded-md border border-[var(--glass-border)] px-2 py-1 text-[11px] text-muted-foreground cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-foreground pr-1">{sess.topic}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-primary font-semibold">{sess.focusMinutes}m</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSessId(sess.id);
                            setEditSessTopic(sess.topic || '');
                            setEditSessMins(sess.focusMinutes || 25);
                          }}
                          aria-label={`Edit focus session ${sess.topic}`}
                          className="p-1 text-muted-foreground hover:text-primary cursor-pointer"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSess(sess.id)}
                          aria-label={`Delete focus session ${sess.topic}`}
                          className="p-1 text-muted-foreground hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
