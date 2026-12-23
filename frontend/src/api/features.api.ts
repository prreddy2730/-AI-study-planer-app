import { apiClient } from '@/lib/apiClient';
import {
  CalendarSyncInfo,
  FocusAnalytics,
  FocusSessionItem,
  MockExam,
  RoomQuizBattle,
} from '@/types/api.types';

export const roomBattleApi = {
  getBattle: async (code: string): Promise<RoomQuizBattle | null> => {
    const res = await apiClient.get(`/api/study-rooms/${code}/battle`);
    return res.data?.data ?? null;
  },
  launchBattle: async (code: string, payload?: { materialId?: string; topic?: string }): Promise<RoomQuizBattle> => {
    const res = await apiClient.post(`/api/study-rooms/${code}/battle`, payload ?? {}, { timeout: 60000 });
    return res.data?.data || res.data;
  },
  submitBattle: async (
    code: string,
    battleId: string,
    selectedAnswers: Record<string, number>,
    timeTakenSeconds: number
  ): Promise<RoomQuizBattle> => {
    const res = await apiClient.post(`/api/study-rooms/${code}/battle/${battleId}/submit`, {
      selectedAnswers,
      timeTakenSeconds,
    });
    return res.data?.data || res.data;
  },
  deleteBattle: async (code: string, battleId: string): Promise<void> => {
    await apiClient.delete(`/api/study-rooms/${code}/battle/${battleId}`);
  },
};

export const focusApi = {
  logSession: async (payload: {
    subjectId?: string;
    timetableSlotId?: string;
    topic?: string;
    mode?: string;
    focusMinutes: number;
    breakMinutes?: number;
    completedBlocks?: number;
    distractionCount?: number;
    soundscape?: string;
    completed?: boolean;
  }): Promise<FocusSessionItem> => {
    const res = await apiClient.post('/api/focus/sessions', payload);
    return res.data?.data || res.data;
  },
  getAnalytics: async (): Promise<FocusAnalytics> => {
    const res = await apiClient.get('/api/focus/analytics');
    return res.data?.data || res.data;
  },
  updateSession: async (
    sessionId: string,
    payload: { topic?: string; mode?: string; focusMinutes?: number; breakMinutes?: number; distractionCount?: number }
  ): Promise<FocusSessionItem> => {
    const res = await apiClient.put(`/api/focus/sessions/${sessionId}`, payload);
    return res.data?.data || res.data;
  },
  deleteSession: async (sessionId: string): Promise<void> => {
    await apiClient.delete(`/api/focus/sessions/${sessionId}`);
  },
};

export const calendarApi = {
  getSyncInfo: async (): Promise<CalendarSyncInfo> => {
    const res = await apiClient.get('/api/calendar/sync-info');
    return res.data?.data || res.data;
  },
  rotateToken: async (): Promise<{ feedToken: string; feedPath: string }> => {
    const res = await apiClient.post('/api/calendar/token/rotate');
    return res.data?.data || res.data;
  },
  importExternalIcs: async (
    icsContent: string
  ): Promise<Array<{ summary: string; start: string; end: string; conflict?: string }>> => {
    const res = await apiClient.post('/api/calendar/import-ics', { icsContent });
    return res.data?.data || [];
  },
  exportIcsFile: async (tz?: string): Promise<Blob> => {
    const res = await apiClient.get('/api/calendar/export.ics', {
      params: tz ? { tz } : undefined,
      responseType: 'blob',
    });
    return res.data;
  },
  createReminder: async (payload: {
    title: string;
    reminderType?: string;
    remindAt: string;
    leadMinutes?: number;
    notes?: string;
  }) => {
    const res = await apiClient.post('/api/calendar/reminders', payload);
    return res.data?.data || res.data;
  },
  updateReminder: async (
    id: string,
    payload: {
      title?: string;
      reminderType?: string;
      remindAt?: string;
      leadMinutes?: number;
      isEnabled?: boolean;
      notes?: string;
    }
  ) => {
    const res = await apiClient.put(`/api/calendar/reminders/${id}`, payload);
    return res.data?.data || res.data;
  },
  deleteReminder: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/calendar/reminders/${id}`);
  },
};

export const mockExamApi = {
  list: async (): Promise<MockExam[]> => {
    const res = await apiClient.get('/api/mock-exams');
    return res.data?.data || [];
  },
  generate: async (payload: {
    examId?: string;
    subjectId?: string;
    durationMinutes?: number;
    questionCount?: number;
    syllabusTopics?: string;
  }): Promise<MockExam> => {
    const res = await apiClient.post('/api/mock-exams/generate', payload, { timeout: 90000 });
    return res.data?.data || res.data;
  },
  submit: async (
    mockExamId: string,
    answers: Record<string, number>,
    timeSpentSeconds: number
  ): Promise<MockExam> => {
    const res = await apiClient.post(`/api/mock-exams/${mockExamId}/submit`, {
      answers,
      timeSpentSeconds,
    });
    return res.data?.data || res.data;
  },
  update: async (id: string, payload: { title?: string; syllabusTopics?: string }): Promise<MockExam> => {
    const res = await apiClient.put(`/api/mock-exams/${id}`, payload);
    return res.data?.data || res.data;
  },
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/mock-exams/${id}`);
  },
};
