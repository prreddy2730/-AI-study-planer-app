import type {SubjectResponse} from './student.types';

export type MaterialType =
  | 'PDF'
  | 'DOC'
  | 'DOCX'
  | 'IMAGE'
  | 'ASSIGNMENT'
  | 'DOCUMENT'
  | 'VIDEO'
  | 'LINK'
  | 'NOTES'
  | 'PAST_PAPER'
  | 'SYLLABUS'
  | 'OTHER';

export interface MaterialResponse {
  id: string;
  subjectId?: string;
  subjectName?: string;
  subject?: SubjectResponse;
  title: string;
  fileName?: string;
  fileUrl: string;
  fileType?: string;
  materialType?: MaterialType;
  fileSizeBytes?: number;
  aiSummary?: string;
  aiCategorizedSubject?: string;
  processingStatus?: string;
  extractedTopics?: string;
  extractedChapters?: string;
  extractedKeywords?: string;
  overallDifficulty?: string;
  difficultyScore?: number;
  difficultyReason?: string;
  errorMessage?: string;
  uploadedAt: string;
}

export interface MaterialUploadRequest {
  subjectId?: string;
  title: string;
  fileName?: string;
  textPreview?: string;
  materialType?: MaterialType;
}

export interface StorageUploadUrlResponse {
  uploadUrl: string;
  publicUrl: string;
  path: string;
}

export interface MaterialQuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
}

export interface MaterialQuizResponse {
  id: string;
  materialId: string;
  materialTitle?: string;
  subjectName?: string;
  title: string;
  difficulty: string;
  focusTopic?: string;
  questions: MaterialQuizQuestion[];
  totalQuestions: number;
  lastScore?: number | null;
  correctCount?: number | null;
  attemptsCount?: number;
  completedAt?: string;
  createdAt?: string;
}
