const mockStorageMap = new Map<string, string>();

jest.mock('react-native-encrypted-storage', () => ({
  setItem: jest.fn(async (key: string, val: string) => {
    mockStorageMap.set(key, val);
  }),
  getItem: jest.fn(async (key: string) => mockStorageMap.get(key) ?? null),
  removeItem: jest.fn(async (key: string) => {
    mockStorageMap.delete(key);
  }),
}));

jest.mock('@/auth/firebaseAuth', () => ({
  firebaseSignOut: jest.fn(async () => {}),
  getCurrentIdToken: jest.fn(async () => null),
  restoreGoogleSessionQuietly: jest.fn(async () => null),
}));

const mockPost = jest.fn();
const mockGet = jest.fn();

jest.mock('@/api/apiClient', () => ({
  __esModule: true,
  default: {
    post: (...args: any[]) => mockPost(...args),
    get: (...args: any[]) => mockGet(...args),
  },
}));

import {
  saveSessionData,
  getStoredSession,
  clearSessionData,
} from '@/auth/tokenStorage';
import {useAuthStore} from '@/stores/authStore';
import {sendChatMessage, getChatHistory} from '@/api/ai.api';
import {DARK_PALETTE, LIGHT_PALETTE} from '@/stores/themeStore';

describe('Session Persistence, AI Chat Normalization & Theme Integrity', () => {
  beforeEach(async () => {
    mockStorageMap.clear();
    jest.clearAllMocks();
    await useAuthStore.getState().logout();
  });

  test('hydrateFromStorage immediately restores cached JWT and student across app reopen', async () => {
    const sampleStudent: any = {
      id: 'stu-101',
      email: 'aswin@example.com',
      fullName: 'ASWINIPAVAN',
      preferredStudyTime: 'EVENING',
      availableHoursPerDay: 4,
      studyStreak: 3,
    };

    await saveSessionData('jwt-token-xyz', sampleStudent);
    const cached = await getStoredSession();
    expect(cached?.token).toBe('jwt-token-xyz');
    expect(cached?.student.fullName).toBe('ASWINIPAVAN');

    const restored = await useAuthStore.getState().hydrateFromStorage();
    expect(restored).not.toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().isHydrating).toBe(false);
    expect(useAuthStore.getState().student?.id).toBe('stu-101');
  });

  test('clearSessionData and logout completely remove persisted credentials', async () => {
    await saveSessionData('jwt-token-xyz', {id: 'stu-1'} as any);
    await clearSessionData();
    expect(await getStoredSession()).toBeNull();
  });

  test('sendChatMessage extracts reply and falls back timestamp safely', async () => {
    mockPost.mockResolvedValue({
      data: {
        data: {
          reply: 'Here is your Quadratic Equations plan.',
          sessionId: 'sid-1',
        },
      },
    });

    const res = await sendChatMessage({
      message: 'What should I study today?',
      sessionId: 'sid-1',
    });

    expect(res.reply).toBe('Here is your Quadratic Equations plan.');
    expect(res.sessionId).toBe('sid-1');
    expect(res.timestamp).toBeTruthy();
  });

  test('sendChatMessage throws a readable error on blank AI reply', async () => {
    mockPost.mockResolvedValue({
      data: {
        data: {
          reply: '   ',
          sessionId: 'sid-1',
        },
      },
    });

    await expect(
      sendChatMessage({message: 'Hello', sessionId: 'sid-1'}),
    ).rejects.toThrow('empty response');
  });

  test('getChatHistory normalizes mixed-case role strings to user | assistant', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {id: 1, role: 'USER', message: 'Hi', sessionId: 's1', createdAt: '2026-12-14T10:00:00Z'},
          {id: 2, role: 'ASSISTANT', content: 'Hello!', sessionId: 's1', createdAt: '2026-12-14T10:00:02Z'},
        ],
      },
    });

    const items = await getChatHistory('s1');
    expect(items).toHaveLength(2);
    expect(items[0].role).toBe('user');
    expect(items[1].role).toBe('assistant');
    expect(items[1].message).toBe('Hello!');
  });

  test('DARK_PALETTE and LIGHT_PALETTE maintain exact schema parity', () => {
    expect(Object.keys(DARK_PALETTE).sort()).toEqual(
      Object.keys(LIGHT_PALETTE).sort(),
    );
  });
});
