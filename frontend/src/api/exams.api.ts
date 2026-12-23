import { apiClient } from '@/lib/apiClient';
import { Exam, Subject } from '@/types/api.types';

export interface BackendExamResponse {
  id: string;
  subjectId?: string;
  subject?: {
    id?: string;
    subjectName?: string;
    name?: string;
    subjectCode?: string;
    credits?: number;
    difficultyLevel?: number;
    semester?: number;
    color?: string;
    icon?: string;
    targetHours?: number;
    studentId?: string;
  } | string;
  examName?: string;
  examDate: string;
  examType?: string;
  durationHours?: number;
  syllabusCovered?: string;
  difficulty?: 'easy' | 'medium' | 'hard' | string;
  notes?: string;
  daysRemaining?: number;
  isCompleted?: boolean;
}

/**
 * Normalizes backend ExamResponse to the canonical frontend Exam model.
 * Ensures `subjectId` and `subject.name` are always populated for cross-module consistency.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapExamFromBackend(raw: any): Exam {
  if (!raw || typeof raw !== 'object') return raw;

  let subjectId = raw.subjectId || '';
  let subjectName = '';
  let subjectObj: Subject | undefined = undefined;

  if (raw.subject && typeof raw.subject === 'object') {
    subjectId = subjectId || raw.subject.id || '';
    subjectName = raw.subject.name || raw.subject.subjectName || '';
    subjectObj = {
      id: raw.subject.id || subjectId,
      name: subjectName,
      studentId: raw.subject.studentId || '',
      subjectCode: raw.subject.subjectCode,
      credits: raw.subject.credits,
      semester: raw.subject.semester,
      difficultyLevel: raw.subject.difficultyLevel,
      color: raw.subject.color,
      icon: raw.subject.icon,
      targetHours: raw.subject.targetHours,
    };
  } else if (typeof raw.subject === 'string' && raw.subject.trim()) {
    subjectName = raw.subject.trim();
  }

  const rawDiff = (raw.difficulty || 'medium').toLowerCase();
  const difficulty: 'easy' | 'medium' | 'hard' =
    rawDiff === 'easy' || rawDiff === 'hard' ? rawDiff : 'medium';

  return {
    id: raw.id,
    subjectId,
    subject: subjectObj,
    examName: raw.examName || subjectName || '',
    examDate: raw.examDate,
    examType: raw.examType,
    durationHours: raw.durationHours,
    syllabusCovered: raw.syllabusCovered,
    difficulty,
    notes: raw.notes,
    daysRemaining: raw.daysRemaining,
    isCompleted: raw.isCompleted ?? false,
  };
}

export const examsApi = {
  create: async (data: Partial<Exam>): Promise<Exam> => {
    const response = await apiClient.post('/api/exams/', {
      subjectId: data.subjectId,
      examName: data.examName,
      examDate: data.examDate,
      examType: data.examType,
      durationHours: data.durationHours,
      syllabusCovered: data.syllabusCovered,
      difficulty: data.difficulty,
      notes: data.notes,
    });
    const result = response.data.data ?? response.data;
    return mapExamFromBackend(result);
  },

  getUpcoming: async (): Promise<Exam[]> => {
    const response = await apiClient.get('/api/exams/upcoming');
    const data = response.data.data ?? response.data;
    return Array.isArray(data) ? data.map(mapExamFromBackend) : [];
  },

  getAll: async (): Promise<Exam[]> => {
    const response = await apiClient.get('/api/exams/');
    const data = response.data.data ?? response.data;
    return Array.isArray(data) ? data.map(mapExamFromBackend) : [];
  },

  getHistory: async (): Promise<Exam[]> => {
    const response = await apiClient.get('/api/exams/history');
    const data = response.data.data ?? response.data;
    return Array.isArray(data) ? data.map(mapExamFromBackend) : [];
  },

  markComplete: async (id: string): Promise<Exam> => {
    if (!id || id === 'undefined') {
      throw new Error('Valid exam ID is required to mark complete');
    }
    const response = await apiClient.patch(`/api/exams/${id}/complete`);
    const result = response.data.data ?? response.data;
    return mapExamFromBackend(result);
  },

  update: async (id: string, data: Partial<Exam>): Promise<Exam> => {
    if (!id || id === 'undefined') {
      throw new Error('Valid exam ID is required for update');
    }
    const response = await apiClient.put(`/api/exams/${id}`, {
      subjectId: data.subjectId,
      examName: data.examName,
      examDate: data.examDate,
      examType: data.examType,
      durationHours: data.durationHours,
      syllabusCovered: data.syllabusCovered,
      difficulty: data.difficulty,
      notes: data.notes,
    });
    const result = response.data.data ?? response.data;
    return mapExamFromBackend(result);
  },

  remove: async (id: string): Promise<void> => {
    if (!id || id === 'undefined') {
      throw new Error('Valid exam ID is required for deletion');
    }
    await apiClient.delete(`/api/exams/${id}`);
  },
};
