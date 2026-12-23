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
  usePathname: jest.fn(() => '/subjects'),
  useSearchParams: jest.fn(() => new URLSearchParams()),
}));

import SubjectsPage from '@/app/(dashboard)/subjects/page';
import * as subjectHooks from '@/hooks/useSubjects';
import * as examHooks from '@/hooks/useExams';
import * as materialHooks from '@/hooks/useMaterials';
import * as performanceHooks from '@/hooks/usePerformance';
import * as reactQuery from '@tanstack/react-query';

// Mock hooks
jest.mock('@/hooks/useSubjects');
jest.mock('@/hooks/useExams');
jest.mock('@/hooks/useMaterials');
jest.mock('@/hooks/usePerformance');
jest.mock('@tanstack/react-query', () => {
  const original = jest.requireActual('@tanstack/react-query');
  return {
    ...original,
    useQuery: jest.fn(),
  };
});

// Mock modals
jest.mock('@/components/subjects/SubjectModal', () => ({
  SubjectModal: ({ isOpen, editSubject }: any) =>
    isOpen ? <div data-testid="subject-modal">Subject Modal: {editSubject ? editSubject.name : 'New'}</div> : null,
}));

jest.mock('@/components/exams/ExamModal', () => ({
  ExamModal: ({ isOpen, editExam }: any) =>
    isOpen ? <div data-testid="exam-modal">Exam Modal: {editExam ? editExam.subjectId : 'New'}</div> : null,
}));

jest.mock('@/components/modals/ConfirmDialog', () => ({
  ConfirmDialog: ({ isOpen, onConfirm, title, message }: any) =>
    isOpen ? (
      <div data-testid="confirm-dialog">
        <span>{title}</span>
        <p>{message}</p>
        <button onClick={onConfirm}>Confirm Delete</button>
      </div>
    ) : null,
}));

