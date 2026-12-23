'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { mockExamApi } from '@/api/features.api';
import { useExams } from '@/hooks/useExams';
import { useSubjects } from '@/hooks/useSubjects';
import { MockExam } from '@/types/api.types';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  FileCheck2,
  Clock,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Award,
  ArrowLeft,
  Pencil,
  Trash2,
} from 'lucide-react';

export default function MockExamsPage() {
  const qc = useQueryClient();
  const { data: exams = [] } = useExams();
  const { data: subjects = [] } = useSubjects();
  const { data: mockExams = [] } = useQuery({
    queryKey: ['mock-exams'],
    queryFn: mockExamApi.list,
  });

  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [questionCount, setQuestionCount] = useState(10);
  const [customSyllabus, setCustomSyllabus] = useState('');
  const [generating, setGenerating] = useState(false);

  const [activePaper, setActivePaper] = useState<MockExam | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [editingPaperId, setEditingPaperId] = useState<string | null>(null);
  const [editPaperTitle, setEditPaperTitle] = useState('');

  const handleRenamePaper = async (paperId: string) => {
    if (!editPaperTitle.trim()) return;
    await mockExamApi.update(paperId, { title: editPaperTitle.trim() });
    setEditingPaperId(null);
    await qc.invalidateQueries({ queryKey: ['mock-exams'] });
  };

  const handleDeletePaper = async (paperId: string) => {
    await mockExamApi.remove(paperId);
    if (activePaper?.id === paperId) {
      setActivePaper(null);
    }
    await qc.invalidateQueries({ queryKey: ['mock-exams'] });
  };

  useEffect(() => {
    if (!activePaper || activePaper.status === 'COMPLETED' || secondsLeft <= 0) return;
    const id = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [activePaper, secondsLeft]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const paper = await mockExamApi.generate({
        examId: selectedExamId || undefined,
        subjectId: selectedSubjectId || undefined,
        durationMinutes,
        questionCount,
        syllabusTopics: customSyllabus.trim() || undefined,
      });
      setActivePaper(paper);
      setAnswers({});
      setSecondsLeft((paper.durationMinutes || 30) * 60);
      setStartedAtMs(Date.now());
      qc.invalidateQueries({ queryKey: ['mock-exams'] });
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!activePaper) return;
    setSubmitting(true);
    try {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
      const graded = await mockExamApi.submit(activePaper.id, answers, elapsed);
      setActivePaper(graded);
      qc.invalidateQueries({ queryKey: ['mock-exams'] });
    } finally {
      setSubmitting(false);
    }
  };

  if (activePaper) {
    const isCompleted = activePaper.status === 'COMPLETED';
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const ss = String(secondsLeft % 60).padStart(2, '0');

    return (
      <div className="mx-auto max-w-5xl space-y-6 pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActivePaper(null)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline cursor-pointer"
          >
            <ArrowLeft size={15} /> Back to Simulator Setup
          </button>
          {!isCompleted ? (
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/40 bg-sky-500/12 px-4 py-1.5 text-sm font-bold text-primary tabular-nums">
              <Clock size={15} />
              <span>{mm}:{ss} remaining</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-4 py-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              <Award size={16} />
              <span>Final Score: {activePaper.scorePercent}% ({activePaper.earnedMarks}/{activePaper.totalMarks} marks)</span>
            </div>
          )}
        </div>

        <Card className="p-5 space-y-2">
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-foreground">
            {activePaper.title}
          </h1>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <span>{activePaper.questions.length} Questions</span>
            <span>• {activePaper.totalMarks} Total Marks</span>
            <span>• {activePaper.durationMinutes} min limit</span>
          </div>
          {activePaper.diagnosisSummary && (
            <div className="mt-2 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs font-medium text-foreground">
              {activePaper.diagnosisSummary}
            </div>
          )}
        </Card>

        {/* Section Breakdown + Weak-Topic Diagnosis */}
        {isCompleted && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-foreground">Section Breakdown</h2>
              {(activePaper.sectionBreakdown ?? []).map((sec) => (
                <div key={sec.section} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-foreground">{sec.section}</span>
                    <span className="text-primary">{sec.earnedMarks}/{sec.maxMarks} ({sec.accuracyPercent}%)</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${sec.accuracyPercent}%` }} />
                  </div>
                </div>
              ))}
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-foreground flex items-center gap-1.5">
                <AlertCircle size={16} className="text-amber-500" />
                <span>Weak-Topic Diagnosis</span>
              </h2>
              {!activePaper.weakTopics?.length ? (
                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                  Zero weak areas detected — great syllabus mastery!
                </p>
              ) : (
                <div className="space-y-2">
                  {activePaper.weakTopics.map((wt) => (
                    <div key={wt.topic} className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
                      <div className="flex justify-between font-semibold text-foreground">
                        <span>{wt.topic}</span>
                        <span className="text-amber-600 dark:text-amber-300">{wt.accuracyPercent}% accuracy</span>
                      </div>
                      <p className="text-muted-foreground mt-1">{wt.recommendation}</p>
                      <Link
                        href={`/chat?prompt=${encodeURIComponent(`Teach me ${wt.topic} with worked examples and YouTube videos`)}`}
                        className="inline-block mt-1.5 text-primary font-semibold hover:underline"
                      >
                        Practice in AI Tutor →
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}

        {/* Questions */}
        <div className="space-y-4">
          {activePaper.questions.map((q, idx) => {
            const key = String(q.id ?? idx);
            const picked = isCompleted ? activePaper.submittedAnswers?.[key] : answers[key];
            return (
              <Card key={key} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-sky-500/12 px-2.5 py-0.5 text-primary">{q.section}</span>
                  <span className="text-muted-foreground">{q.topic} • {q.marks} marks • {q.difficulty}</span>
                </div>
                <div className="text-sm font-semibold text-foreground">
                  Q{idx + 1}. {q.question}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {q.options.map((opt, oIdx) => {
                    const isPicked = picked === oIdx;
                    const isCorrect = q.correctOptionIndex === oIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={isCompleted}
                        onClick={() => setAnswers((p) => ({ ...p, [key]: oIdx }))}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                          isCompleted
                            ? isCorrect
                              ? 'border-emerald-500/60 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold'
                              : isPicked
                              ? 'border-red-500/60 bg-red-500/12 text-red-600 dark:text-red-300'
                              : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-muted-foreground'
                            : isPicked
                            ? 'border-primary bg-sky-500/15 text-primary font-semibold'
                            : 'border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] text-foreground hover:border-primary/40'
                        } ${isCompleted ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <span><strong>{String.fromCharCode(65 + oIdx)}.</strong> {opt}</span>
                        {isCompleted && isCorrect && <CheckCircle2 size={14} className="text-emerald-500" />}
                        {isCompleted && isPicked && !isCorrect && <XCircle size={14} className="text-red-500" />}
                      </button>
                    );
                  })}
                </div>
                {isCompleted && q.explanation && (
                  <div className="rounded-lg bg-sky-500/8 px-3 py-2 text-xs text-muted-foreground">
                    <strong className="text-primary mr-1">Solution:</strong>{q.explanation}
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {!isCompleted && (
          <div className="flex justify-end">
            <Button size="lg" loading={submitting} onClick={handleSubmit}>
              <Sparkles size={16} />
              <span>Submit Mock Exam Paper</span>
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/12 px-3 py-1 text-xs font-semibold text-primary mb-2">
          <FileCheck2 size={13} />
          <span>Timed Practice Exam Simulator</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
          Mock Exam Paper Simulator
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Generate multi-section, syllabus-weighted timed practice exams with instant section breakdown and weak-topic diagnosis.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Link Upcoming Exam</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              aria-label="Select exam"
              className="w-full h-10 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 text-sm text-foreground"
            >
              <option value="">Custom Practice Paper</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>{ex.examName || ex.subject?.name || 'Exam'} ({ex.examDate})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Subject</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              aria-label="Select subject"
              className="w-full h-10 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 text-sm text-foreground"
            >
              <option value="">All / Auto-detect</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1.5">Paper Length</label>
            <div className="flex gap-2">
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                aria-label="Questions"
                className="flex-1 h-10 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2 text-sm text-foreground"
              >
                <option value={6}>6 Qs</option>
                <option value={10}>10 Qs</option>
                <option value={15}>15 Qs</option>
                <option value={20}>20 Qs</option>
              </select>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                aria-label="Duration"
                className="flex-1 h-10 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-2 text-sm text-foreground"
              >
                <option value={15}>15 min</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>60 min</option>
              </select>
            </div>
          </div>

          <Button type="submit" loading={generating} className="h-10">
            <Sparkles size={15} />
            <span>Generate Mock Exam</span>
          </Button>

          <div className="md:col-span-2 lg:col-span-4">
            <input
              type="text"
              value={customSyllabus}
              onChange={(e) => setCustomSyllabus(e.target.value)}
              placeholder="Optional syllabus topics (e.g., B-Trees, Indexing, Normalization, Transactions)..."
              className="w-full h-10 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 text-sm text-foreground"
            />
          </div>
        </form>
      </Card>

      {/* Previous Mock Exams */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-foreground">Your Practice Papers</h2>
        {!mockExams.length ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Generate your first timed mock exam paper above to benchmark readiness.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mockExams.map((paper) => (
              <Card key={paper.id} interactive className="p-4 flex flex-col gap-3">
                {editingPaperId === paper.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editPaperTitle}
                      onChange={(e) => setEditPaperTitle(e.target.value)}
                      aria-label="Edit mock exam title"
                      className="flex-1 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1.5 text-xs text-foreground"
                    />
                    <Button size="sm" onClick={() => handleRenamePaper(paper.id)}>
                      Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingPaperId(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground truncate">{paper.title}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {paper.questions?.length ?? 0} Qs • {paper.durationMinutes}m •{' '}
                        {paper.status === 'COMPLETED'
                          ? `Score: ${paper.scorePercent}%`
                          : 'Ready to take'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPaperId(paper.id);
                          setEditPaperTitle(paper.title);
                        }}
                        aria-label={`Rename ${paper.title}`}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePaper(paper.id)}
                        aria-label={`Delete ${paper.title}`}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                      <Button size="sm" variant={paper.status === 'COMPLETED' ? 'outline' : 'default'} onClick={() => {
                        setActivePaper(paper);
                        setSecondsLeft((paper.durationMinutes || 30) * 60);
                        setStartedAtMs(Date.now());
                        setAnswers({});
                      }}>
                        {paper.status === 'COMPLETED' ? 'Review Paper' : 'Start Exam'}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
