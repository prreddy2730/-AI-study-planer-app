/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StudyRoomPage from '@/app/(dashboard)/study-together/[code]/page';
import { studyRoomApi } from '@/api/studyRoom.api';
import { useAuthStore } from '@/stores/authStore';

// Mock clipboard & media devices
const mockTrack = {
  enabled: true,
  readyState: 'live',
  stop: jest.fn(),
  onended: null as any,
};

const mockStream = {
  getTracks: jest.fn().mockReturnValue([mockTrack]),
  getVideoTracks: jest.fn().mockReturnValue([mockTrack]),
  getAudioTracks: jest.fn().mockReturnValue([mockTrack]),
  addTrack: jest.fn(),
  removeTrack: jest.fn(),
};

const mockDevices = [
  { deviceId: 'mic-1', kind: 'audioinput', label: 'HyperX QuadCast' },
  { deviceId: 'cam-1', kind: 'videoinput', label: 'Logitech C920 HD Pro' },
];

Object.assign(navigator, {
  clipboard: {
    writeText: jest.fn().mockResolvedValue(undefined),
  },
  mediaDevices: {
    getUserMedia: jest.fn().mockResolvedValue(mockStream),
    getDisplayMedia: jest.fn().mockResolvedValue(mockStream),
    enumerateDevices: jest.fn().mockResolvedValue(mockDevices),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  },
});

window.HTMLMediaElement.prototype.play = jest.fn().mockResolvedValue(undefined);

(window as any).AudioContext = jest.fn().mockImplementation(() => ({
  createAnalyser: () => ({
    fftSize: 256,
    smoothingTimeConstant: 0.4,
    frequencyBinCount: 128,
    getByteFrequencyData: jest.fn(),
  }),
  createMediaStreamSource: () => ({
    connect: jest.fn(),
  }),
  close: jest.fn().mockResolvedValue(undefined),
  suspend: jest.fn().mockResolvedValue(undefined),
  resume: jest.fn().mockResolvedValue(undefined),
  state: 'running',
}));

// Mock Next.js router & params
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: jest.fn(),
    prefetch: jest.fn(),
  }),
  useParams: () => ({ code: 'ROOM-1234' }),
}));

// Mock API
jest.mock('@/lib/apiClient', () => ({ apiClient: { post: jest.fn() } }));
jest.mock('@/api/studyRoom.api', () => ({
  studyRoomApi: {
    getRoom: jest.fn(),
    getMessages: jest.fn(),
    sendMessage: jest.fn(),
    leaveRoom: jest.fn(),
    endRoom: jest.fn(),
  },
}));

jest.mock('@/hooks/useBackendHealth', () => ({
  useBackendHealth: () => ({ isReady: true }),
}));

