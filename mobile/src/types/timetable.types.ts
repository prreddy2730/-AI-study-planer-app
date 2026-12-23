import type {SubjectResponse} from './student.types';

/**
 * Mirrors backend SlotResponse DTO
 * dayOfWeek: 0=Monday … 6=Sunday  (matches backend TimetableSlot entity)
 */
export interface SlotResponse {
  id: string; // UUID
  subject: SubjectResponse;
  dayOfWeek: number; // 0-6
  date?: string; // "YYYY-MM-DD"
  startTime: string; // "HH:mm:ss"
  endTime: string; // "HH:mm:ss"
  durationMinutes?: number;
  topic: string | null;
  chapter?: string;
  materialTitle?: string;
  materialId?: string;
  whatToStudy?: string[];
  selectionReason?: string;
  examDeadline?: string;
  examName?: string;
  daysUntilExam?: number;
  difficulty?: string;
  difficultyScore?: number;
  isCompleted: boolean;
  status?: 'pending' | 'completed' | 'missed' | 'skipped';
  isCatchUp?: boolean;
  missedDate?: string;
  notes: string | null;
  hasEvidence?: boolean;
  evidenceStatus?: 'APPROVED' | 'NEEDS_MORE_WORK' | 'REVIEW_REQUIRED' | string | null;
  evidenceScore?: number;
  evidenceId?: string;
  sourcePage?: string;
  phase?: 'LEARN' | 'REVISE' | 'PRACTICE' | 'DRILL' | 'FINAL_PREP' | string;
}

/**
 * Mirrors backend TimetableResponse DTO
 */
export interface TimetableResponse {
  id: string; // UUID
  title: string | null;
  weekStartDate: string; // "YYYY-MM-DD"
  endDate?: string; // "YYYY-MM-DD"
  isAiGenerated: boolean;
  isActive: boolean;
  totalSessions?: number;
  completedSessions?: number;
  missedSessions?: number;
  slots: SlotResponse[];
  createdAt: string; // ISO datetime
  archivedAt?: string; // ISO datetime
}

/**
 * Mirrors backend GenerateTimetableRequest DTO
 * POST /api/timetable/generate
 */
export interface GenerateTimetableRequest {
  subjectIds: string[];
  availableHoursPerDay: number;
  style: 'intense' | 'balanced' | 'relaxed';
  startDate: string; // "YYYY-MM-DD"
  durationDays: number;
  useDeadlines?: boolean;
  targetDeadlineDate?: string;
  subjectSyllabi?: Record<string, string>;
}

/**
 * Mirrors backend TimetableRequest DTO
 * POST /api/timetable/custom
 */
export interface TimetableRequest {
  title?: string;
  weekStartDate?: string; // "YYYY-MM-DD"
}

/**
 * Mirrors backend SlotRequest DTO
 * PUT /api/timetable/slots/{slotId}
 */
export interface SlotRequest {
  subjectId: string;
  dayOfWeek: number;
  startTime: string; // "HH:mm"
  endTime: string; // "HH:mm"
  topic?: string;
  notes?: string;
}

export type VerificationStatus = 'APPROVED' | 'NEEDS_MORE_WORK' | 'REVIEW_REQUIRED';

export interface StudyEvidenceResponse {
  id: string;
  slotId: string;
  fileName: string;
  fileUrl: string;
  fileType?: string;
  fileSizeBytes?: number;
  verificationStatus: VerificationStatus;
  score?: number;
  summary?: string;
  matchedTopics?: string[];
  missingTopics?: string[];
  feedback?: string;
  confidence?: number;
  verifiedAt?: string;
  isUsedForCompletion?: boolean;
  submittedAt?: string;
}

export interface AdaptationResponse {
  adapted: boolean;
  trigger?: string;
  summary?: string;
  changes?: string[];
  slotsRemoved?: number;
  slotsCreated?: number;
  slotsPreserved?: number;
  missedSessionsRescheduled?: number;
  horizonStart?: string;
  horizonEnd?: string;
  timetable?: TimetableResponse;
}

export const ADAPTATION_TRIGGERS = [
  'MANUAL',
  'SESSION_COMPLETED',
  'MISSED_SESSIONS',
  'NEW_MATERIAL',
  'EXAM_CHANGED',
  'MARKS_CHANGED',
  'PREFERENCES_UPDATED',
] as const;

export type AdaptationTrigger = (typeof ADAPTATION_TRIGGERS)[number];


