/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock Firebase
jest.mock('firebase/auth');
jest.mock('@/lib/firebase', () => ({
  auth: {},
  googleProvider: {},
}));

// Mock Next.js Link and Navigation
jest.mock('next/link', () => {
  const MockLink = ({ children, href, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  MockLink.displayName = 'MockLink';
  return MockLink;
});

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({ push: jest.fn(), replace: jest.fn() })),
  usePathname: jest.fn(() => '/exams'),
  useSearchParams: jest.fn(() => new URLSearchParams()),
}));

import ExamsPage from '@/app/(dashboard)/exams/page';
import * as examHooks from '@/hooks/useExams';
import * as subjectHooks from '@/hooks/useSubjects';

// Mock hooks
jest.mock('@/hooks/useExams');
jest.mock('@/hooks/useSubjects');

// Mock modals
jest.mock('@/components/exams/ExamModal', () => ({
  ExamModal: ({ isOpen }: any) => (isOpen ? <div data-testid="exam-modal">Exam Modal Open</div> : null),
}));

jest.mock('@/components/modals/ConfirmDialog', () => ({
  ConfirmDialog: ({ isOpen, onConfirm, title }: any) =>
    isOpen ? (
      <div data-testid="confirm-dialog">
        <span>{title}</span>
        <button onClick={onConfirm}>Confirm Delete</button>
      </div>
    ) : null,
}));

