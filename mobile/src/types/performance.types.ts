import type {SubjectResponse} from './student.types';

export interface PerformanceResponse {
  overallPercentage?: number;
  strongSubjects?: SubjectResponse[];
  weakSubjects?: SubjectResponse[];
  subjectWiseMarks?: Record<string, number>;
  studyStreak?: number;
  recommendations?: string[];
}

export interface PerformanceSnapshot {
  id: string;
  overallPercentage?: number;
  overallScore?: number;
  snapshotDate?: string;
  dateRecorded?: string;
  studyHoursWeek?: number;
  tasksCompleted?: number;
  aiRecommendations?: string;
  notes?: string;
}

export interface AcademicReadinessResponse {
  overallReadiness: number;
  subjectPerformanceScore: number;
  examPreparationScore: number;
  studyConsistencyScore: number;
  materialCoverageScore: number;
  aiExplanation: string;
  primaryFocusSubject: string;
}

export interface AiPerformanceAnalysisResponse {
  currentPerformance: number;
  performanceGrade: string;
  weakAreas: string[];
  strongAreas: string[];
  performanceTrend: string;
  examUrgency: string;
  recommendedTopics: string[];
  recommendedStudyDuration: string;
  aiDetailedSummary: string;
}

export interface MarksRequest {
  subjectId: string;
  examType: string;
  marksObtained: number;
  totalMarks: number;
  examDate: string; // YYYY-MM-DD
}

export interface MarksResponse {
  id: string;
  subjectId?: string;
  subject?: SubjectResponse;
  examType: string;
  marksObtained: number;
  totalMarks: number;
  percentage?: number;
  examDate: string;
  createdAt?: string;
}
