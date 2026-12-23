import { fireEvent, render, screen } from '@testing-library/react';
import StudyDesk from '@/components/chat/StudyDesk';

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: {
      slots: [
        {
          id: 's1',
          date: new Date().toLocaleDateString('en-CA'),
          startTime: '17:45',
          endTime: '18:15',
          topic: 'Bayes rule',
          subjectName: 'Probability',
        },
      ],
    },
  }),
}));
jest.mock('@/api/timetable.api', () => ({ timetableApi: { getActive: jest.fn() } }));
jest.mock('@/hooks/useExams', () => ({ useExams: () => ({ data: [] }) }));
jest.mock('@/hooks/useSubjects', () => ({
  useSubjects: () => ({ data: [{ id: 'math', name: 'Statistics' }] }),
}));
jest.mock('@/hooks/useMaterials', () => ({
  useMaterials: () => ({
    data: [
      { id: 'a', title: 'Class notes', processingStatus: 'COMPLETED' },
      { id: 'b', title: 'New file', processingStatus: 'PROCESSING' },
    ],
  }),
}));

test('chooses real lessons and subjects as editable questions and attaches ready notes by ID', () => {
  const choose = jest.fn();
  render(<StudyDesk onChoose={choose} />);
  fireEvent.click(screen.getByText('Bayes rule'));
  expect(choose).toHaveBeenCalledWith(expect.stringContaining('Bayes rule'), undefined);
  fireEvent.click(screen.getByText('Subjects'));
  fireEvent.click(screen.getByText('Statistics'));
  expect(choose).toHaveBeenCalledWith(expect.stringContaining('Statistics'), undefined);
  fireEvent.click(screen.getByText('Saved notes'));
  expect(screen.getByRole('button', { name: /New file/ })).toBeDisabled();
  fireEvent.click(screen.getByText('Class notes'));
  expect(choose).toHaveBeenCalledWith('', expect.objectContaining({ id: 'a' }));
});