describe('Study Room Workspace Tests', () => {
  let queryClient: QueryClient;

  const mockUser = {
    id: 'student-me',
    name: 'Aswin Kumar',
    email: 'aswin@example.com',
  };

  const mockRoom = {
    id: 'room-1',
    roomCode: 'ROOM-1234',
    ownerId: 'student-me',
    ownerName: 'Aswin Kumar',
    subjectId: 'sub-1',
    subjectName: 'Computer Architecture',
    topic: 'Pipelining & Hazards',
    durationMinutes: 50,
    maxParticipants: 4,
    currentParticipantsCount: 2,
    status: 'ACTIVE',
    secondsRemaining: 1800,
    createdAt: '2026-09-18T10:00:00Z',
    expiresAt: '2026-09-18T10:50:00Z',
    participants: [
      {
        id: 'part-1',
        studentId: 'student-me',
        studentName: 'Aswin Kumar',
        isOwner: true,
        joinedAt: '2026-09-18T10:00:00Z',
      },
      {
        id: 'part-2',
        studentId: 'student-peer',
        studentName: 'David Miller',
        isOwner: false,
        joinedAt: '2026-09-18T10:02:00Z',
      },
    ],
    recentMessages: [
      {
        id: 'msg-1',
        senderId: 'student-peer',
        senderName: 'David Miller',
        message: 'Hello everyone! Ready for pipelining.',
        isAi: false,
        createdAt: '2026-09-18T10:05:00Z',
      },
      {
        id: 'msg-2',
        senderId: 'student-me',
        senderName: 'Aswin Kumar',
        message: 'Let us ask the AI tutor about data hazards.',
        isAi: false,
        createdAt: '2026-09-18T10:06:00Z',
      },
      {
        id: 'msg-3',
        senderId: 'ai-tutor',
        senderName: 'AI Tutor',
        message: `### Data Hazard Summary
Data hazards occur when instructions exhibit data dependence.

| Hazard Type | Cause | Prevention |
|---|---|---|
| RAW (Read After Write) | True dependence | Forwarding / Stall |
| WAR (Write After Read) | Anti-dependence | Register renaming |

**Formula:**
\\( \\text{Speedup} = \\frac{\\text{CPI}_{\\text{unpipelined}}}{\\text{CPI}_{\\text{pipelined}}} \\)`,
        isAi: true,
        createdAt: '2026-09-18T10:07:00Z',
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    useAuthStore.setState({
      user: mockUser as any,
      isAuthenticated: true,
    });

    (studyRoomApi.getRoom as jest.Mock).mockResolvedValue(mockRoom);
    (studyRoomApi.getMessages as jest.Mock).mockResolvedValue(mockRoom.recentMessages);
    (studyRoomApi.sendMessage as jest.Mock).mockImplementation(async (code, message, isAi) => ({
      id: 'msg-new',
      senderId: 'student-me',
      senderName: 'Aswin Kumar',
      message,
      isAi: Boolean(isAi),
      createdAt: new Date().toISOString(),
    }));
  });

  test('Renders room header, subject name, topic, and copyable room code', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Computer Architecture')).toBeInTheDocument();
      expect(screen.getByText('Pipelining & Hazards')).toBeInTheDocument();
      expect(screen.getByText('ROOM-1234')).toBeInTheDocument();
      expect(screen.getByText('30:00')).toBeInTheDocument();
    });

    const codePill = screen.getByRole('button', { name: /copy room code/i });
    fireEvent.click(codePill);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('ROOM-1234');
  });

  test('Renders video stage with self tile and peer tiles', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText(/You \(Host\)/i)).toBeInTheDocument();
      expect(screen.getAllByText('David Miller').length).toBeGreaterThanOrEqual(1);
    });
  });

  test('Toggles microphone and camera media controls with user permissions', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    // Initial state: starts cleanly muted and camera off without unprompted errors
    const micBtn = await screen.findByRole('button', { name: /unmute microphone/i });
    expect(micBtn).toBeInTheDocument();
    fireEvent.click(micBtn);

    // When allowed, mic becomes active
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /mute microphone/i })).toBeInTheDocument();
    });

    // Muting disables mic again
    const muteBtn = screen.getByRole('button', { name: /mute microphone/i });
    fireEvent.click(muteBtn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /unmute microphone/i })).toBeInTheDocument();
    });

    // Camera toggle flow
    const camBtn = screen.getByRole('button', { name: /turn on camera/i });
    expect(camBtn).toBeInTheDocument();
    fireEvent.click(camBtn);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /turn off camera/i })).toBeInTheDocument();
    });

    // Stop video
    const stopCamBtn = screen.getByRole('button', { name: /turn off camera/i });
    fireEvent.click(stopCamBtn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /turn on camera/i })).toBeInTheDocument();
    });
  });

  test('Shows recoverable error alert when camera or microphone permission is denied', async () => {
    (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValueOnce({
      name: 'NotAllowedError',
      message: 'Permission denied by user',
    });

    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    const micBtn = await screen.findByRole('button', { name: /unmute microphone/i });
    fireEvent.click(micBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getByText(/Microphone access was blocked/i)).toBeInTheDocument();
    });

    // Dismiss alert
    const dismissBtn = screen.getByRole('button', { name: /dismiss alert/i });
    fireEvent.click(dismissBtn);

    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  test('Starts and stops screen sharing / presentation mode', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    const presentBtn = await screen.findByRole('button', { name: /share screen \/ material/i });
    expect(presentBtn).toBeInTheDocument();
    fireEvent.click(presentBtn);

    await waitFor(() => {
      expect(screen.getByText(/PRESENTING · Local Screen \/ Window \/ Tab/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /stop screen sharing/i })).toBeInTheDocument();
    });

    // Toggle presentation layout view mode (Focus vs Side-by-Side)
    const viewToggleBtn = screen.getByTitle('Switch Presentation View');
    expect(viewToggleBtn).toBeInTheDocument();
    fireEvent.click(viewToggleBtn);

    // Stop presenting
    const stopBtn = screen.getByRole('button', { name: /stop screen sharing/i });
    fireEvent.click(stopBtn);

    await waitFor(() => {
      expect(screen.queryByText(/PRESENTING · Local Screen \/ Window \/ Tab/i)).not.toBeInTheDocument();
    });
  });

  test('Renders rich AI Tutor message with markdown headings, tables, and math', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('study-room-ai-message')).toBeInTheDocument();
      expect(screen.getByText(/Data Hazard Summary/i)).toBeInTheDocument();
      expect(screen.getByText(/RAW \(Read After Write\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Forwarding \/ Stall/i)).toBeInTheDocument();
    });
  });

  test('Switches between Chat & AI tab and Participants tab', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /chat & ai/i })).toBeInTheDocument();
    });

    const participantsTabBtn = screen.getByRole('tab', { name: /participants/i });
    fireEvent.click(participantsTabBtn);

    expect(screen.getByText('2 Active in Room')).toBeInTheDocument();
    expect(screen.getAllByText(/David Miller/i).length).toBeGreaterThanOrEqual(1);
  });

  test('Submits message via AI composer and sends to backend', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    const textarea = await screen.findByPlaceholderText(/Type a message or @ai question/i);
    fireEvent.change(textarea, { target: { value: '@ai Explain branch prediction' } });

    const sendBtn = screen.getByRole('button', { name: /send message/i });
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(studyRoomApi.sendMessage).toHaveBeenCalledWith(
        'ROOM-1234',
        '@ai Explain branch prediction',
        true
      );
    });
  });

  test('Toggles collaboration rail collapse and expand', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    const toggleBtn = await screen.findByRole('button', { name: /collapse collaboration rail/i });
    fireEvent.click(toggleBtn);

    expect(screen.getByRole('button', { name: /expand collaboration rail/i })).toBeInTheDocument();
  });

  test('Prompts confirmation before ending session for all participants', async () => {
    (studyRoomApi.endRoom as jest.Mock).mockResolvedValue(undefined);

    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    const endSessionBtn = await screen.findByRole('button', { name: /end session/i });
    fireEvent.click(endSessionBtn);

    expect(screen.getByRole('heading', { level: 3, name: /end study session\?/i })).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /end session for all/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(studyRoomApi.endRoom).toHaveBeenCalledWith('ROOM-1234');
      expect(mockPush).toHaveBeenCalledWith('/study-together');
    });
  });

  test('Opens Settings & Diagnostics modal, switches devices, views telemetry, and copies report', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <StudyRoomPage />
      </QueryClientProvider>
    );

    const settingsBtn = await screen.findByRole('button', { name: /audio, camera & hardware diagnostics/i });
    fireEvent.click(settingsBtn);

    expect(screen.getByRole('heading', { level: 3, name: /hardware & diagnostics/i })).toBeInTheDocument();

    // Verify Devices tab inputs
    const audioSelect = screen.getByLabelText(/microphone \/ audio input/i);
    expect(audioSelect).toBeInTheDocument();

    const videoSelect = screen.getByLabelText(/camera \/ video input/i);
    expect(videoSelect).toBeInTheDocument();

    // Switch to telemetry tab
    const telemetryTabBtn = screen.getByRole('button', { name: /diagnostics telemetry/i });
    fireEvent.click(telemetryTabBtn);

    expect(screen.getByText(/secure context/i)).toBeInTheDocument();
    expect(screen.getByText(/mediadevices api/i)).toBeInTheDocument();

    // Copy diagnostic report
    const copyReportBtn = screen.getByRole('button', { name: /copy full diagnostic telemetry json/i });
    fireEvent.click(copyReportBtn);

    expect(navigator.clipboard.writeText).toHaveBeenCalled();

    // Close modal
    const doneBtn = screen.getByRole('button', { name: /done/i });
    fireEvent.click(doneBtn);

    await waitFor(() => {
      expect(screen.queryByRole('heading', { level: 3, name: /hardware & diagnostics/i })).not.toBeInTheDocument();
    });
  });
});
