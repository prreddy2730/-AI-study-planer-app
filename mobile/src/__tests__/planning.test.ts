import { computeDayStudyStats } from '../utils/dashboardStats';
import type { SlotResponse } from '../types/timetable.types';
import type { ExamResponse } from '../types/exam.types';

const monday = new Date(2026, 11, 14, 9);
const first = {
  id: 'first',
  dayOfWeek: 0,
  startTime: '10:00',
  endTime: '10:30',
  subject: { subjectName: 'Math' },
  isCompleted: false,
} as SlotResponse;
const last = {
  ...first,
  id: 'last',
  startTime: '17:00',
  endTime: '18:00',
  subject: { subjectName: 'SQL' },
} as SlotResponse;

test('the selected slot follows the recommendation, including urgent exams', () => {
  const exam = { subject: last.subject, daysRemaining: 1 } as ExamResponse;
  const stats = computeDayStudyStats([last, first], monday, [exam]);
  expect(stats.todaySlots[0].id).toBe('first');
  expect(stats.nextBestAction.slot?.id).toBe('last');
  expect(computeDayStudyStats([last, first], monday).nextBestAction.slot?.id).toBe('first');
});

test('completion from the API is respected even when the old flag is stale', () => {
  const stats = computeDayStudyStats([{ ...first, status: 'completed', isCatchUp: true }], monday);
  expect(stats.completedMinutes).toBe(30);
  expect(stats.nextBestAction.type).toBe('ALL_DONE');
});
