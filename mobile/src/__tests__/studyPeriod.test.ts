import {calcStudyPeriod} from '../utils/studyPeriod';

test('a synced custom start keeps its minutes in the timetable preview', () => {
  expect(calcStudyPeriod('18:37', 1.5)).toMatchObject({
    startFormatted: '6:37 PM',
    endFormatted: '8:07 PM',
    crossesMidnight: false,
  });
});

test('existing profiles still show the saved preset', () => {
  expect(calcStudyPeriod('MORNING', 1).startFormatted).toBe('6:00 AM');
});
