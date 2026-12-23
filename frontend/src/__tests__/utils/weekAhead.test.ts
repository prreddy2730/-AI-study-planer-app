import { weekAhead } from '@/components/dashboard/WeekAhead';
import { computeDayStudyStats } from '@/utils/dashboardStats';
import type { TimetableSlot, Exam } from '@/types/api.types';

const date = new Date(2026, 11, 31, 9);
const later: TimetableSlot = {
  id: 'late',
  date: '2026-12-31',
  startTime: '17:00',
  endTime: '18:00',
  status: 'pending',
};
const earlier = { ...later, id: 'early', startTime: '10:00', endTime: '10:30' };

test('the seven day view follows calendar dates, with progress weighted by duration', () => {
  const days = weekAhead(
    date,
    [later, { ...earlier, isCompleted: true }],
    [
      { examDate: '2027-01-01', examName: 'SQL' } as Exam,
      { examDate: '2027-01-01', examName: 'Done', isCompleted: true } as Exam,
    ],
  );
  expect(days).toHaveLength(7);
  expect(days[0].sessions.map((s) => s.id)).toEqual(['early', 'late']);
  expect(days[0].minutes).toBe(90);
  expect(days[0].done).toBe(30);
  expect(days[1].key).toBe('2027-01-01');
  expect(days[1].deadlines.map((e) => e.examName)).toEqual(['SQL']);
  expect(days[6].key).toBe('2027-01-06');
});

test('the earliest upcoming session wins a tie, but an imminent exam takes priority', () => {
  const slots = [
    { ...later, subjectName: 'SQL' },
    { ...earlier, subjectName: 'Math' },
  ];
  expect(computeDayStudyStats(slots, date).nextBestAction.slot?.id).toBe('early');
  expect(
    computeDayStudyStats(slots, date, [{ subject: 'SQL', daysRemaining: 1 }]).nextBestAction.slot?.id,
  ).toBe('late');
  expect(slots[0].id).toBe('late');
});

test('a free day is different from a missing timetable', () => {
  expect(computeDayStudyStats([{ ...later, date: '2027-01-01' }], date).nextBestAction.type).toBe('ALL_DONE');
  expect(computeDayStudyStats([], date).nextBestAction.type).toBe('NO_PLAN');
});

test('mixed clock formats are ordered by time of day', () => {
  const slots = [{ ...later, startTime: '5:00 PM' }, earlier];
  expect(weekAhead(date, slots, [])[0].sessions.map((s) => s.id)).toEqual(['early', 'late']);
});
