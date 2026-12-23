import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TimetablePage from '@/app/(dashboard)/timetable/page';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { useAuthStore } from '@/stores/authStore';
import { timetableApi } from '@/api/timetable.api';
import { authApi } from '@/api/auth.api';
import { calcStudyPeriod } from '@/utils/studyPeriodUtils';
import { isFutureSlot, formatFutureAvailability, dayKey } from '@/utils/dateHelpers';

import { StudentProfile } from '@/types/api.types';
import { evidenceApi } from '@/api/evidence.api';

// Mocks
jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(),
  GoogleAuthProvider: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));

jest.mock('@/lib/firebase', () => ({
  auth: {},
  googleProvider: {},
}));

jest.mock('@/api/evidence.api', () => ({
  evidenceApi: {
    uploadEvidence: jest.fn(),
    getLatestEvidence: jest.fn().mockResolvedValue(null),
    approveCompletion: jest.fn(),
  },
}));

jest.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    refresh: jest.fn(),
  }),
}));

jest.mock('@/api/timetable.api', () => ({
  timetableApi: {
    getActive: jest.fn(),
    updateSlotStatus: jest.fn(),
    adapt: jest.fn(),
    getHistory: jest.fn().mockResolvedValue([]),
    archiveActive: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('@/api/auth.api', () => ({
  authApi: {
    getMe: jest.fn(),
    updateMe: jest.fn(),
  },
}));

jest.mock('@/hooks/useSoundPreference', () => ({
  useSoundPreference: () => ({
    play: jest.fn(),
  }),
}));

jest.mock('@/lib/confetti', () => ({
  fireCelebrationConfetti: jest.fn(),
}));

describe('Timetable Study Window Synchronization & Future Session Locking', () => {
  let queryClient: QueryClient;

  const today = new Date();
  const todayIso = dayKey(today);

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowIso = dayKey(tomorrow);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayIso = dayKey(yesterday);

  const mockUser: StudentProfile = {
    id: 'user-1',
    firebaseUid: 'mock-uid-1',
    name: 'Aswini Pavan',
    fullName: 'Aswini Pavan',
    email: 'aswini@example.com',
    preferredStudyTime: 'EVENING',
    availableHoursPerDay: 1,
    isPremium: false,
    createdAt: '2026-08-31T00:00:00Z',
  };

  const mockSlots = [
    {
      id: 'slot-today',
      subject: { id: 'sub-1', name: 'Applied Mathematics', color: '#00e5c0' },
      date: todayIso,
      dayOfWeek: 0,
      startTime: '17:00:00',
      endTime: '18:00:00',
      durationMinutes: 60,
      topic: 'Vector Calculus',
      status: 'pending' as const,
      isCompleted: false,
      hasEvidence: true,
      evidenceStatus: 'APPROVED' as const,
    },
    {
      id: 'slot-future',
      subject: { id: 'sub-2', name: 'Computer Networks', color: '#3b82f6' },
      date: tomorrowIso,
      dayOfWeek: 1,
      startTime: '17:00:00',
      endTime: '18:00:00',
      durationMinutes: 60,
      topic: 'TCP Handshake & Congestion',
      status: 'pending' as const,
      isCompleted: false,
    },
    {
      id: 'slot-past',
      subject: { id: 'sub-3', name: 'Database Systems', color: '#ec4899' },
      date: yesterdayIso,
      dayOfWeek: 6,
      startTime: '17:00:00',
      endTime: '18:00:00',
      durationMinutes: 60,
      topic: 'Indexing & B-Trees',
      status: 'pending' as const,
      isCompleted: false,
    },
  ];

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });

    useAuthStore.setState({
      user: mockUser,
      isAuthenticated: true,
      isPremium: false,
    });
    (authApi.getMe as jest.Mock).mockResolvedValue(mockUser);
    (timetableApi.getActive as jest.Mock).mockResolvedValue({
      id: 'tt-1',
      weekStartDate: todayIso,
      isActive: true,
      slots: mockSlots,
    });
    (timetableApi.updateSlotStatus as jest.Mock).mockResolvedValue({
      id: 'slot-today',
      status: 'completed',
      isCompleted: true,
    });
  });

  afterEach(() => {
    window.history.replaceState(null, '', '/');
    jest.clearAllMocks();
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <TimetablePage />
        </ToastProvider>
      </QueryClientProvider>
    );

  it('offers setup links when there is no timetable', async () => {
    (timetableApi.getActive as jest.Mock).mockResolvedValue(null);
    renderComponent();
    expect(await screen.findByRole('link', { name: 'Set your study hours' })).toHaveAttribute(
      'href', '/settings#section-study-preferences'
    );
    expect(screen.getByRole('link', { name: 'Add or review subjects' })).toHaveAttribute('href', '/subjects');
  });

  it('switches between agenda and calendar without duplicating or unlocking sessions', async () => {
    renderComponent();
    const agenda = await screen.findByRole('button', { name: 'Agenda' });
    const calendar = screen.getByRole('button', { name: 'Calendar' });
    expect(agenda).toHaveAttribute('aria-pressed', 'true');
    for (const button of [calendar, agenda]) {
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getByTestId('slot-card-slot-today')).toBeInTheDocument();
      expect(screen.getByTestId('future-badge-slot-future')).toBeInTheDocument();
    }
  });

  it('opens a future session from the dashboard without unlocking completion', async () => {
    window.history.replaceState(null, '', '/timetable?slot=slot-future');
    renderComponent();
    expect(await screen.findByTestId('modal-topic-title')).toHaveTextContent('TCP Handshake');
    expect(screen.getByTestId('modal-future-locked-banner')).toBeInTheDocument();
    expect(timetableApi.updateSlotStatus).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('close-slot-modal-btn'));
    expect(window.location.search).toBe('');
  });

  it('ignores a session link outside the active plan', async () => {
    window.history.replaceState(null, '', '/timetable?slot=unknown');
    renderComponent();
    await screen.findByTestId('slot-card-slot-today');
    expect(screen.queryByTestId('slot-detail-modal')).not.toBeInTheDocument();
  });

  describe('Issue 1: Dynamic Daily Study Window Calculation', () => {
    it('calculates study window correctly for 1h, 2h, 3h, 4h at 5:00 PM (EVENING)', () => {
      expect(calcStudyPeriod('EVENING', 1).label).toBe('5:00 PM – 6:00 PM');
      expect(calcStudyPeriod('EVENING', 2).label).toBe('5:00 PM – 7:00 PM');
      expect(calcStudyPeriod('EVENING', 3).label).toBe('5:00 PM – 8:00 PM');
      expect(calcStudyPeriod('EVENING', 4).label).toBe('5:00 PM – 9:00 PM');
    });

    it('calculates study window correctly for MORNING (6:00 AM) and AFTERNOON (12:00 PM)', () => {
      expect(calcStudyPeriod('MORNING', 2).label).toBe('6:00 AM – 8:00 AM');
      expect(calcStudyPeriod('AFTERNOON', 3).label).toBe('12:00 PM – 3:00 PM');
    });

    it('renders timetable study window banner dynamically based on student profile', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByTestId('study-window-banner')).toBeInTheDocument();
      });

      // 1 hour / day at EVENING (5:00 PM)
      expect(screen.getByTestId('study-window-range')).toHaveTextContent('5:00 PM – 6:00 PM');
      expect(screen.getByTestId('study-window-meta')).toHaveTextContent('5:00 PM start, 1h/day');
    });

    it('immediately updates timetable study window banner when student profile updates to 2h/day', async () => {
      const updatedUser: StudentProfile = {
        ...mockUser,
        preferredStudyTime: 'EVENING',
        availableHoursPerDay: 2,
      };

      (authApi.getMe as jest.Mock).mockResolvedValue(updatedUser);
      useAuthStore.setState({ user: updatedUser });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByTestId('study-window-range')).toHaveTextContent('5:00 PM – 7:00 PM');
      });
      expect(screen.getByTestId('study-window-meta')).toHaveTextContent('5:00 PM start, 2h/day');
    });
  });

  describe('Issue 2: Future Session Locking', () => {
    it('correctly categorizes past, today, and future dates', () => {
      expect(isFutureSlot(todayIso, today)).toBe(false);
      expect(isFutureSlot(yesterdayIso, today)).toBe(false);
      expect(isFutureSlot(tomorrowIso, today)).toBe(true);
      expect(formatFutureAvailability(tomorrowIso, today)).toBe('Available tomorrow');
    });

    it('renders lock indicator on future slot and disables quick toggle', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByTestId('slot-card-slot-future')).toBeInTheDocument();
      });

      // Future slot has lock badge
      expect(screen.getByTestId('future-badge-slot-future')).toBeInTheDocument();
      expect(screen.getByTestId('future-badge-slot-future')).toHaveTextContent(/Locked · Available tomorrow/i);

      // Future slot quick-toggle button is disabled
      const futureToggle = screen.getByTestId('quick-toggle-slot-future');
      expect(futureToggle).toBeDisabled();

      // Clicking future toggle does not call API
      fireEvent.click(futureToggle);
      expect(timetableApi.updateSlotStatus).not.toHaveBeenCalled();
    });

    it('allows completing today and past sessions', async () => {
      renderComponent();

      await waitFor(() => {
        expect(screen.getByTestId('slot-card-slot-today')).toBeInTheDocument();
      });

      const todayToggle = screen.getByTestId('quick-toggle-slot-today');
      expect(todayToggle).not.toBeDisabled();

      fireEvent.click(todayToggle);
      await waitFor(() => {
        expect(timetableApi.updateSlotStatus).toHaveBeenCalledWith('slot-today');
      });
    });
  });

  describe('Issue 3: Study Proof Approval & Completion State Persistence', () => {
    it('approves evidence and marks slot as completed without double-toggling back to incomplete', async () => {
      const slotWithoutEvidence = {
        ...mockSlots[0],
        id: 'slot-unverified',
        hasEvidence: false,
        evidenceStatus: undefined,
      };

      (timetableApi.getActive as jest.Mock).mockResolvedValue({
        id: 'tt-1',
        weekStartDate: todayIso,
        isActive: true,
        slots: [slotWithoutEvidence, mockSlots[1], mockSlots[2]],
      });

      (evidenceApi.uploadEvidence as jest.Mock).mockResolvedValue({
        id: 'ev-test-1',
        slotId: 'slot-unverified',
        fileName: 'math_proof.pdf',
        fileUrl: 'http://test/math.pdf',
        verificationStatus: 'APPROVED',
        score: 95,
        summary: 'Complete topic notes verified.',
        matchedTopics: ['Calculus'],
        missingTopics: [],
        feedback: 'Great job.',
        confidence: 98,
        isUsedForCompletion: false,
      });
      (evidenceApi.approveCompletion as jest.Mock).mockResolvedValue({
        ...slotWithoutEvidence,
        isCompleted: true,
        status: 'completed',
        hasEvidence: true,
        evidenceStatus: 'APPROVED',
        evidenceScore: 95,
      });

      renderComponent();

      await waitFor(() => {
        expect(screen.getByTestId('slot-card-slot-unverified')).toBeInTheDocument();
      });

      // Click slot to open SlotDetailModal
      fireEvent.click(screen.getByTestId('slot-card-slot-unverified'));

      await waitFor(() => {
        expect(screen.getByTestId('slot-detail-modal')).toBeInTheDocument();
      });

      // Upload evidence file
      const fileInput = screen.getByTestId('modal-evidence-file-input');
      const fakeFile = new File(['proof contents'], 'math_proof.pdf', { type: 'application/pdf' });
      fireEvent.change(fileInput, { target: { files: [fakeFile] } });

      // Wait for APPROVED status
      const approveBtn = await screen.findByTestId('modal-approve-and-complete-btn');
      expect(approveBtn).toBeInTheDocument();

      // Click Approve & Complete
      fireEvent.click(approveBtn);

      await waitFor(() => {
        // Assert approveCompletion was called
        expect(evidenceApi.approveCompletion).toHaveBeenCalledWith('slot-unverified', 'ev-test-1');
        // Assert timetableApi.updateSlotStatus was NOT called (preventing toggle reversal!)
        expect(timetableApi.updateSlotStatus).not.toHaveBeenCalled();
      });
    });
  });
});
