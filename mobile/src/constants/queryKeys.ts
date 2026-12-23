export const QK = {
  // Auth / Profile
  PROFILE: ['profile'] as const,

  // Subjects
  SUBJECTS: ['subjects'] as const,
  SUBJECT: (id: string) => ['subject', id] as const,

  // Timetable
  TIMETABLE_ACTIVE: ['timetable', 'active'] as const,
  TIMETABLE_ALL: ['timetable', 'all'] as const,
  TIMETABLE_HISTORY: ['timetable', 'history'] as const,
  TIMETABLE_INSIGHTS: ['timetable', 'insights'] as const,
  SLOT_EVIDENCE: (slotId: string) => ['timetable', 'slot', slotId, 'evidence'] as const,

  // Exams
  EXAMS_ALL: ['exams', 'all'] as const,
  EXAMS_UPCOMING: ['exams', 'upcoming'] as const,
  EXAMS_HISTORY: ['exams', 'history'] as const,

  // Marks
  MARKS_ALL: ['marks', 'all'] as const,
  MARKS_BY_SUBJECT: (subjectId: string) => ['marks', 'subject', subjectId] as const,
  MARKS_AVERAGES: ['marks', 'averages'] as const,

  // Performance
  PERFORMANCE_REPORT: ['performance', 'report'] as const,
  PERFORMANCE_HISTORY: ['performance', 'history'] as const,
  PERFORMANCE_PRIORITY: ['performance', 'priority'] as const,
  ACADEMIC_READINESS: ['performance', 'readiness'] as const,
  AI_ANALYSIS: ['performance', 'ai-analysis'] as const,

  // Materials
  MATERIALS: ['materials'] as const,
  MATERIALS_BY_SUBJECT: (subjectId: string) =>
    ['materials', 'subject', subjectId] as const,

  // AI
  MOTIVATION: ['ai', 'motivation'] as const,
  EXAM_PREP_PLAN: ['ai', 'exam-prep-plan'] as const,
  CHAT_SESSIONS: ['ai', 'chat', 'sessions'] as const,
  CHAT_HISTORY: (sessionId: string) => ['chat', 'history', sessionId] as const,

  // Study Together
  STUDY_ROOMS: ['study-rooms', 'active'] as const,
  STUDY_ROOM: (code: string) => ['study-rooms', 'room', code] as const,
  STUDY_ROOM_MESSAGES: (code: string) => ['study-rooms', 'messages', code] as const,

  // Notifications & Subscription
  NOTIFICATIONS: ['notifications'] as const,
  SUBSCRIPTION_STATUS: ['subscription', 'status'] as const,
} as const;
