'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { MaterialQuiz } from '@/types/api.types';
import { materialsApi } from '@/api/materials.api';
import {
  BrainCircuit,
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCw,
  Award,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface Props {
  materialId: string;
  materialTitle: string;
}

export default function MaterialQuizPanel({ materialId, materialTitle }: Props) {
  const [quiz, setQuiz] = useState<MaterialQuiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [difficulty, setDifficulty] = useState<'EASY' | 'MEDIUM' | 'HARD'>('MEDIUM');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedResult, setSubmittedResult] = useState<MaterialQuiz | null>(null);

  const loadQuiz = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const existing = await materialsApi.getQuiz(materialId, true);
      setQuiz(existing);
      setAnswers({});
      setSubmittedResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quiz right now.');
    } finally {
      setLoading(false);
    }
  }, [materialId]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const handleRegenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      const fresh = await materialsApi.generateQuiz(materialId, {
        questionCount,
        difficulty,
        forceRegenerate: true,
      });
      setQuiz(fresh);
      setAnswers({});
      setSubmittedResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to regenerate quiz.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    setSubmitting(true);
    setError('');
    try {
      const graded = await materialsApi.submitQuiz(materialId, quiz.id, answers);
      setSubmittedResult(graded);
      setQuiz(graded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit answers.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteQuiz = async () => {
    const target = submittedResult || quiz;
    if (!target) return;
    setError('');
    try {
      await materialsApi.deleteQuiz(materialId, target.id);
      setQuiz(null);
      setSubmittedResult(null);
      setAnswers({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete quiz.');
    }
  };

  const activeQuiz = submittedResult || quiz;
  const totalQuestions = activeQuiz?.questions?.length ?? 0;
  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter((q, idx) => answers[String(q.id)] !== undefined || answers[String(idx)] !== undefined).length
    : 0;
  const isGraded = Boolean(submittedResult);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
        <Loader2 size={28} className="animate-spin text-primary" />
        <p className="text-sm font-medium text-foreground">
          Building interactive quiz from &quot;{materialTitle}&quot;...
        </p>
        <p className="text-xs text-muted-foreground">
          Extracting key concepts &amp; generating conceptual questions
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Controls & Difficulty Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <BrainCircuit size={14} />
            Interactive Quiz
          </span>
          {activeQuiz?.lastScore != null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-600 dark:text-sky-300">
              <Award size={12} />
              Best / Last Score: {activeQuiz.lastScore}%
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Quiz difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as 'EASY' | 'MEDIUM' | 'HARD')}
            className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1 text-xs font-medium text-foreground"
          >
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
          <select
            aria-label="Question count"
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-2.5 py-1 text-xs font-medium text-foreground"
          >
            <option value={5}>5 Qs</option>
            <option value={8}>8 Qs</option>
            <option value={10}>10 Qs</option>
          </select>
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {generating ? <Loader2 size={12} className="animate-spin" /> : <RotateCw size={12} />}
            <span>{generating ? 'Generating...' : 'New Quiz'}</span>
          </button>
          {activeQuiz && (
            <button
              type="button"
              onClick={handleDeleteQuiz}
              aria-label="Delete quiz"
              title="Delete saved quiz"
              className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/20 cursor-pointer"
            >
              <Trash2 size={12} />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-medium text-red-500">
          {error}
        </div>
      )}

      {/* Score Banner after Submission */}
      {isGraded && submittedResult && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-sky-500/30 bg-sky-500/10 p-4">
          <div>
            <div className="text-sm font-bold text-foreground">
              Score: {submittedResult.lastScore ?? 0}% ({submittedResult.correctCount ?? 0} / {totalQuestions} correct)
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Review the explanations highlighted below or generate a fresh quiz for more practice.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setSubmittedResult(null);
            }}
            className="shrink-0 rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-primary/10 cursor-pointer"
          >
            Retry Same Quiz
          </button>
        </div>
      )}

      {/* Questions List */}
      {activeQuiz && activeQuiz.questions.length > 0 ? (
        <div className="flex flex-col gap-3">
          {activeQuiz.questions.map((q, qIndex) => {
            const key = String(q.id ?? qIndex);
            const selectedIdx = answers[key];
            return (
              <div
                key={key}
                className="rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-4 flex flex-col gap-2.5"
              >
                <div className="text-sm font-semibold text-foreground">
                  <span className="text-primary mr-1.5">Q{qIndex + 1}.</span>
                  {q.question}
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isPicked = selectedIdx === optIdx;
                    const isCorrectOption = q.correctOptionIndex === optIdx;
                    let optionClass =
                      'border-[var(--glass-border)] bg-[var(--glass-bg)] text-foreground hover:border-primary/50';
                    if (isGraded) {
                      if (isCorrectOption) {
                        optionClass =
                          'border-emerald-500/60 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-semibold';
                      } else if (isPicked) {
                        optionClass =
                          'border-red-500/60 bg-red-500/12 text-red-600 dark:text-red-300';
                      }
                    } else if (isPicked) {
                      optionClass =
                        'border-primary bg-sky-500/15 text-primary font-semibold';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={isGraded}
                        onClick={() => setAnswers((prev) => ({ ...prev, [key]: optIdx }))}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all ${optionClass} ${!isGraded ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <span>
                          <strong className="mr-2">{String.fromCharCode(65 + optIdx)}.</strong>
                          {opt}
                        </span>
                        {isGraded && isCorrectOption && (
                          <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                        )}
                        {isGraded && isPicked && !isCorrectOption && (
                          <XCircle size={14} className="shrink-0 text-red-500" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isGraded && q.explanation && (
                  <div className="mt-1 rounded-lg bg-sky-500/8 border border-sky-500/20 px-3 py-2 text-xs text-muted-foreground">
                    <span className="font-semibold text-primary mr-1">Explanation:</span>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}

          {!isGraded && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-muted-foreground">
                Answered {answeredCount} of {totalQuestions} questions
              </span>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || answeredCount === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#0891b2] px-4 py-2 text-xs font-semibold text-white shadow-md hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                <span>{submitting ? 'Grading...' : 'Submit & Check Score'}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-8 text-xs text-muted-foreground">
          No questions generated yet. Click &quot;New Quiz&quot; above to build one from this material.
        </div>
      )}
    </div>
  );
}
