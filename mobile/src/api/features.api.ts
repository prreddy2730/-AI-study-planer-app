import apiClient from './apiClient';
import {CONFIG} from '@/constants/config';
import type {ApiResponse} from '@/types/api.types';

export interface RoomQuizBattle {
  id: string;
  roomCode: string;
  startedByName: string;
  materialId?: string;
  topic: string;
  totalQuestions: number;
  status: string;
  questions: Array<{
    id: number;
    question: string;
    options: string[];
    correctOptionIndex?: number | null;
    explanation?: string | null;
  }>;
  leaderboard: Array<{
    rank: number;
    studentId: string;
    studentName: string;
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    timeTakenSeconds?: number;
    submittedAt?: string;
  }>;
  hasSubmitted?: boolean;
  myScorePercent?: number | null;
  createdAt?: string;
}

export interface FocusAnalytics {
  todayFocusMinutes: number;
  weekFocusMinutes: number;
  totalFocusMinutes: number;
  totalBreakMinutes: number;
  completedBlocks: number;
  totalDistractions: number;
  focusEfficiencyScore: number;
  favoriteSoundscape?: string;
  currentStreak: number;
  recentSessions: Array<{
    id: string;
    subjectId?: string;
    topic?: string;
    mode: string;
    focusMinutes: number;
    breakMinutes: number;
    completedBlocks: number;
    distractionCount: number;
    soundscape?: string;
    completed: boolean;
    startedAt: string;
  }>;
}

export interface CalendarSyncInfo {
  feedToken: string;
  feedPath: string;
  activeSlotsCount: number;
  upcomingExamsCount: number;
  upcomingGoogleEvents?: Array<{
    id: string;
    title: string;
    type: string;
    startLabel: string;
    googleCalendarUrl: string;
  }>;
  reminders: Array<{
    id: string;
    title: string;
    reminderType: string;
    remindAt: string;
    leadMinutes?: number;
    isEnabled?: boolean;
    notes?: string;
  }>;
}

export interface MockExam {
  id: string;
  subjectId?: string;
  examId?: string;
  title: string;
  syllabusTopics?: string;
  durationMinutes: number;
  totalMarks: number;
  status: 'READY' | 'COMPLETED' | string;
  sections?: Array<{
    name: string;
    focusArea?: string;
    questionCount: number;
    totalMarks: number;
  }>;
  questions: Array<{
    id: number;
    section: string;
    topic: string;
    marks: number;
    difficulty?: string;
    question: string;
    options: string[];
    correctOptionIndex?: number | null;
    explanation?: string | null;
  }>;
  scorePercent?: number | null;
  earnedMarks?: number | null;
  sectionBreakdown?: Array<{
    section: string;
    correctCount: number;
    totalCount: number;
    earnedMarks: number;
    maxMarks: number;
    accuracyPercent: number;
  }>;
  weakTopics?: Array<{
    topic: string;
    accuracyPercent: number;
    wrongCount: number;
    recommendation: string;
  }>;
  diagnosisSummary?: string;
  timeSpentSeconds?: number;
  submittedAnswers?: Record<string, number>;
  completedAt?: string | null;
  createdAt?: string;
}

export const roomBattleApi = {
  getBattle: async (code: string): Promise<RoomQuizBattle | null> => {
    const res = await apiClient.get<ApiResponse<RoomQuizBattle | null>>(`/api/study-rooms/${code}/battle`);
    return res.data?.data ?? null;
  },
  launchBattle: async (code: string, payload?: {materialId?: string; topic?: string}): Promise<RoomQuizBattle> => {
    const res = await apiClient.post<ApiResponse<RoomQuizBattle>>(
      `/api/study-rooms/${code}/battle`,
      payload ?? {},
      {timeout: CONFIG.AI_REQUEST_TIMEOUT_MS},
    );
    return res.data.data;
  },
  submitBattle: async (
    code: string,
    battleId: string,
    selectedAnswers: Record<string, number>,
    timeTakenSeconds: number,
  ): Promise<RoomQuizBattle> => {
    const res = await apiClient.post<ApiResponse<RoomQuizBattle>>(
      `/api/study-rooms/${code}/battle/${battleId}/submit`,
      {selectedAnswers, timeTakenSeconds},
    );
    return res.data.data;
  },
  deleteBattle: async (code: string, battleId: string): Promise<void> => {
    await apiClient.delete(`/api/study-rooms/${code}/battle/${battleId}`);
  },
};

