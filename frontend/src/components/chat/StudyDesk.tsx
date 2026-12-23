'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, BookOpen, CalendarDays, FileText, Paperclip, Search } from 'lucide-react';
import { useSubjects } from '@/hooks/useSubjects';
import { useMaterials } from '@/hooks/useMaterials';
import { useExams } from '@/hooks/useExams';
import { timetableApi } from '@/api/timetable.api';
import { QK } from '@/constants/queryKeys';
import { weekAhead } from '@/components/dashboard/WeekAhead';
import { resolveSubjectName } from '@/utils/dashboardStats';
import type { AttachedMaterial } from '@/hooks/useChat';
import styles from './StudyDesk.module.css';

const sections = ['Your week', 'Saved notes', 'Subjects'] as const;
type Section = (typeof sections)[number];
type Item = {
  id: string;
  title: string;
  detail: string;
  draft: string;
  file?: AttachedMaterial;
  unavailable?: boolean;
};
type Props = { onChoose: (draft: string, file?: AttachedMaterial) => void; attachedId?: string };

function StudyActivity({days}: {days: ReturnType<typeof weekAhead>}) {
  const slots = days.flatMap(day => day.sessions);
  if (!slots.length) return null;
  const completed = slots.filter(slot => slot.isCompleted || slot.status === 'completed');
  const measures = [
    {label: 'sessions', done: completed.length, total: slots.length, color: 'var(--color-primary)'},
    {label: 'minutes', done: days.reduce((n, day) => n + day.done, 0), total: days.reduce((n, day) => n + day.minutes, 0), color: '#4796e3'},
    {label: 'subjects', done: new Set(completed.map(resolveSubjectName)).size, total: new Set(slots.map(resolveSubjectName)).size, color: '#9177c7'},
  ];

  return (
    <div className={styles.activity} role="group" aria-label="Progress for the next seven days including today">
      <svg viewBox="0 0 88 88" width="48" height="48" aria-hidden="true">
        {measures.map(({done, total, label, color}, i) => (
          <g key={label} fill="none" stroke={color} strokeWidth="7" transform="rotate(-90 44 44)">
            <circle cx="44" cy="44" r={34 - i * 9} opacity=".15" />
            {done > 0 && total > 0 && (
              <circle cx="44" cy="44" r={34 - i * 9} pathLength="100" strokeLinecap="round"
                strokeDasharray="100" strokeDashoffset={100 - done / total * 100} style={{animationDelay: i * 80 + 'ms'}} />
            )}
          </g>
        ))}
      </svg>
      <div>
        <strong>Next 7 days</strong>
        <div>{measures.map(({label, done, total, color}) => (
          <span key={label}><i style={{background: color}} />{done}/{total} {label}</span>
        ))}</div>
      </div>
    </div>
  );
}

