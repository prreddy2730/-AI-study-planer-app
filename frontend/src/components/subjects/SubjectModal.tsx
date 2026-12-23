'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpen, Check } from 'lucide-react';
import styles from './subjectEditor.module.css';
import { SlideOver } from '@/components/modals/SlideOver';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { useCreateSubject } from '@/hooks/useSubjects';
import { Subject } from '@/types/api.types';
import { subjectsApi } from '@/api/subjects.api';
import { useQueryClient } from '@tanstack/react-query';
import { QK } from '@/constants/queryKeys';

import { useToast } from '@/components/ui/ToastProvider';

const SUBJECT_COLORS = [
  '#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b',
  '#ef4444', '#ec4899', '#6366f1', '#14b8a6', '#f97316',
];

const difficultyLabels = ['Very easy', 'Comfortable', 'Moderate', 'Challenging', 'Very hard'];
const colorNames = ['Blue','Violet','Cyan','Green','Amber','Red','Pink','Indigo','Teal','Orange'];

const subjectSchema = z.object({
  name: z.string().trim().min(1, 'Subject name is required').max(50, 'Max 50 characters'),
  color: z.string().optional(),
  difficultyLevel: z.number().int().min(1).max(5),
  targetHours: z.number().int('Use whole hours').min(0, 'Target hours must be at least 0').max(100, 'Max 100 hours').optional(),
  syllabus: z.string().max(10000, 'Max 10,000 characters').optional(),
});

type SubjectFormData = z.infer<typeof subjectSchema>;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editSubject?: Subject | null;
}

export function SubjectModal({ isOpen, onClose, editSubject }: Props) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const isEditing = Boolean(editSubject && editSubject.id);
  const [formError, setFormError] = React.useState<string | null>(null);

  const { register, handleSubmit, setValue, control, reset, formState: { errors, isSubmitting } } = useForm<SubjectFormData>({
    resolver: zodResolver(subjectSchema),
    defaultValues: { difficultyLevel: 3, name: '', color: SUBJECT_COLORS[0], targetHours: undefined, syllabus: '' },
  });

  const [name,hours,difficulty] = useWatch({ control, name: ['name','targetHours','difficultyLevel'] });
  const selectedColor = useWatch({ control, name: 'color' });

  useEffect(() => {
    setFormError(null);
    reset({
      name: editSubject?.name || '',
      color: editSubject?.color || SUBJECT_COLORS[0],
      targetHours: editSubject?.targetHours ?? undefined,
      difficultyLevel: editSubject?.difficultyLevel ?? 3,
      syllabus: editSubject?.syllabus || '',
    });
  }, [editSubject, reset, isOpen]);

  const { mutateAsync: createSubject } = useCreateSubject();

  const onSubmit = async (data: SubjectFormData) => {
    setFormError(null);
    const duplicate = qc.getQueryData<Subject[]>(QK.subjects)?.some(s =>
      s.id !== editSubject?.id && s.name.trim().toLowerCase() === data.name.toLowerCase());
    if (duplicate) {
      setFormError('You already have a subject with this name.');
      return;
    }
    try {
      if (isEditing && editSubject?.id) {
        const clearTargetHours = editSubject.targetHours != null && data.targetHours === undefined;
        await subjectsApi.update(editSubject.id, { ...data, clearTargetHours });
        qc.invalidateQueries({ queryKey: QK.subjects });
        toast.success(`Subject "${data.name}" updated successfully!`);
      } else {
        await createSubject(data);
        toast.success(`Subject "${data.name}" created successfully!`);
      }
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save subject. Please try again.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <SlideOver isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Subject' : 'Add New Subject'}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className={styles.form}>
        <div className={styles.preview} style={{ '--tone': selectedColor } as React.CSSProperties}>
          <div aria-hidden className={styles.book}><BookOpen size={25} /></div>
          <div className={styles.details}>
            <strong>{name?.trim() || 'Your subject'}</strong>
            <span>{difficultyLabels[(difficulty ?? 3) - 1]} · {hours ? hours + ' hours per week' : 'No hour goal'}</span>
          </div>
        </div>
        <AppInput
          label="Subject Name"
          placeholder="e.g. Mathematics, Physics..."
          maxLength={50}
          error={errors.name?.message}
          {...register('name')}
        />

        <div>
          <label htmlFor="subject-syllabus" className="block text-sm font-medium text-foreground mb-1">
            Syllabus / Topics (optional)
          </label>
          <textarea
            id="subject-syllabus"
            rows={3}
            placeholder="Paste chapters or topics (comma or line separated, e.g., Arrays, Trees, Graphs). Leave blank so AI generates & divides topics automatically."
            className="w-full rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            {...register('syllabus')}
          />
        </div>

        <fieldset>
          <legend>Colour</legend>
          <div className={styles.palette}>
            {SUBJECT_COLORS.map((color, index) => (
              <button key={color} type="button" aria-pressed={selectedColor === color}
                aria-label={colorNames[index]} title={colorNames[index]}
                onClick={() => setValue('color', color, {shouldDirty:true})}
                style={{ '--tone': color } as React.CSSProperties}>
                {selectedColor === color && <Check size={17} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Difficulty</legend>
          <div className={styles.levels}>
            {difficultyLabels.map((title, i) => (
              <button type="button" key={title} aria-pressed={difficulty === i+1} title={title}
                aria-label={title} onClick={() => setValue('difficultyLevel', i+1, {shouldDirty:true})}>
                {i+1}
              </button>
            ))}
          </div>
          <div className={styles.scale}><span>Easy</span><strong>{difficultyLabels[(difficulty ?? 3)-1]}</strong><span>Hard</span></div>
        </fieldset>

        <div>
          <label htmlFor="subject-hours">Target Hours (optional)</label>
          <div className={styles.goal}>
            <input id="subject-hours" type="number" inputMode="numeric" min={0} max={100} step={1}
              placeholder="e.g. 40" aria-invalid={!!errors.targetHours}
              aria-describedby="subject-hours-help"
              {...register('targetHours', {setValueAs: v => v === '' || v == null ? undefined : Number(v)})} />
            <span>hours</span>
          </div>
          <div className={styles.quick}>
            {[10,20,40,60].map(n => <button type="button" key={n} aria-pressed={hours === n}
              onClick={() => setValue('targetHours', n, {shouldValidate:true,shouldDirty:true})}>{n}h</button>)}
            <button type="button" disabled={hours == null}
              onClick={() => setValue('targetHours', undefined, {shouldValidate:true,shouldDirty:true})}>Clear</button>
          </div>
          <input type="range" aria-label="Adjust weekly hours" min="0" max="100" step="1"
            value={hours??0} style={{width:'100%',accentColor:'var(--color-primary)',height:26}}
            onChange={e=>setValue('targetHours',Number(e.target.value),{shouldValidate:true,shouldDirty:true})}/>
          <p id="subject-hours-help" role={errors.targetHours ? 'alert' : undefined} className={errors.targetHours ? 'text-destructive' : 'text-muted-foreground'}>
            {errors.targetHours?.message || 'Set a weekly goal of up to 100 hours, or leave it open.'}
          </p>
        </div>

        {formError && <div className="p-3 bg-destructive/10 rounded-lg text-destructive text-sm" role="alert">{formError}</div>}
        <div className={styles.actions}>
          <AppButton type="button" variant="outline" className="flex-1" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </AppButton>
          <AppButton type="submit" className="flex-1" loading={isSubmitting} disabled={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Subject'}
          </AppButton>
        </div>
      </form>
    </SlideOver>
  );
}