export const focusApi = {
  logSession: async (payload: {
    subjectId?: string;
    topic?: string;
    mode?: string;
    focusMinutes: number;
    breakMinutes?: number;
    completedBlocks?: number;
    distractionCount?: number;
    soundscape?: string;
    completed?: boolean;
  }) => {
    const res = await apiClient.post<ApiResponse<unknown>>('/api/focus/sessions', payload);
    return res.data.data;
  },
  getAnalytics: async (): Promise<FocusAnalytics> => {
    const res = await apiClient.get<ApiResponse<FocusAnalytics>>('/api/focus/analytics');
    return res.data.data;
  },
  updateSession: async (
    sessionId: string,
    payload: {topic?: string; mode?: string; focusMinutes?: number; breakMinutes?: number; distractionCount?: number},
  ) => {
    const res = await apiClient.put<ApiResponse<FocusAnalytics['recentSessions'][number]>>(
      `/api/focus/sessions/${sessionId}`,
      payload,
    );
    return res.data.data;
  },
  deleteSession: async (sessionId: string): Promise<void> => {
    await apiClient.delete(`/api/focus/sessions/${sessionId}`);
  },
};

export const calendarApi = {
  getSyncInfo: async (): Promise<CalendarSyncInfo> => {
    const res = await apiClient.get<ApiResponse<CalendarSyncInfo>>('/api/calendar/sync-info');
    return res.data.data;
  },
  rotateToken: async (): Promise<{feedToken: string; feedPath: string}> => {
    const res = await apiClient.post<ApiResponse<{feedToken: string; feedPath: string}>>('/api/calendar/token/rotate');
    return res.data.data;
  },
  importExternalIcs: async (
    icsContent: string,
  ): Promise<Array<{summary: string; start: string; end: string; conflict?: string}>> => {
    const res = await apiClient.post<
      ApiResponse<Array<{summary: string; start: string; end: string; conflict?: string}>>
    >('/api/calendar/import-ics', {icsContent});
    return res.data.data;
  },
  exportIcsText: async (tz?: string): Promise<string> => {
    const res = await apiClient.get<string>('/api/calendar/export.ics', {
      params: tz ? {tz} : undefined,
      responseType: 'text',
    });
    return typeof res.data === 'string' ? res.data : String(res.data ?? '');
  },
  createReminder: async (payload: {title: string; reminderType: string; remindAt: string; leadMinutes?: number; notes?: string}) => {
    const res = await apiClient.post<ApiResponse<CalendarSyncInfo['reminders'][number]>>('/api/calendar/reminders', payload);
    return res.data.data;
  },
  updateReminder: async (
    id: string,
    payload: {title?: string; reminderType?: string; remindAt?: string; leadMinutes?: number; isEnabled?: boolean; notes?: string},
  ) => {
    const res = await apiClient.put<ApiResponse<CalendarSyncInfo['reminders'][number]>>(`/api/calendar/reminders/${id}`, payload);
    return res.data.data;
  },
  deleteReminder: async (id: string) => {
    await apiClient.delete(`/api/calendar/reminders/${id}`);
  },
};

export const mockExamApi = {
  generate: async (payload: {examId?: string; subjectId?: string; durationMinutes?: number; questionCount?: number; syllabusTopics?: string}): Promise<MockExam> => {
    const res = await apiClient.post<ApiResponse<MockExam>>(
      '/api/mock-exams/generate',
      payload,
      {timeout: CONFIG.AI_REQUEST_TIMEOUT_MS},
    );
    return res.data.data;
  },
  list: async (): Promise<MockExam[]> => {
    const res = await apiClient.get<ApiResponse<MockExam[]>>('/api/mock-exams');
    return res.data.data;
  },
  submit: async (id: string, answers: Record<string, number>, timeSpentSeconds: number): Promise<MockExam> => {
    const res = await apiClient.post<ApiResponse<MockExam>>(`/api/mock-exams/${id}/submit`, {
      answers,
      timeSpentSeconds,
    });
    return res.data.data;
  },
  update: async (id: string, payload: {title?: string; syllabusTopics?: string}): Promise<MockExam> => {
    const res = await apiClient.put<ApiResponse<MockExam>>(`/api/mock-exams/${id}`, payload);
    return res.data.data;
  },
  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/mock-exams/${id}`);
  },
};