describe('Exams Page — Exam Command Center', () => {
  const mockDeleteExam = jest.fn();
  const mockMarkExamComplete = jest.fn();

  const mockSubjects = [
    { id: 'sub-1', name: 'Computer Networks', subjectCode: 'CS401', color: '#14B8A6' },
    { id: 'sub-2', name: 'Data Structures & Algorithms', subjectCode: 'CS201', color: '#6366F1' },
    { id: 'sub-3', name: 'Database Systems', subjectCode: 'CS301', color: '#F59E0B' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: mockSubjects,
      isLoading: false,
    });

    (examHooks.useDeleteExam as jest.Mock).mockReturnValue({
      mutate: mockDeleteExam,
      isPending: false,
    });

    (examHooks.useMarkExamComplete as jest.Mock).mockReturnValue({
      mutate: mockMarkExamComplete,
      isPending: false,
    });
  });

  test('renders empty state with 3-pillar capabilities callout when no exams exist', () => {
    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<ExamsPage />);

    expect(screen.getByText(/No Upcoming Exams Scheduled/i)).toBeInTheDocument();
    expect(screen.getByText(/Exams Power Your Academic Plan/i)).toBeInTheDocument();
    expect(screen.getByText(/Dynamic Timetable Synthesis/i)).toBeInTheDocument();
    expect(screen.getByText(/Intelligent Weak-Topic Prioritization/i)).toBeInTheDocument();
    expect(screen.getByText(/Grounded AI Revision Checkpoints/i)).toBeInTheDocument();
  });

  test('renders 4-metric overview strip, dominant next exam focus hero, and timeline with real data', () => {
    const futureDate1 = new Date();
    futureDate1.setDate(futureDate1.getDate() + 5);
    const dateStr1 = futureDate1.toISOString();

    const futureDate2 = new Date();
    futureDate2.setDate(futureDate2.getDate() + 12);
    const dateStr2 = futureDate2.toISOString();

    const mockUpcoming = [
      {
        id: 'exam-1',
        subjectId: 'sub-1',
        examName: 'CN Mid-Term Exam',
        examDate: dateStr1,
        difficulty: 'hard',
        notes: 'Covers routing algorithms & TCP congestion control.',
        isCompleted: false,
      },
      {
        id: 'exam-2',
        subjectId: 'sub-2',
        examName: 'DSA Practical Exam',
        examDate: dateStr2,
        difficulty: 'medium',
        notes: 'Binary trees and graph traversals.',
        isCompleted: false,
      },
    ];

    const mockHistory = [
      {
        id: 'exam-3',
        subjectId: 'sub-3',
        examName: 'DBMS Quiz 1',
        examDate: '2025-01-10T10:00:00.000Z',
        difficulty: 'easy',
        notes: 'ER Modeling and Normalization.',
        isCompleted: true,
      },
    ];

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcoming,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: mockHistory,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<ExamsPage />);

    // Check Overview Strip KPIs
    expect(screen.getAllByText(/Upcoming Exams/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Next Exam/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Days Remaining/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Completed Archive/i)).toBeInTheDocument();

    // Hero Focus Card verification
    expect(screen.getByText(/Next Exam Focus/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Computer Networks/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/CS401/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/CN Mid-Term Exam/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Covers routing algorithms & TCP congestion control./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/View Preparation Schedule/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Ask AI Tutor/i).length).toBeGreaterThanOrEqual(1);

    // Timeline verification
    expect(screen.getByText(/Upcoming Exam Timeline/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Data Structures & Algorithms/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/CS201/i).length).toBeGreaterThanOrEqual(1);
  });

  test('switches between Upcoming Exams and Exam History tabs', () => {
    const mockHistory = [
      {
        id: 'exam-3',
        subjectId: 'sub-3',
        examName: 'DBMS Final Milestone',
        examDate: '2025-01-10T10:00:00.000Z',
        difficulty: 'medium',
        isCompleted: true,
      },
    ];

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: mockHistory,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<ExamsPage />);

    // Click Exam History tab
    const historyTab = screen.getByRole('tab', { name: /Exam History/i });
    fireEvent.click(historyTab);

    expect(screen.getByText(/Historical Milestones Archive/i)).toBeInTheDocument();
    expect(screen.getByText(/DBMS Final Milestone/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Completed/i).length).toBeGreaterThanOrEqual(1);
  });

  test('triggers delete confirmation dialog and calls delete mutation', () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);

    const mockUpcoming = [
      {
        id: 'exam-1',
        subjectId: 'sub-1',
        examName: 'CN Mid-Term Exam',
        examDate: futureDate.toISOString(),
        difficulty: 'hard',
        isCompleted: false,
      },
    ];

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcoming,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<ExamsPage />);

    // Click delete button
    const deleteButtons = screen.getAllByRole('button', { name: /Delete/i });
    fireEvent.click(deleteButtons[0]);

    expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();
    expect(screen.getByText('Delete Exam')).toBeInTheDocument();

    // Confirm deletion
    const confirmBtn = screen.getByText('Confirm Delete');
    fireEvent.click(confirmBtn);

    expect(mockDeleteExam).toHaveBeenCalledWith('exam-1');
  });

  test('triggers mark completed mutation', () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);

    const mockUpcoming = [
      {
        id: 'exam-1',
        subjectId: 'sub-1',
        examName: 'CN Mid-Term Exam',
        examDate: futureDate.toISOString(),
        difficulty: 'hard',
        isCompleted: false,
      },
    ];

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcoming,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<ExamsPage />);

    const markDoneButtons = screen.getAllByRole('button', { name: /Mark.*(Done|complete)/i });
    fireEvent.click(markDoneButtons[0]);

    expect(mockMarkExamComplete).toHaveBeenCalledWith('exam-1');
  });

  test('resolves subject name and subject code when exam has nested subject object without direct top-level mapping', () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 14);

    const mockUpcomingWithNested = [
      {
        id: 'exam-nested-1',
        examName: 'sem',
        examDate: futureDate.toISOString(),
        difficulty: 'medium' as const,
        isCompleted: false,
        subject: {
          id: 'sub-maths-99',
          subjectName: 'maths',
          name: 'maths',
          subjectCode: 'MTH101',
        },
      },
    ];

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcomingWithNested,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<ExamsPage />);

    // Subject name and exam name correctly displayed in hero card and timeline
    expect(screen.getAllByText('maths').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('sem').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('MTH101').length).toBeGreaterThanOrEqual(1);
  });
});
