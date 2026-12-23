import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, CheckCircle2, Clock3 } from 'lucide-react';
import {
  evaluateSessionState,
  dayKey,
  parseTimeToMinutes,
  mondayBasedIndex,
  slotDayKey,
} from '@/utils/dateHelpers';
import { calculateSlotDuration, resolveSubjectName } from '@/utils/dashboardStats';
import type { Exam, TimetableSlot } from '@/types/api.types';
import styles from './WeekAhead.module.css';

export function weekAhead(today: Date, slots: TimetableSlot[], exams: Exam[]) {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const key = dayKey(date);
    const sessions = slots
      .filter((slot) => {
        const day = slotDayKey(slot.date);
        return day ? day === key : slot.dayOfWeek === mondayBasedIndex(date);
      })
      .sort((a, b) => (parseTimeToMinutes(a.startTime) ?? 1440) - (parseTimeToMinutes(b.startTime) ?? 1440));
    const deadlines = exams.filter((e) => !e.isCompleted && e.examDate?.slice(0, 10) === key);
    const minutes = sessions.reduce((total, s) => total + calculateSlotDuration(s), 0);
    const done = sessions.reduce(
      (total, s) => total + (s.isCompleted || s.status === 'completed' ? calculateSlotDuration(s) : 0),
      0,
    );
    return { date, key, sessions, deadlines, minutes, done };
  });
}

export default function WeekAhead({
  today,
  slots,
  exams,
}: {
  today: Date;
  slots: TimetableSlot[];
  exams: Exam[];
}) {
  const [index, setIndex] = useState(0);
  const days = weekAhead(today, slots, exams);
  const selected = days[index];

  const max = Math.max(1, ...days.map((day) => day.minutes));
  return (
    <section className={styles.week} aria-label="Next seven days">
      <header>
        <h2>Study agenda</h2>
        <Link href="/timetable">
          Full timetable <ChevronRight size={15} />
        </Link>
      </header>
      <div className={styles.strip}>
        {days.map((day, i) => (
          <button
            key={day.key}
            aria-pressed={index === i}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={
              day.date.toDateString() +
              ', ' +
              day.minutes +
              ' minutes planned, ' +
              day.deadlines.length +
              ' exams'
            }
          >
            <span>{i === 0 ? 'Today' : day.date.toLocaleDateString('en-US', { weekday: 'short' })}</span>
            <strong>
              {day.date.getDate()}
              {day.deadlines.length > 0 && <i />}
            </strong>
            <span className={styles.track}>
              <span style={{ width: (day.minutes / max) * 100 + '%' }}>
                <span style={{ width: (day.done / Math.max(1, day.minutes)) * 100 + '%' }} />
              </span>
            </span>
          </button>
        ))}
      </div>
      <div aria-live="polite" key={selected.key} className={styles.summary}>
        {selected.deadlines.map((e) => (
          <Link key={e.id} href="/exams">
            Exam · {e.examName || e.subject?.name}
            <ChevronRight size={14} />
          </Link>
        ))}
        <span>
          {selected.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ·{' '}
          {selected.minutes
            ? selected.done + ' of ' + selected.minutes + ' min completed'
            : 'No sessions planned'}
        </span>
        {selected.sessions.map((s) => {
          const state = evaluateSessionState(s, today);
          const done = s.status === 'completed' || s.isCompleted;
          const start = parseTimeToMinutes(s.startTime);
          const time =
            start != null
              ? new Date(2000, 0, 1, 0, start).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                })
              : 'TBD';
          return (
            <div key={s.id} className={styles.timelineRow}>
            <Link
              href={'/timetable?slot=' + encodeURIComponent(s.id)}
              className={styles.entry}
              data-state={done ? 'done' : state.isActive ? 'live' : state.isMissed ? 'missed' : 'next'}
            >
              <time>{time}</time>
              <span className={styles.course}>
                <strong>{resolveSubjectName(s)}</strong>
                <small>{s.topic || s.chapter || 'Study session'}</small>
              </span>
              <span className={styles.duration}>
                {done ? <CheckCircle2 size={15} /> : <Clock3 size={14} />}
                {done
                  ? 'Done'
                  : state.isActive
                    ? 'Now'
                    : state.isMissed
                      ? 'Missed'
                      : calculateSlotDuration(s) + ' min'}
              </span>
              <ChevronRight size={16} />
            </Link>
            <details>
              <summary>Session details</summary>
              <p>{s.startTime.slice(0,5)} – {s.endTime.slice(0,5)} · {calculateSlotDuration(s)} min</p>
              <Link href={'/chat?subject='+encodeURIComponent(resolveSubjectName(s))+'&topic='+encodeURIComponent(s.topic || s.chapter || resolveSubjectName(s))}>Review with AI Tutor</Link>
            </details>
            </div>
          );
        })}
        {!selected.sessions.length && (
          <Link href={slots.length ? '/materials' : '/timetable/generate'}>
            {slots.length ? 'Browse revision materials' : 'Create a timetable'} <ChevronRight size={15} />
          </Link>
        )}
      </div>
    </section>
  );
}
