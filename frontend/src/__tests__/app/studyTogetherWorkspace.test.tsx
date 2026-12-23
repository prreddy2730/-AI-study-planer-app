import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StudyTogetherPage from '@/app/(dashboard)/study-together/page';
import { studyRoomApi } from '@/api/studyRoom.api';
import { subjectsApi } from '@/api/subjects.api';

// Mock Next.js router
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
}));

// Mock hooks / APIs
jest.mock('@/api/studyRoom.api', () => ({
  studyRoomApi: {
    getActiveRooms: jest.fn(),
    createRoom: jest.fn(),
    joinRoom: jest.fn(),
  },
}));

jest.mock('@/api/subjects.api', () => ({
  subjectsApi: {
    getAll: jest.fn(),
  },
}));

jest.mock('@/hooks/useBackendHealth', () => ({
  useBackendHealth: () => ({ isReady: true }),
}));

describe('Study Together Landing Page Workspace Tests', () => {
  let queryClient: QueryClient;

  const mockSubjects = [
    { id: 'sub-1', name: 'Mathematics', color: '#14b8a6', credits: 4, semester: 5, difficultyLevel: 4 },
    { id: 'sub-2', name: 'Operating Systems', color: '#6366f1', credits: 3, semester: 5, difficultyLevel: 3 },
  ];

  const mockActiveRooms = [
    {
      id: 'room-1',
      roomCode: 'MATH-9821',
      ownerId: 'student-1',
      ownerName: 'Aswin Kumar',
      subjectId: 'sub-1',
      subjectName: 'Mathematics',
      topic: 'Differential Equations',
      durationMinutes: 50,
      maxParticipants: 4,
      currentParticipantsCount: 2,
      status: 'ACTIVE',
      secondsRemaining: 2400,
      createdAt: '2026-09-18T10:00:00Z',
      expiresAt: '2026-09-18T10:50:00Z',
      participants: [],
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    (subjectsApi.getAll as jest.Mock).mockResolvedValue(mockSubjects);
    (studyRoomApi.getActiveRooms as jest.Mock).mockResolvedValue(mockActiveRooms);
  });

  test('Renders hero header, subtitle, capability pills, and action CTA buttons', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyTogetherPage />
      </QueryClientProvider>
    );

    expect(screen.getByRole('heading', { level: 1, name: /study together/i })).toBeInTheDocument();
    expect(screen.getByText(/Your mic and camera start off/i)).toBeInTheDocument();

    // 4 Capability Pills
    expect(screen.getByText(/Synchronized Timer/i)).toBeInTheDocument();
    expect(screen.getByText(/Video \+ Voice/i)).toBeInTheDocument();
    expect(screen.getByText(/Shared Chat/i)).toBeInTheDocument();
    expect(screen.getByText(/AI Study Tutor/i)).toBeInTheDocument();

    // Action CTAs
    expect(screen.getByRole('button', { name: /create study room/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /join with code/i })).toBeInTheDocument();
  });

  test('Displays active study rooms with details and allows joining a room', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyTogetherPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('MATH-9821')).toBeInTheDocument();
      expect(screen.getByText('Mathematics')).toBeInTheDocument();
      expect(screen.getByText('Differential Equations')).toBeInTheDocument();
      expect(screen.getByText(/2 \/ 4 participants/i)).toBeInTheDocument();
      expect(screen.getByText(/Host: Aswin Kumar/i)).toBeInTheDocument();
    });

    const joinBtn = screen.getByRole('button', { name: /join room/i });
    fireEvent.click(joinBtn);
    expect(mockPush).toHaveBeenCalledWith('/study-together/MATH-9821');
  });

  test('Renders compact empty state when no active rooms exist', async () => {
    (studyRoomApi.getActiveRooms as jest.Mock).mockResolvedValue([]);

    render(
      <QueryClientProvider client={queryClient}>
        <StudyTogetherPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/No active study rooms right now/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /start a study room/i })).toBeInTheDocument();
    });
  });

  test('Opens Create Study Room modal and submits new room creation', async () => {
    (studyRoomApi.createRoom as jest.Mock).mockResolvedValue({
      id: 'new-room-1',
      roomCode: 'OS-4401',
      subjectName: 'Operating Systems',
      topic: 'Virtual Memory & Paging',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <StudyTogetherPage />
      </QueryClientProvider>
    );

    const createBtn = screen.getByRole('button', { name: /create study room/i });
    fireEvent.click(createBtn);

    expect(screen.getByRole('heading', { level: 3, name: /create study room/i })).toBeInTheDocument();

    const topicInput = screen.getByPlaceholderText(/e\.g\. Chapter 4 Differential Equations/i);
    fireEvent.change(topicInput, { target: { value: 'Virtual Memory & Paging' } });

    const launchBtn = screen.getByRole('button', { name: /launch room/i });
    fireEvent.click(launchBtn);

    await waitFor(() => {
      expect(studyRoomApi.createRoom).toHaveBeenCalledWith(
        expect.objectContaining({
          topic: 'Virtual Memory & Paging',
          durationMinutes: 50,
          maxParticipants: 4,
        })
      );
      expect(mockPush).toHaveBeenCalledWith('/study-together/OS-4401');
    });
  });

  test('Opens Join Study Room modal and submits room code', async () => {
    (studyRoomApi.joinRoom as jest.Mock).mockResolvedValue({
      id: 'joined-room-1',
      roomCode: 'CODE-999',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <StudyTogetherPage />
      </QueryClientProvider>
    );

    const joinWithCodeBtn = screen.getByRole('button', { name: /join with code/i });
    fireEvent.click(joinWithCodeBtn);

    expect(screen.getByRole('heading', { level: 3, name: /join study room/i })).toBeInTheDocument();

    const codeInput = screen.getByPlaceholderText(/e\.g\. MATH-7K42/i);
    fireEvent.change(codeInput, { target: { value: 'code-999' } });

    const enterBtn = screen.getByRole('button', { name: /enter room/i });
    fireEvent.click(enterBtn);

    await waitFor(() => {
      expect(studyRoomApi.joinRoom).toHaveBeenCalledWith('CODE-999');
      expect(mockPush).toHaveBeenCalledWith('/study-together/CODE-999');
    });
  });
});