describe('Subjects Page — Central Academic Workspace', () => {
  const mockDeleteSubject = jest.fn();

  const mockSubjects = [
    {
      id: 'sub-1',
      name: 'Computer Networks',
      subjectCode: 'CS401',
      color: '#14B8A6',
      targetHours: 6,
      credits: 4,
      semester: 6,
      isCompleted: false,
    },
    {
      id: 'sub-2',
      name: 'Data Structures & Algorithms',
      subjectCode: 'CS201',
      color: '#6366F1',
      targetHours: 8,
      credits: 4,
      semester: 4,
      isCompleted: false,
    },
  ];

  const mockCompletedSubjects = [
    {
      id: 'sub-3',
      name: 'Linear Algebra',
      subjectCode: 'MATH101',
      color: '#64748B',
      isCompleted: true,
      lastExamDate: '2025-12-15T00:00:00.000Z',
    },
  ];

  const futureExamDate = new Date();
  futureExamDate.setDate(futureExamDate.getDate() + 4);

  const mockUpcomingExams = [
    {
      id: 'exam-1',
      subjectId: 'sub-1',
      examName: 'CN End Semester Exam',
      examDate: futureExamDate.toISOString(),
      difficulty: 'hard',
      isCompleted: false,
    },
  ];

  const mockHistoryExams = [
    {
      id: 'exam-past-1',
      subjectId: 'sub-3',
      subject: { name: 'Linear Algebra' },
      examName: 'Linear Algebra Final',
      examDate: '2025-12-15T10:00:00.000Z',
      difficulty: 'medium',
      isCompleted: true,
    },
  ];

  const mockMaterials = [
    {
      id: 'mat-1',
      subjectId: 'sub-1',
      title: 'Computer Networks Kurose Notes.pdf',
    },
    {
      id: 'mat-2',
      subjectId: 'sub-1',
      title: 'TCP IP Architecture Slides.pdf',
    },
  ];

  const mockPriority = [
    {
      id: 'sub-1',
      subjectName: 'Computer Networks',
      priorityLevel: 'HIGH' as const,
      urgencyScore: 85,
    },
    {
      id: 'sub-2',
      subjectName: 'Data Structures & Algorithms',
      priorityLevel: 'MEDIUM' as const,
      urgencyScore: 50,
    },
  ];

  const mockPerformance = {
    overallScore: 78,
    subjectBreakdown: [
      {
        subjectId: 'sub-1',
        subjectName: 'Computer Networks',
        averageScore: 74,
      },
      {
        subjectId: 'sub-2',
        subjectName: 'Data Structures & Algorithms',
        averageScore: 88,
      },
    ],
  };

  const mockTimetable = {
    id: 'tt-1',
    slots: [
      {
        id: 'slot-1',
        subjectId: 'sub-1',
        topic: 'OSI Model & Layer Encapsulation',
        startTime: '18:00:00',
        endTime: '19:00:00',
        status: 'upcoming',
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();

    (subjectHooks.useDeleteSubject as jest.Mock).mockReturnValue({
      mutate: mockDeleteSubject,
      isPending: false,
    });

    (materialHooks.useMaterials as jest.Mock).mockReturnValue({
      data: mockMaterials,
      isLoading: false,
    });

    (performanceHooks.usePriority as jest.Mock).mockReturnValue({
      data: mockPriority,
      isLoading: false,
    });

    (performanceHooks.usePerformanceReport as jest.Mock).mockReturnValue({
      data: mockPerformance,
      isLoading: false,
    });

    (reactQuery.useQuery as jest.Mock).mockReturnValue({
      data: mockTimetable,
      isLoading: false,
    });
  });

  test('renders empty state with 3-pillar capabilities callout when no subjects exist', () => {
    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<SubjectsPage />);

    expect(screen.getByText(/No Active Subjects Added Yet/i)).toBeInTheDocument();
    expect(screen.getByText(/What you can do with a subject/i)).toBeInTheDocument();
    expect(screen.getByText(/Dynamic Study Scheduling/i)).toBeInTheDocument();
    expect(screen.getByText(/Grounded Academic Knowledge/i)).toBeInTheDocument();
    expect(screen.getByText(/Specialized AI Tutor Context/i)).toBeInTheDocument();
  });

  test('renders 4-metric overview strip and rich subject workspace cards with real data', () => {
    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: [...mockSubjects, ...mockCompletedSubjects],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcomingExams,
      isLoading: false,
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: mockHistoryExams,
      isLoading: false,
    });

    render(<SubjectsPage />);

    // 1. Overview Strip KPIs
    expect(screen.getByText(/Active Courses/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Upcoming Exams/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Needing Attention/i)).toBeInTheDocument();
    expect(screen.getByText(/Linked Materials/i)).toBeInTheDocument();

    // 2. Active Subjects Cards
    expect(screen.getByText('Computer Networks')).toBeInTheDocument();
    expect(screen.getByText('CS401')).toBeInTheDocument();
    expect(screen.getByText('HIGH PRIORITY')).toBeInTheDocument();
    expect(screen.getByText(/Target: 6h \/ week/i)).toBeInTheDocument();
    expect(screen.getAllByText(/4 Credits/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Semester 6/i)).toBeInTheDocument();

    // 3. Relational Grid Signals
    expect(screen.getByText('CN End Semester Exam')).toBeInTheDocument();
    expect(screen.getByText('OSI Model & Layer Encapsulation')).toBeInTheDocument();
    expect(screen.getByText('2 study materials')).toBeInTheDocument();
    expect(screen.getByText('74% average')).toBeInTheDocument();

    // 4. Quick Action Links
    expect(screen.getAllByText(/Ask AI Tutor/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Materials/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/View Exam/i).length).toBeGreaterThanOrEqual(1);
  });

  test('filters subjects using search box and allows clearing query', () => {
    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: mockSubjects,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcomingExams,
      isLoading: false,
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<SubjectsPage />);

    expect(screen.getByText('Computer Networks')).toBeInTheDocument();
    expect(screen.getByText('Data Structures & Algorithms')).toBeInTheDocument();

    // Search for CS201 (DSA)
    const searchInput = screen.getByLabelText(/Search subjects/i);
    fireEvent.change(searchInput, { target: { value: 'CS201' } });

    expect(screen.queryByText('Computer Networks')).not.toBeInTheDocument();
    expect(screen.getByText('Data Structures & Algorithms')).toBeInTheDocument();

    // Clear search
    const clearBtn = screen.getByLabelText(/Clear search/i);
    fireEvent.click(clearBtn);

    expect(screen.getByText('Computer Networks')).toBeInTheDocument();
    expect(screen.getByText('Data Structures & Algorithms')).toBeInTheDocument();
  });

  test('switches to Subject History tab displaying completed courses and past milestones', () => {
    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: [...mockSubjects, ...mockCompletedSubjects],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcomingExams,
      isLoading: false,
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: mockHistoryExams,
      isLoading: false,
    });

    render(<SubjectsPage />);

    // Click Subject History tab
    const historyTab = screen.getByRole('tab', { name: /Subject History/i });
    fireEvent.click(historyTab);

    expect(screen.getByText(/Completed Semester Courses/i)).toBeInTheDocument();
    expect(screen.getAllByText('Linear Algebra').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Past Exam Milestones/i)).toBeInTheDocument();
    expect(screen.getByText('Linear Algebra Final')).toBeInTheDocument();
  });

  test('opens contextual menu, triggers edit modal, and opens delete confirmation', () => {
    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: mockSubjects,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: mockUpcomingExams,
      isLoading: false,
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<SubjectsPage />);

    // Open overflow menu for first subject
    const menuTrigger = screen.getByLabelText('Actions for Computer Networks');
    fireEvent.click(menuTrigger);

    // Click Edit Subject
    const editBtn = screen.getByRole('menuitem', { name: /Edit Subject/i });
    fireEvent.click(editBtn);

    expect(screen.getByTestId('subject-modal')).toHaveTextContent('Subject Modal: Computer Networks');

    // Trigger delete button from footer or menu
    const deleteBtn = screen.getByLabelText('Delete Computer Networks');
    fireEvent.click(deleteBtn);

    expect(screen.getByTestId('confirm-dialog')).toBeInTheDocument();
    expect(screen.getByText(/Delete "Computer Networks"?/i)).toBeInTheDocument();

    // Confirm delete
    const confirmBtn = screen.getByText('Confirm Delete');
    fireEvent.click(confirmBtn);

    expect(mockDeleteSubject).toHaveBeenCalledWith('sub-1');
  });

  test('synchronizes exams with subjects when raw backend JSON has nested subject object without root subjectId', () => {
    const mockMathsSubject = {
      id: 'sub-maths-123',
      name: 'maths',
      subjectCode: 'MTH101',
      color: '#10B981',
      isCompleted: false,
    };

    const futureExamDate = new Date();
    futureExamDate.setDate(futureExamDate.getDate() + 14);
    const yyyy = futureExamDate.getFullYear();
    const mm = String(futureExamDate.getMonth() + 1).padStart(2, '0');
    const dd = String(futureExamDate.getDate()).padStart(2, '0');
    const futureExamDateStr = `${yyyy}-${mm}-${dd}`;

    // Matches raw backend structure where subject is nested as subject: { id, subjectName }
    const rawBackendExams = [
      {
        id: 'exam-sem-999',
        subjectId: 'sub-maths-123',
        subject: {
          id: 'sub-maths-123',
          subjectName: 'maths',
          name: 'maths',
        },
        examName: 'sem',
        examDate: futureExamDateStr,
        difficulty: 'medium' as const,
        isCompleted: false,
      },
    ];

    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: [mockMathsSubject],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: rawBackendExams,
      isLoading: false,
    });

    (examHooks.useHistoryExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });

    render(<SubjectsPage />);

    // Subject name and code displayed
    expect(screen.getByText('maths')).toBeInTheDocument();
    expect(screen.getByText('MTH101')).toBeInTheDocument();

    // The exam "sem" must be displayed under Next Exam (NOT "No upcoming exam")
    expect(screen.getByText('sem')).toBeInTheDocument();
    expect(screen.queryByText(/No upcoming exam/i)).not.toBeInTheDocument();
    expect(screen.getByText(/14d remaining|in 14 days|14 days/i)).toBeInTheDocument();
  });

  test('displays loading state in Next Exam cell while exam query is pending', () => {
    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: mockSubjects,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: true,
      error: null,
      refetch: jest.fn(),
    });

    render(<SubjectsPage />);

    expect(screen.getAllByText(/Loading upcoming exam…/i).length).toBe(mockSubjects.length);
    expect(screen.queryByText(/No upcoming exam/i)).not.toBeInTheDocument();
  });

  test('displays error state and retry trigger in Next Exam cell when exam API fails', () => {
    const mockRefetchExams = jest.fn();

    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: mockSubjects,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: new Error('Network error'),
      refetch: mockRefetchExams,
    });

    render(<SubjectsPage />);

    expect(screen.getAllByText(/Unable to load exam information/i).length).toBe(mockSubjects.length);
    const retryButtons = screen.getAllByRole('button', { name: /Retry/i });
    expect(retryButtons.length).toBe(mockSubjects.length);

    fireEvent.click(retryButtons[0]);
    expect(mockRefetchExams).toHaveBeenCalled();
  });

  test('strictly isolates exams across multiple subjects and picks nearest upcoming exam for subject with multiple exams', () => {
    const mathSub = { id: 'sub-math', name: 'Mathematics', subjectCode: 'MTH201', isCompleted: false };
    const csSub = { id: 'sub-cs', name: 'Computer Science', subjectCode: 'CS101', isCompleted: false };
    const physSub = { id: 'sub-phys', name: 'Physics', subjectCode: 'PHY101', isCompleted: false };

    const in5Days = new Date();
    in5Days.setDate(in5Days.getDate() + 5);

    const in14Days = new Date();
    in14Days.setDate(in14Days.getDate() + 14);

    const in30Days = new Date();
    in30Days.setDate(in30Days.getDate() + 30);

    const multiExams = [
      // Mathematics has 2 exams: 14 days and 5 days. Nearest is 5 days ("Math Quiz").
      {
        id: 'exam-mth-2',
        subjectId: 'sub-math',
        examName: 'Math Semester Final',
        examDate: in14Days.toISOString(),
        difficulty: 'hard' as const,
        isCompleted: false,
      },
      {
        id: 'exam-mth-1',
        subjectId: 'sub-math',
        examName: 'Math Quiz',
        examDate: in5Days.toISOString(),
        difficulty: 'medium' as const,
        isCompleted: false,
      },
      // Computer Science has 1 exam: 30 days
      {
        id: 'exam-cs-1',
        subjectId: 'sub-cs',
        examName: 'CS Lab Practical',
        examDate: in30Days.toISOString(),
        difficulty: 'easy' as const,
        isCompleted: false,
      },
      // Physics has NO exams
    ];

    (subjectHooks.useSubjects as jest.Mock).mockReturnValue({
      data: [mathSub, csSub, physSub],
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    (examHooks.useUpcomingExams as jest.Mock).mockReturnValue({
      data: multiExams,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
    });

    render(<SubjectsPage />);

    // 1. Mathematics card shows nearest exam "Math Quiz" (not Math Semester Final)
    expect(screen.getByText('Math Quiz')).toBeInTheDocument();
    expect(screen.queryByText('Math Semester Final')).not.toBeInTheDocument();

    // 2. Computer Science card shows its own exam "CS Lab Practical"
    expect(screen.getByText('CS Lab Practical')).toBeInTheDocument();

    // 3. Physics card has no exams and correctly displays "No upcoming exam"
    expect(screen.getByText(/No upcoming exam/i)).toBeInTheDocument();
  });
});