export default function StudyDesk({ onChoose, attachedId }: Props) {
  const plan = useQuery({ queryKey: QK.timetable, queryFn: timetableApi.getActive });
  const exams = useExams();
  const courses = useSubjects();
  const notes = useMaterials();
  const [chosen, setChosen] = useState<Section | null>(null);
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState(false);
  const days = weekAhead(new Date(), plan.data?.slots ?? [], exams.data ?? []);
  const events: Item[] = [];
  for (const [index, day] of days.entries()) {
    const date =
      index === 0
        ? 'Today'
        : index === 1
          ? 'Tomorrow'
          : day.date.toLocaleDateString('en-US', { weekday: 'long' });
    for (const exam of day.deadlines) {
      const title = [exam.subject?.name, exam.examName].filter(Boolean).join(' · ') || 'Exam';
      events.push({
        id: 'exam-' + exam.id,
        title,
        detail: date + ' · Exam',
        draft: 'Help me revise for ' + title + '. Start with a short question to check what I remember.',
      });
    }
    for (const slot of day.sessions) {
      if (slot.isCompleted || slot.status === 'completed') continue;
      const subject = resolveSubjectName(slot);
      const topic = slot.topic || slot.chapter || subject;
      events.push({
        id: 'slot-' + slot.id,
        title: topic,
        detail: [date, slot.startTime?.slice(0, 5), subject !== topic ? subject : '']
          .filter(Boolean)
          .join(' · '),
        draft:
          'I’m studying ' +
          topic +
          (topic === subject ? '' : ' in ' + subject) +
          '. Walk me through an example, then let me try one.',
      });
    }
  }
  const files: Item[] = (notes.data ?? []).map((m) => {
    const title = m.title || m.fileName || 'Study notes';
    const unavailable = m.processingStatus === 'PENDING' || m.processingStatus === 'PROCESSING';
    return {
      id: m.id,
      title,
      detail:
        [
          m.subject?.name || m.subjectName,
          m.fileType?.toUpperCase(),
          unavailable ? 'Processing' : attachedId === m.id ? 'Attached' : m.processingStatus === 'FAILED' ? 'Text unavailable' : '',
        ]
          .filter(Boolean)
          .join(' · ') || 'Saved material',
      file: { ...m, title, fileName: m.fileName || title },
      unavailable,
      draft: '',
    };
  });
  const subjects: Item[] = (courses.data ?? [])
    .filter((s) => !s.isCompleted)
    .map((s) => ({
      id: s.id,
      title: s.name,
      detail: s.subjectCode || 'Subject',
      draft: 'What should I revise first in ' + s.name + '? Use my exam dates and recent results.',
    }));
  const current =
    chosen ??
    (events.length ? 'Your week' : files.length ? 'Saved notes' : subjects.length ? 'Subjects' : 'Your week');
  const { rows, Icon, href, action, loading, failed } = {
    'Your week': {
      rows: events,
      Icon: CalendarDays,
      href: '/timetable',
      action: 'View timetable',
      loading: plan.isLoading || exams.isLoading,
      failed: plan.isError || exams.isError,
    },
    'Saved notes': {
      rows: files,
      Icon: FileText,
      href: '/materials',
      action: 'Manage notes',
      loading: notes.isLoading,
      failed: notes.isError,
    },
    Subjects: {
      rows: subjects,
      Icon: BookOpen,
      href: '/subjects',
      action: 'Manage subjects',
      loading: courses.isLoading,
      failed: courses.isError,
    },
  }[current];
  const visible = rows.filter((r) =>
    (r.title + ' ' + r.detail).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  return (
    <section className={styles.desk} aria-label="Study resources">
      <div className={styles.tabs}>
        {sections.map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={current === name}
            onClick={() => {
              setChosen(name);
              setFilter('');
              setExpanded(false);
            }}
          >
            {name}
          </button>
        ))}
        <Link href={href}>
          {action}
          <ArrowUpRight size={14} />
        </Link>
      </div>
      {current === 'Your week' && <StudyActivity days={days} />}
      {rows.length > 3 && (
        <label className={styles.filter}>
          <Search size={15} />
          <input
            type="search"
            aria-label="Filter study resources"
            placeholder="Find a topic or file"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setExpanded(false);
            }}
          />
        </label>
      )}
      {!visible.length && (
        <p className={styles.empty}>
          {loading
            ? 'Checking your planner…'
            : failed
              ? 'Couldn’t load this section.'
              : filter
                ? 'No matching items.'
                : current === 'Saved notes'
                  ? 'Upload notes to ask about a specific file.'
                  : current === 'Subjects'
                    ? 'Add a subject to get revision suggestions.'
                    : 'No upcoming sessions or exams this week.'}{' '}
          <Link href={href}>{action} ↗</Link>
        </p>
      )}
      {visible.slice(0, expanded ? visible.length : 3).map((row) => (
        <button
          className={styles.row}
          type="button"
          disabled={row.unavailable}
          key={row.id}
          onClick={() => onChoose(row.draft, row.file)}
        >
          <span className={styles.icon}>
            <Icon size={18} />
          </span>
          <span>
            <strong>{row.title}</strong>
            <small>{row.detail}</small>
          </span>
          {!row.unavailable && (row.file ? <Paperclip size={16} /> : <ArrowUpRight size={17} />)}
        </button>
      ))}
      {visible.length > 3 && (
        <button
          className={styles.more}
          onClick={() => {
            setChosen(current);
            setExpanded(!expanded);
          }}
          type="button"
        >
          {expanded ? 'Show fewer' : 'Show all ' + visible.length}
        </button>
      )}
    </section>
  );
}
