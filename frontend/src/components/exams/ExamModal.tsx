'use client';

import { dayKey } from '@/utils/dateHelpers';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SlideOver } from '@/components/modals/SlideOver';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { useCreateExam } from '@/hooks/useExams';
import { Exam } from '@/types/api.types';
import { examsApi } from '@/api/exams.api';
import { useQueryClient } from '@tanstack/react-query';
import { useSubjects } from '@/hooks/useSubjects';
import { QK } from '@/constants/queryKeys';

import { useToast } from '@/components/ui/ToastProvider';

const examSchema = z.object({
  subjectId: z.string().min(1, 'Please select a subject'),
  examName: z.string().min(1, 'Exam name is required').max(100, 'Max 100 characters'),
  examDate: z.string().min(1, 'Date is required'),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  notes: z.string().max(200, 'Max 200 characters').optional(),
});

type ExamFormData = z.infer<typeof examSchema>;

const DIFFICULTIES = [
  { value: 'easy', label: 'Easy', color: 'text-green-600 border-green-500/30 bg-green-500/10' },
  { value: 'medium', label: 'Medium', color: 'text-amber-600 border-amber-500/30 bg-amber-500/10' },
  { value: 'hard', label: 'Hard', color: 'text-destructive border-destructive/30 bg-destructive/10' },
] as const;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editExam?: Exam | null;
  initialSubjectId?: string;
}

export function ExamModal({ isOpen, onClose, editExam, initialSubjectId }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const isEditing = Boolean(editExam && editExam.id);
  const { data: subjects = [] } = useSubjects();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { register, handleSubmit, setValue, control, reset, formState: { errors, isSubmitting } } = useForm<ExamFormData>({
    resolver: zodResolver(examSchema),
    defaultValues: {
      subjectId: '',
      examName: '',
      examDate: '',
      difficulty: 'medium',
      notes: '',
    },
  });

  const selectedDifficulty = useWatch({ control, name: 'difficulty' });

  useEffect(() => {
    setSubmitError(null);
    if (editExam && editExam.id) {
      reset({
        subjectId: editExam.subjectId || initialSubjectId || '',
        examName: editExam.examName || '',
        examDate: editExam.examDate ? editExam.examDate.split('T')[0] : '',
        difficulty: editExam.difficulty || 'medium',
        notes: editExam.notes || '',
      });
    } else {
      reset({
        subjectId: initialSubjectId || editExam?.subjectId || '',
        examName: editExam?.examName || '',
        examDate: editExam?.examDate ? editExam.examDate.split('T')[0] : '',
        difficulty: editExam?.difficulty || 'medium',
        notes: editExam?.notes || '',
      });
    }
  }, [editExam, initialSubjectId, reset, isOpen]);

  const { mutateAsync: createExam } = useCreateExam();

  const onSubmit = async (data: ExamFormData) => {
    setSubmitError(null);
    try {
      if (isEditing && editExam?.id) {
        await examsApi.update(editExam.id, data);
        qc.invalidateQueries({ queryKey: QK.exams });
        qc.invalidateQueries({ queryKey: QK.examsAll });
        qc.invalidateQueries({ queryKey: QK.subjects });
        toast.success(`Exam "${data.examName}" updated successfully!`);
      } else {
        await createExam(data);
        toast.success(`Exam "${data.examName}" added to schedule!`);
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save exam. Please try again.';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <SlideOver isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Exam' : 'Add New Exam'}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Subject</label>
          <select
            {...register('subjectId')}
            className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm text-foreground focus:ring-2 focus:ring-primary outline-none"
          >
            <option value="">Select a subject...</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.name}</option>
            ))}
          </select>
          {errors.subjectId && <p className="text-destructive text-xs mt-1">{errors.subjectId.message}</p>}
        </div>

        <AppInput
          label="Exam Name"
          placeholder="e.g. Final Exam, Quiz 1..."
          error={errors.examName?.message}
          {...register('examName')}
        />

        <AppInput
          label="Exam Date"
          type="date"
          min={dayKey(new Date())}
          error={errors.examDate?.message}
          {...register('examDate')}
        />

        <div>
          <label className="block text-sm font-medium text-foreground mb-2">Difficulty</label>
          <div className="flex gap-3">
            {DIFFICULTIES.map((d) => (
              <button
                key={d.value}
                type="button"
                onClick={() => setValue('difficulty', d.value)}
                className={`flex-1 py-2 rounded-lg border text-sm font-semibold transition-all ${
                  selectedDifficulty === d.value ? d.color : 'border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Notes (optional)</label>
          <textarea
            {...register('notes')}
            rows={3}
            placeholder="e.g. Chapters 1–5, focus on thermodynamics..."
            className="w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm text-foreground focus:ring-2 focus:ring-primary outline-none resize-none"
          />
          {errors.notes && <p className="text-destructive text-xs mt-1">{errors.notes.message}</p>}
        </div>

        {submitError && (
          <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm" role="alert">
            {submitError}
          </div>
        )}

        <div className="pt-4 flex gap-3">
          <AppButton type="button" variant="outline" className="flex-1" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" className="flex-1" loading={isSubmitting} disabled={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Add Exam'}
          </AppButton>
        </div>
      </form>
    </SlideOver>
  );
}
