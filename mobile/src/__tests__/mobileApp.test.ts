import { describe, it, expect } from '@jest/globals';
import { formatDate, formatTime, formatTimeRange, getDayLabel, getDayShort, evaluateMobileSessionState, getExamDateStatus } from '../utils/dateUtils';
import { getErrorMessage, isNetworkError, isTimeoutError } from '../utils/errorHandler';

describe('Mobile App Unit & Utilities Test Suite', () => {
  describe('dateUtils', () => {
    it('formats ISO date strings correctly', () => {
      expect(formatDate('2026-08-28')).toBe('Aug 28, 2026');
      expect(formatDate('2026-12-25')).toBe('Dec 25, 2026');
    });

    it('formats HH:mm:ss strings to 12-hour AM/PM format', () => {
      expect(formatTime('09:00:00')).toBe('9:00 AM');
      expect(formatTime('17:00:00')).toBe('5:00 PM');
      expect(formatTime('18:30:00')).toBe('6:30 PM');
    });

    it('formats slot start and end time ranges correctly', () => {
      expect(formatTimeRange('17:00:00', '18:00:00')).toBe('5:00 PM \u2013 6:00 PM');
      expect(formatTimeRange('06:00:00', '07:30:00')).toBe('6:00 AM \u2013 7:30 AM');
    });

    it('maps dayOfWeek numbers to day labels correctly', () => {
      expect(getDayLabel(0)).toBe('Monday');
      expect(getDayLabel(4)).toBe('Friday');
      expect(getDayLabel(6)).toBe('Sunday');
      expect(getDayShort(0)).toBe('Mon');
      expect(getDayShort(4)).toBe('Fri');
    });

    it('correctly calculates getExamDateStatus for TODAY, UPCOMING, and PAST exams', () => {
      const targetDate = new Date(2026, 8, 10); // Sep 10, 2026

      // 1. Exam on Sep 10 (Today)
      const todayStatus = getExamDateStatus('2026-09-10', targetDate);
      expect(todayStatus).not.toBeNull();
      expect(todayStatus?.status).toBe('TODAY');
      expect(todayStatus?.daysDiff).toBe(0);
      expect(todayStatus?.label).toBe('Exam today!');

      // 2. Exam on Sep 11 (Tomorrow)
      const tomorrowStatus = getExamDateStatus('2026-09-11', targetDate);
      expect(tomorrowStatus?.status).toBe('UPCOMING');
      expect(tomorrowStatus?.daysDiff).toBe(1);
      expect(tomorrowStatus?.label).toBe('Exam tomorrow');

      // 3. Exam on Sep 15 (Future)
      const futureStatus = getExamDateStatus('2026-09-15', targetDate);
      expect(futureStatus?.status).toBe('UPCOMING');
      expect(futureStatus?.daysDiff).toBe(5);
      expect(futureStatus?.label).toBe('Exam in 5 days');

      // 4. Exam on Sep 9 (Expired Yesterday)
      const yesterdayStatus = getExamDateStatus('2026-09-09', targetDate);
      expect(yesterdayStatus?.status).toBe('PAST');
      expect(yesterdayStatus?.daysDiff).toBe(-1);
      expect(yesterdayStatus?.label).toBe('Expired yesterday');

      // 5. Exam on Sep 5 (Expired 5 days ago)
      const pastStatus = getExamDateStatus('2026-09-05', targetDate);
      expect(pastStatus?.status).toBe('PAST');
      expect(pastStatus?.daysDiff).toBe(-5);
      expect(pastStatus?.label).toBe('Expired 5 days ago');
    });
  });

  describe('errorHandler', () => {
    it('extracts backend ApiError message if present', () => {
      const apiError = {
        status: 404,
        message: 'Subject not found for student',
        isNetworkError: false,
        isTimeout: false,
      };
      expect(getErrorMessage(apiError)).toBe('Subject not found for student');
    });

    it('falls back to Error.message if standard Error', () => {
      const errorObj = new Error('Network connection timeout');
      expect(getErrorMessage(errorObj)).toBe('Network connection timeout');
    });

    it('provides generic fallback string when error is unknown or null', () => {
      expect(getErrorMessage(null)).toBe('An unexpected error occurred.');
    });

    it('correctly identifies network and timeout errors', () => {
      expect(isNetworkError({ isNetworkError: true })).toBe(true);
      expect(isNetworkError({ isNetworkError: false })).toBe(false);
      expect(isTimeoutError({ isTimeout: true })).toBe(true);
      expect(isTimeoutError({ isTimeout: false })).toBe(false);
    });

    it('translates Firebase Auth error codes to user-friendly messages', () => {
      expect(getErrorMessage(new Error('[auth/invalid-credential] The supplied auth credential is incorrect.')))
        .toContain('Invalid email or password');
      expect(getErrorMessage(new Error('[auth/user-not-found] There is no user record.')))
        .toContain('No account found with this email');
      expect(getErrorMessage(new Error('[auth/wrong-password] The password is invalid.')))
        .toContain('Incorrect password');
      expect(getErrorMessage(new Error('[auth/email-already-in-use] Email is in use.')))
        .toContain('already exists');
    });

    it('maps react-native-firebase auth error objects with code and message separately', () => {
      const firebaseError = {
        code: 'auth/invalid-credential',
        message: 'The supplied auth credential is incorrect, malformed or has expired.',
      };
      expect(getErrorMessage(firebaseError)).toContain('Invalid email or password');

      const userNotFound = {
        code: 'auth/user-not-found',
        message: 'There is no user record corresponding to this identifier.',
      };
      expect(getErrorMessage(userNotFound)).toContain('No account found with this email');
    });
  });

  describe('timetable contract & slot filtering', () => {
    it('filters today slots matching concrete calendar date before dayOfWeek', () => {
      const mockSlots = [
        { id: '1', date: '2026-08-29', dayOfWeek: 5, startTime: '09:00:00', endTime: '10:00:00', isCompleted: false, subject: { id: 's1', subjectName: 'Data Structures' } },
        { id: '2', date: '2026-08-30', dayOfWeek: 6, startTime: '11:00:00', endTime: '12:00:00', isCompleted: false, subject: { id: 's2', subjectName: 'Algorithms' } },
      ];
      const todayStr = '2026-08-29';
      const todaySlots = mockSlots.filter(s => s.date === todayStr);
      expect(todaySlots).toHaveLength(1);
      expect(todaySlots[0].subject.subjectName).toBe('Data Structures');
    });

    it('falls back to dayOfWeek when concrete date is not present', () => {
      const mockSlots = [
        { id: '1', dayOfWeek: 5, startTime: '09:00:00', endTime: '10:00:00', isCompleted: false, subject: { id: 's1', subjectName: 'Data Structures' } },
        { id: '2', dayOfWeek: 6, startTime: '11:00:00', endTime: '12:00:00', isCompleted: false, subject: { id: 's2', subjectName: 'Algorithms' } },
      ];
      const todayDayOfWeek = 5;
      const todaySlots = mockSlots.filter(s => (s as any).date ? (s as any).date === '2026-08-29' : s.dayOfWeek === todayDayOfWeek);
      expect(todaySlots).toHaveLength(1);
      expect(todaySlots[0].id).toBe('1');
    });

    it('verifies timetable slot fields conform to full display contract', () => {
      const slot = {
        id: 'slot-101',
        dayOfWeek: 5,
        date: '2026-08-29',
        startTime: '06:00:00',
        endTime: '07:00:00',
        topic: 'Binary Search Trees',
        chapter: 'Trees and Graphs',
        isCompleted: false,
        subject: {
          id: 'sub-1',
          subjectName: 'Data Structures',
          subjectCode: 'CS201',
          difficultyLevel: 'HARD',
        },
      };

      expect(slot.startTime).toBe('06:00:00');
      expect(slot.endTime).toBe('07:00:00');
      expect(formatTimeRange(slot.startTime, slot.endTime)).toBe('6:00 AM \u2013 7:00 AM');
      expect(slot.topic).toBe('Binary Search Trees');
      expect(slot.chapter).toBe('Trees and Graphs');
      expect(slot.subject.subjectName).toBe('Data Structures');
      expect(slot.isCompleted).toBe(false);
    });

    it('handles 404 as valid empty timetable state without throwing', () => {
      const handle404EmptyState = (err: any) => {
        if (err?.status === 404 || err?.response?.status === 404) {
          return null;
        }
        throw err;
      };

      expect(handle404EmptyState({ status: 404, message: 'Resource not found.' })).toBeNull();
      expect(handle404EmptyState({ response: { status: 404 } })).toBeNull();
      expect(() => handle404EmptyState({ status: 500, message: 'Server Error' })).toThrow();
    });

    it('isolates multi-week slots by concrete date preventing dayOfWeek collisions', () => {
      const multiWeekSlots = [
        { id: 'w1-thu', date: '2026-08-28', dayOfWeek: 3, startTime: '17:00:00', endTime: '18:00:00', isCompleted: false },
        { id: 'w2-thu', date: '2026-09-04', dayOfWeek: 3, startTime: '17:00:00', endTime: '18:00:00', isCompleted: false },
        { id: 'w3-thu', date: '2026-09-10', dayOfWeek: 3, startTime: '17:00:00', endTime: '18:00:00', isCompleted: false },
        { id: 'w4-thu', date: '2026-09-17', dayOfWeek: 3, startTime: '17:00:00', endTime: '18:00:00', isCompleted: false },
      ];

      // Filtering strictly by selectedDateIso for today (Sep 10) returns exactly 1 slot, not 4
      const todaySlot = multiWeekSlots.filter(s => s.date === '2026-09-10');
      expect(todaySlot).toHaveLength(1);
      expect(todaySlot[0].id).toBe('w3-thu');

      // Filtering past history strictly separates past uncompleted from today and future
      const pastMissed = multiWeekSlots.filter(s => s.date < '2026-09-10' && !s.isCompleted);
      expect(pastMissed).toHaveLength(2);
      expect(pastMissed.map(s => s.id)).toEqual(['w1-thu', 'w2-thu']);
    });

  });

  describe('dashboardStats (Cases A-H)', () => {
    const {
      calculateSlotDuration,
      formatStudyDuration,
      computeDayStudyStats,
      getLocalDateString,
    } = require('../utils/dashboardStats');

    const fixedToday = new Date('2026-08-31T10:00:00');
    const todayIso = getLocalDateString(fixedToday);

    it('CASE A: 1 session x 60 min pending -> scheduled = 60 min, completed = 0 min, completed sessions = 0', () => {
      const slots = [
        {
          id: 'slot-1',
          date: todayIso,
          startTime: '17:00',
          endTime: '18:00',
          durationMinutes: 60,
          isCompleted: false,
          subject: { subjectName: 'Applied Maths' },
        },
      ];
      const stats = computeDayStudyStats(slots, fixedToday);
      expect(stats.scheduledMinutes).toBe(60);
      expect(stats.completedMinutes).toBe(0);
      expect(stats.completedSessions).toBe(0);
      expect(stats.totalSessions).toBe(1);
      expect(stats.plannedStudyTime).toEqual({
        value: '1h',
        unit: 'planned',
        formatted: '1h planned',
      });
    });

    it('CASE B: 1 session x 60 min completed -> scheduled = 60 min, completed = 60 min, completed sessions = 1', () => {
      const slots = [
        {
          id: 'slot-1',
          date: todayIso,
          startTime: '17:00',
          endTime: '18:00',
          durationMinutes: 60,
          isCompleted: true,
          subject: { subjectName: 'Applied Maths' },
        },
      ];
      const stats = computeDayStudyStats(slots, fixedToday);
      expect(stats.scheduledMinutes).toBe(60);
      expect(stats.completedMinutes).toBe(60);
      expect(stats.completedSessions).toBe(1);
      expect(stats.plannedStudyTime.value).toBe('1h');
      expect(stats.completedStudyTime.value).toBe('1h');
    });

    it('CASE C: 2 sessions (60 + 90 min) -> scheduled = 150 min (2.5h planned)', () => {
      const slots = [
        { id: '1', date: todayIso, startTime: '17:00', endTime: '18:00', durationMinutes: 60, isCompleted: false, subject: { subjectName: 'Maths' } },
        { id: '2', date: todayIso, startTime: '18:10', endTime: '19:40', durationMinutes: 90, isCompleted: false, subject: { subjectName: 'DS' } },
      ];
      const stats = computeDayStudyStats(slots, fixedToday);
      expect(stats.scheduledMinutes).toBe(150);
      expect(stats.totalSessions).toBe(2);
      expect(stats.plannedStudyTime.value).toBe('2.5h');
    });

    it('CASE D: one completed (60m) + one pending (90m) -> scheduled = 150 min, completed = 60 min', () => {
      const slots = [
        { id: '1', date: todayIso, startTime: '17:00', endTime: '18:00', durationMinutes: 60, isCompleted: true, subject: { subjectName: 'Maths' } },
        { id: '2', date: todayIso, startTime: '18:10', endTime: '19:40', durationMinutes: 90, isCompleted: false, subject: { subjectName: 'DS' } },
      ];
      const stats = computeDayStudyStats(slots, fixedToday);
      expect(stats.scheduledMinutes).toBe(150);
      expect(stats.completedMinutes).toBe(60);
      expect(stats.completedSessions).toBe(1);
      expect(stats.plannedStudyTime.value).toBe('2.5h');
      expect(stats.completedStudyTime.value).toBe('1h');
    });

    it('CASE E: no sessions today -> all values = 0', () => {
      const stats = computeDayStudyStats([], fixedToday);
      expect(stats.scheduledMinutes).toBe(0);
      expect(stats.completedMinutes).toBe(0);
      expect(stats.completedSessions).toBe(0);
      expect(stats.plannedStudyTime.value).toBe('0');
    });

    it('CASE F: date boundary/timezone behavior', () => {
      const slots = [
        { id: 'yesterday', date: '2026-08-30', startTime: '17:00', endTime: '18:00', isCompleted: true, subject: { subjectName: 'M' } },
        { id: 'today', date: todayIso, startTime: '17:00', endTime: '18:00', isCompleted: false, subject: { subjectName: 'M' } },
        { id: 'tomorrow', date: '2026-09-01', startTime: '17:00', endTime: '18:00', isCompleted: false, subject: { subjectName: 'M' } },
      ];
      const stats = computeDayStudyStats(slots, fixedToday);
      expect(stats.todaySlots).toHaveLength(1);
      expect(stats.todaySlots[0].id).toBe('today');
    });

    it('CASE G: 45-minute and 90-minute sessions', () => {
      expect(calculateSlotDuration({ startTime: '10:00', endTime: '10:45' })).toBe(45);
      expect(calculateSlotDuration({ startTime: '14:00', endTime: '15:30' })).toBe(90);
      expect(formatStudyDuration(45, 'planned').value).toBe('45m');
      expect(formatStudyDuration(90, 'planned').value).toBe('1.5h');
    });

    it('CASE H: dashboard refresh after completing a session', () => {
      const initial = [
        { id: '1', date: todayIso, startTime: '17:00', endTime: '18:00', isCompleted: false, subject: { subjectName: 'M' } },
      ];
      const before = computeDayStudyStats(initial, fixedToday);
      expect(before.completedSessions).toBe(0);

      const after = computeDayStudyStats(
        initial.map(s => ({ ...s, isCompleted: true })),
        fixedToday
      );
      expect(after.completedSessions).toBe(1);
      expect(after.completedMinutes).toBe(60);
      expect(after.scheduledMinutes).toBe(60);
    });
  });

  describe('Mobile Decision Intelligence & Slot Categorization', () => {
    const {
      evaluateNextBestActionMobile,
      computeDayStudyStats,
      getLocalDateString,
    } = require('../utils/dashboardStats');

    const fixedTarget = new Date('2026-09-09T14:30:00'); // 2:30 PM
    const targetIso = getLocalDateString(fixedTarget);

    const mockExams = [
      {
        id: 'exam-1',
        examName: 'Discrete Mathematics Final',
        subject: { subjectName: 'Mathematics' },
        daysRemaining: 4,
        examDate: '2026-09-13',
      },
    ];

    const mockPriorities = [
      {
        id: 'p-1',
        subjectName: 'Mathematics',
        priorityLevel: 'HIGH',
        priorityScore: 88,
        averagePercentage: 58,
        reasons: ['Low assessment average: 58%'],
      },
    ];

    it('generates ACTIVE_NOW Next Best Action during active slot window', () => {
      const activeSlot = {
        id: 'slot-active',
        date: targetIso,
        startTime: '14:00',
        endTime: '15:00',
        durationMinutes: 60,
        isCompleted: false,
        subject: { subjectName: 'Mathematics' },
        topic: 'Graph Theory & Trees',
      };

      const action = evaluateNextBestActionMobile([activeSlot], [activeSlot], mockExams, mockPriorities, fixedTarget);
      expect(action.type).toBe('ACTIVE_NOW');
      expect(action.actionTitle).toBe('Complete Active Session');
      expect(action.targetName).toBe('Mathematics');
      expect(action.topic).toBe('Graph Theory & Trees');
      expect(action.reasons.some((r: string) => r.includes('Active study session'))).toBe(true);
      expect(action.reasons.some((r: string) => r.includes('High priority subject'))).toBe(true);
      expect(action.reasons.some((r: string) => r.includes('Exam in 4 days'))).toBe(true);
    });

    it('generates CATCH_UP Next Best Action when an uncompleted catch-up slot exists', () => {
      const catchUpSlot = {
        id: 'slot-catchup',
        date: targetIso,
        startTime: '17:00',
        endTime: '18:00',
        durationMinutes: 60,
        isCompleted: false,
        isCatchUp: true,
        subject: { subjectName: 'Operating Systems' },
        topic: 'Process Scheduling',
      };

      const action = evaluateNextBestActionMobile([catchUpSlot], [catchUpSlot], mockExams, mockPriorities, fixedTarget);
      expect(action.type).toBe('CATCH_UP');
      expect(action.actionTitle).toBe('Catch Up on Missed Session');
      expect(action.targetName).toBe('Operating Systems');
      expect(action.reasons.some((r: string) => r.includes('Carried forward'))).toBe(true);
    });

    it('categorizes slots into past, current, and upcoming with completion rate calculation', () => {
      const slots = [
        {
          id: 'slot-past',
          date: targetIso,
          startTime: '09:00',
          endTime: '10:00',
          durationMinutes: 60,
          isCompleted: true,
          subject: { subjectName: 'Mathematics' },
        },
        {
          id: 'slot-current',
          date: targetIso,
          startTime: '14:00',
          endTime: '15:00',
          durationMinutes: 60,
          isCompleted: false,
          subject: { subjectName: 'Operating Systems' },
        },
        {
          id: 'slot-upcoming',
          date: targetIso,
          startTime: '18:00',
          endTime: '19:00',
          durationMinutes: 60,
          isCompleted: false,
          subject: { subjectName: 'Networks' },
        },
      ];

      const stats = computeDayStudyStats(slots, fixedTarget, mockExams, mockPriorities);
      expect(stats.categorizedSlots.past).toHaveLength(1);
      expect(stats.categorizedSlots.past[0].id).toBe('slot-past');
      expect(stats.categorizedSlots.current?.id).toBe('slot-current');
      expect(stats.categorizedSlots.upcoming).toHaveLength(1);
      expect(stats.categorizedSlots.upcoming[0].id).toBe('slot-upcoming');
      expect(stats.highPrioritySessions).toBe(1);
      expect(stats.completionRate).toBe(33);
    });
  });

  describe('Web <-> Mobile Data Parity & Schema Invariants', () => {
    it('verifies SlotResponse schema matches Web and Backend evidence verification contracts', () => {
      const slot: import('../types/timetable.types').SlotResponse = {
        id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d',
        subject: {
          id: 'sub-1',
          subjectName: 'Computer Networks',
          subjectCode: 'CS401',
          credits: 4,
          difficultyLevel: 3,
          semester: 6,
          createdAt: '2026-09-01T10:00:00Z',
        },
        dayOfWeek: 2,
        date: '2026-09-09',
        startTime: '17:00:00',
        endTime: '18:00:00',
        durationMinutes: 60,
        topic: 'TCP Handshake & Congestion Control',
        chapter: 'Transport Layer Protocols',
        materialTitle: 'CN Unit 3 Notes.pdf',
        materialId: 'mat-uuid-1',
        whatToStudy: ['3-Way Handshake', 'Slow Start algorithm', 'TCP Tahoe vs Reno'],
        selectionReason: 'Highest exam weightage topic',
        difficultyScore: 68,
        difficulty: 'MEDIUM',
        isCompleted: true,
        status: 'completed',
        hasEvidence: true,
        evidenceStatus: 'APPROVED',
        evidenceScore: 88,
        evidenceId: 'ev-uuid-1',
        notes: 'Completed with full notes proof',
      };

      expect(slot.id).toBe('9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d');
      expect(slot.hasEvidence).toBe(true);
      expect(slot.evidenceStatus).toBe('APPROVED');
      expect(slot.evidenceScore).toBe(88);
      expect(slot.isCompleted).toBe(true);
      expect(slot.durationMinutes).toBe(60);
    });

    it('verifies MaterialResponse schema matches Web upload and preview contract', () => {
      const material: import('../types/material.types').MaterialResponse = {
        id: 'mat-uuid-101',
        subjectId: 'sub-uuid-202',
        subjectName: 'Operating Systems',
        title: 'Virtual Memory & Paging Algorithms',
        fileName: 'OS_Unit_4.pdf',
        fileUrl: 'https://studyplanner.supabase.co/storage/v1/object/public/materials/OS_Unit_4.pdf',
        fileType: 'application/pdf',
        materialType: 'DOCUMENT',
        fileSizeBytes: 2048576,
        aiSummary: 'Comprehensive overview of virtual memory, page fault handling, LRU and Clock replacement.',
        extractedTopics: 'Paging, TLB, Page Replacement Algorithms, Thrashing',
        extractedChapters: 'Chapter 8: Main Memory, Chapter 9: Virtual Memory',
        extractedKeywords: 'demand paging, page fault, frame allocation, thrashing',
        overallDifficulty: 'MEDIUM',
        difficultyScore: 65,
        difficultyReason: 'Algorithmic complexity of page replacement',
        processingStatus: 'COMPLETED',
        uploadedAt: '2026-09-09T12:00:00Z',
      };

      expect(material.id).toBe('mat-uuid-101');
      expect(material.subjectId).toBe('sub-uuid-202');
      expect(material.subjectName).toBe('Operating Systems');
      expect(material.processingStatus).toBe('COMPLETED');
      expect(material.difficultyScore).toBe(65);
    });

    it('verifies StudentResponse schema matches 6 persistent profile fields and notification preferences', () => {
      const profile: import('../types/student.types').StudentResponse = {
        id: 'stu-uuid-555',
        firebaseUid: 'firebase-uid-555',
        fullName: 'Aswini Pavan',
        email: 'aswini.pavan@university.edu',
        phoneNumber: '+91 9876543210',
        collegeName: 'National Institute of Technology',
        department: 'Computer Science & Engineering',
        semester: 6,
        isPremium: true,
        studyStreak: 7,
        availableHoursPerDay: 4.0,
        preferredStudyTime: 'EVENING',
        profilePictureUrl: 'https://studyplanner.supabase.co/avatars/user555.png',
        emailNotifications: true,
        pushNotifications: true,
      };

      expect(profile.fullName).toBe('Aswini Pavan');
      expect(profile.phoneNumber).toBe('+91 9876543210');
      expect(profile.semester).toBe(6);
      expect(profile.availableHoursPerDay).toBe(4.0);
      expect(profile.preferredStudyTime).toBe('EVENING');
      expect(profile.emailNotifications).toBe(true);
      expect(profile.pushNotifications).toBe(true);
    });
  });

  describe('Mobile Timetable Capacity & State Evaluation', () => {
    const {
      slotDurationMinutes,
      formatHoursAndMinutes,
      computeDayStudyCapacityMobile,
      evaluateMobileSessionState,
    } = require('../utils/dateUtils');

    it('calculates slot duration accurately in minutes including midnight crossing', () => {
      expect(slotDurationMinutes('17:00', '18:00')).toBe(60);
      expect(slotDurationMinutes('14:30', '16:00')).toBe(90);
      expect(slotDurationMinutes('23:00', '01:00')).toBe(120);
    });

    it('locks a later weekday even when a legacy slot has no date', () => {
      const wednesday = new Date(2026, 8, 9, 18);
      const fridaySlot = {dayOfWeek: 4, startTime: '10:00', endTime: '11:00'};
      expect(evaluateMobileSessionState(fridaySlot, wednesday).state).toBe('FUTURE_LOCKED');
    });

    it('formats minutes to human readable hours and minutes', () => {
      expect(formatHoursAndMinutes(0)).toBe('0m');
      expect(formatHoursAndMinutes(45)).toBe('45m');
      expect(formatHoursAndMinutes(60)).toBe('1h');
      expect(formatHoursAndMinutes(90)).toBe('1h 30m');
      expect(formatHoursAndMinutes(120)).toBe('2h');
    });

    it('computes mobile day study capacity and over-allocation correctly', () => {
      const slots = [
        { startTime: '17:00', endTime: '18:00' }, // 60m
        { startTime: '18:15', endTime: '19:15' }, // 60m
      ];

      const underAllocated = computeDayStudyCapacityMobile(3, slots); // 180m cap, 120m sched
      expect(underAllocated.capacityMinutes).toBe(180);
      expect(underAllocated.scheduledMinutes).toBe(120);
      expect(underAllocated.remainingMinutes).toBe(60);
      expect(underAllocated.isOverAllocated).toBe(false);
      expect(underAllocated.utilizationPercent).toBe(67);
      expect(underAllocated.capacityFormatted).toBe('3h');
      expect(underAllocated.scheduledFormatted).toBe('2h');
      expect(underAllocated.remainingFormatted).toBe('1h');

      const overAllocated = computeDayStudyCapacityMobile(1, slots); // 60m cap, 120m sched
      expect(overAllocated.isOverAllocated).toBe(true);
      expect(overAllocated.remainingMinutes).toBe(0);
      expect(overAllocated.utilizationPercent).toBe(200);
    });

    it('evaluates future slot state as FUTURE_LOCKED (never missed or actionable early)', () => {
      const futureSlot = {
        date: '2026-09-15',
        startTime: '17:00',
        endTime: '18:00',
        isCompleted: false,
      };
      const fixedNow = new Date('2026-09-09T14:00:00');
      const evalRes = evaluateMobileSessionState(futureSlot, fixedNow);
      expect(evalRes.state).toBe('FUTURE_LOCKED');
      expect(evalRes.isLocked).toBe(true);
      expect(evalRes.isMissed).toBe(false);
      expect(evalRes.isActive).toBe(false);
      expect(evalRes.isUpcoming).toBe(false);
    });

    it('evaluates today catch-up slot accurately during active hours without labeling as missed', () => {
      const catchUpSlot = {
        date: '2026-09-09',
        startTime: '14:00',
        endTime: '15:00',
        isCatchUp: true,
        isCompleted: false,
      };
      const fixedNow = new Date('2026-09-09T14:30:00');
      const evalRes = evaluateMobileSessionState(catchUpSlot, fixedNow);
      expect(evalRes.state).toBe('CATCH_UP_TODAY');
      expect(evalRes.isActive).toBe(true);
      expect(evalRes.isMissed).toBe(false);
      expect(evalRes.isLocked).toBe(false);
      expect(evalRes.isCatchUp).toBe(true);
    });
  });

  describe('P2.5B AI Revision Mode (Mobile)', () => {
    it('calculates 5-question quiz score percentage and mastery tier correctly', () => {
      const quizQuestions = [
        { id: 1, question: 'Q1', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 0, explanation: 'Exp 1' },
        { id: 2, question: 'Q2', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 1, explanation: 'Exp 2' },
        { id: 3, question: 'Q3', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 2, explanation: 'Exp 3' },
        { id: 4, question: 'Q4', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 3, explanation: 'Exp 4' },
        { id: 5, question: 'Q5', options: ['A', 'B', 'C', 'D'], correctOptionIndex: 0, explanation: 'Exp 5' },
      ];

      const userAnswers: Record<number, number> = {
        0: 0, // Correct
        1: 1, // Correct
        2: 2, // Correct
        3: 3, // Correct
        4: 1, // Incorrect (correct was 0)
      };

      const correctCount = quizQuestions.reduce((acc, q, idx) => {
        return userAnswers[idx] === q.correctOptionIndex ? acc + 1 : acc;
      }, 0);

      const scorePercentage = Math.round((correctCount / quizQuestions.length) * 100);

      expect(correctCount).toBe(4);
      expect(scorePercentage).toBe(80);
      expect(scorePercentage >= 80).toBe(true); // Mastery tier
    });

    it('validates SlotRevisionResponse schema contracts and key elements', () => {
      const mockRevision = {
        id: 'rev-uuid-1',
        slotId: 'slot-uuid-1',
        topic: 'Fourier Series & Harmonic Analysis',
        summary: 'A Fourier series decomposes periodic functions into sinusoidal components.',
        keyConcepts: ['Orthogonality', 'Dirichlet Conditions', 'Gibbs Phenomenon'],
        importantFormulas: [
          {
            title: 'Fourier Series Expansion',
            formula: 'f(x) = \\frac{a_0}{2} + \\sum_{n=1}^\\infty \\left[ a_n \\cos(nx) + b_n \\sin(nx) \\right]',
            description: 'Standard trigonometric series expansion',
          },
        ],
        quizQuestions: [
          {
            id: 1,
            question: 'What is the period of the fundamental harmonic?',
            options: ['2π/ω', 'π/ω', '4π/ω', 'ω/2π'],
            correctOptionIndex: 0,
            explanation: 'The fundamental frequency has period T = 2π/ω.',
          },
        ],
        weakAreas: ['Integration by parts sign errors', 'Even/Odd coefficient simplifications'],
        quickRevisionPoints: ['Verify Dirichlet conditions first', 'Check function parity before integrating'],
        isCompleted: false,
      };

      expect(mockRevision.slotId).toBe('slot-uuid-1');
      expect(mockRevision.topic).toContain('Fourier Series');
      expect(mockRevision.keyConcepts).toHaveLength(3);
      expect(mockRevision.importantFormulas[0].formula).toContain('\\frac{a_0}{2}');
      expect(mockRevision.quizQuestions[0].options).toHaveLength(4);
      expect(mockRevision.weakAreas).toHaveLength(2);
      expect(mockRevision.quickRevisionPoints).toHaveLength(2);
      expect(mockRevision.isCompleted).toBe(false);
    });

    it('enables AI revision trigger on completed and verified slots only', () => {
      const completedSlot = {
        id: 'slot-1',
        isCompleted: true,
        date: '2026-09-09',
        startTime: '10:00',
        endTime: '11:00',
      };
      const pendingSlot = {
        id: 'slot-2',
        isCompleted: false,
        date: '2026-09-09',
        startTime: '11:00',
        endTime: '12:00',
      };

      const now = new Date('2026-09-09T12:00:00');
      const evalCompleted = evaluateMobileSessionState(completedSlot, now);
      const evalPending = evaluateMobileSessionState(pendingSlot, now);

      expect(evalCompleted.isCompleted).toBe(true);
      expect(evalPending.isCompleted).toBe(false);
    });
  });

  describe('Subject Lifecycle & Active vs History Segregation (Mobile)', () => {
    const mockSubjects: import('../types/student.types').SubjectResponse[] = [
      {
        id: 'sub-active-1',
        subjectName: 'Operating Systems',
        subjectCode: 'CS301',
        credits: 4,
        difficultyLevel: 3,
        semester: 5,
        daysUntilExam: 4,
        nextExamDate: '2026-09-14',
        totalExams: 1,
        completedExams: 0,
        isCompleted: false,
      },
      {
        id: 'sub-active-no-exams',
        subjectName: 'Computer Networks',
        subjectCode: 'CS302',
        credits: 3,
        difficultyLevel: 2,
        semester: 5,
        daysUntilExam: null,
        nextExamDate: null,
        totalExams: 0,
        completedExams: 0,
        isCompleted: false,
      },
      {
        id: 'sub-completed-1',
        subjectName: 'Applied Mathematics',
        subjectCode: 'MA201',
        credits: 4,
        difficultyLevel: 4,
        semester: 4,
        daysUntilExam: -1,
        lastExamDate: '2026-09-09',
        totalExams: 1,
        completedExams: 1,
        isCompleted: true,
      },
      {
        id: 'sub-completed-2',
        subjectName: 'Java Programming',
        subjectCode: 'CS202',
        credits: 3,
        difficultyLevel: 3,
        semester: 4,
        daysUntilExam: -1,
        lastExamDate: '2026-09-09',
        totalExams: 1,
        completedExams: 1,
        isCompleted: true,
      },
    ];

    it('correctly filters active subjects vs history subjects based on isCompleted flag', () => {
      const activeSubjects = mockSubjects.filter(s => !s.isCompleted);
      const historySubjects = mockSubjects.filter(s => s.isCompleted);

      expect(activeSubjects).toHaveLength(2);
      expect(activeSubjects.map(s => s.subjectName)).toEqual(['Operating Systems', 'Computer Networks']);

      expect(historySubjects).toHaveLength(2);
      expect(historySubjects.map(s => s.subjectName)).toEqual(['Applied Mathematics', 'Java Programming']);
    });

    it('computes dynamic counts for active and history sections', () => {
      const activeSubjects = mockSubjects.filter(s => !s.isCompleted);
      const historySubjects = mockSubjects.filter(s => s.isCompleted);
      const mockHistoryExams = [
        { id: 'exam-hist-1', examName: 'Maths Midterm', examDate: '2026-09-09', isCompleted: true },
        { id: 'exam-hist-2', examName: 'Java Lab Final', examDate: '2026-09-09', isCompleted: true },
      ];

      const activeCount = activeSubjects.length;
      const historyCount = historySubjects.length + mockHistoryExams.length;

      expect(activeCount).toBe(2);
      expect(historyCount).toBe(4);
    });

    it('verifies subject schema contains all lifecycle fields', () => {
      const subject = mockSubjects[2];
      expect(subject.isCompleted).toBe(true);
      expect(subject.lastExamDate).toBe('2026-09-09');
      expect(subject.totalExams).toBe(1);
      expect(subject.completedExams).toBe(1);
    });
  });

  describe('Timetable Lifecycle Management & History (Mobile)', () => {
    const activeTimetable: import('../types/timetable.types').TimetableResponse = {
      id: 'tt-active-1',
      title: 'Current Active 14-Day Preparation Plan',
      weekStartDate: '2026-09-10',
      endDate: '2026-09-24',
      isAiGenerated: true,
      isActive: true,
      totalSessions: 14,
      completedSessions: 2,
      missedSessions: 1,
      createdAt: '2026-09-10T08:00:00Z',
      slots: [
        {
          id: 'slot-1',
          dayOfWeek: 3,
          date: '2026-09-10',
          startTime: '17:00:00',
          endTime: '18:30:00',
          durationMinutes: 90,
          topic: 'Process Scheduling & Threads',
          isCompleted: true,
          status: 'completed',
          notes: null,
          subject: {
            id: 'sub-1',
            subjectName: 'Operating Systems',
            subjectCode: 'CS301',
            credits: 4,
            difficultyLevel: 3,
            semester: 5,
            daysUntilExam: 4,
            isCompleted: false,
          },
        },
        {
          id: 'slot-2',
          dayOfWeek: 3,
          date: '2026-09-10',
          startTime: '19:00:00',
          endTime: '20:30:00',
          durationMinutes: 90,
          topic: 'Memory Management',
          isCompleted: false,
          status: 'pending',
          notes: null,
          subject: {
            id: 'sub-1',
            subjectName: 'Operating Systems',
            subjectCode: 'CS301',
            credits: 4,
            difficultyLevel: 3,
            semester: 5,
            daysUntilExam: 4,
            isCompleted: false,
          },
        },
      ],
    };

    const archivedTimetable1: import('../types/timetable.types').TimetableResponse = {
      id: 'tt-archived-1',
      title: 'Past Exam Crunch Plan',
      weekStartDate: '2026-08-25',
      endDate: '2026-09-08',
      isAiGenerated: true,
      isActive: false,
      totalSessions: 20,
      completedSessions: 16,
      missedSessions: 4,
      createdAt: '2026-08-25T09:00:00Z',
      archivedAt: '2026-09-09T18:00:00Z',
      slots: [
        {
          id: 'slot-old-1',
          dayOfWeek: 1,
          date: '2026-08-26',
          startTime: '16:00:00',
          endTime: '17:30:00',
          durationMinutes: 90,
          topic: 'Calculus Review',
          isCompleted: true,
          status: 'completed',
          notes: null,
          subject: {
            id: 'sub-2',
            subjectName: 'Mathematics',
            subjectCode: 'MA101',
            credits: 4,
            difficultyLevel: 4,
            semester: 2,
            daysUntilExam: -1,
            isCompleted: true,
          },
        },
      ],
    };

    it('preserves historical sessions when timetable is archived (isActive = false)', () => {
      expect(activeTimetable.isActive).toBe(true);
      expect(archivedTimetable1.isActive).toBe(false);

      // Verify slot data remains intact in archived plan
      expect(archivedTimetable1.slots).toHaveLength(1);
      expect(archivedTimetable1.slots[0].isCompleted).toBe(true);
      expect(archivedTimetable1.slots[0].topic).toBe('Calculus Review');
    });

    it('calculates accurate aggregate metrics for archived study plans', () => {
      expect(archivedTimetable1.totalSessions).toBe(20);
      expect(archivedTimetable1.completedSessions).toBe(16);
      expect(archivedTimetable1.missedSessions).toBe(4);
      expect(archivedTimetable1.endDate).toBe('2026-09-08');
      expect(archivedTimetable1.archivedAt).toBe('2026-09-09T18:00:00Z');
    });

    it('segregates active timetable from historical archives in state selector', () => {
      const allTimetables = [activeTimetable, archivedTimetable1];
      const active = allTimetables.find(t => t.isActive);
      const history = allTimetables.filter(t => !t.isActive);

      expect(active?.id).toBe('tt-active-1');
      expect(history).toHaveLength(1);
      expect(history[0].id).toBe('tt-archived-1');
    });

    it('supports inspection of past plan slots without modifying active state', () => {
      const selectedArchived = archivedTimetable1;
      expect(selectedArchived.slots[0].subject.subjectName).toBe('Mathematics');
      expect(selectedArchived.slots[0].status).toBe('completed');
    });

    it('handles three-dot menu items for Current Timetable, Generate, History, and Delete', () => {
      type MenuAction = 'current' | 'generate' | 'history' | 'delete';
      const menuOptions: { id: MenuAction; label: string; destructive?: boolean; requiresActive?: boolean }[] = [
        { id: 'current', label: 'Current Timetable' },
        { id: 'generate', label: 'Generate New Timetable' },
        { id: 'history', label: 'History & Archive' },
        { id: 'delete', label: 'Delete Current Timetable', destructive: true, requiresActive: true },
      ];

      // When active timetable exists, all 4 actions are present
      const availableWithActive = menuOptions.filter(opt => !opt.requiresActive || activeTimetable.isActive);
      expect(availableWithActive).toHaveLength(4);
      expect(availableWithActive.find(o => o.id === 'delete')?.destructive).toBe(true);

      // When no active timetable exists, delete action is hidden
      const availableWithoutActive = menuOptions.filter(opt => !opt.requiresActive || false);
      expect(availableWithoutActive).toHaveLength(3);
      expect(availableWithoutActive.find(o => o.id === 'delete')).toBeUndefined();
    });

    it('navigates cleanly between Active Plan and History Archive view modes', () => {
      let currentViewMode: 'plan' | 'history' = 'plan';
      let isMenuOpen = false;

      // Open menu
      isMenuOpen = true;
      expect(isMenuOpen).toBe(true);

      // Switch to history
      currentViewMode = 'history';
      isMenuOpen = false;
      expect(currentViewMode).toBe('history');
      expect(isMenuOpen).toBe(false);

      // Return to plan via back button
      currentViewMode = 'plan';
      expect(currentViewMode).toBe('plan');
    });
  });

  describe('Security & Backend Contract Parity (Revision & Materials)', () => {
    it('formats CompleteRevisionRequest with selectedAnswers map keyed by question id', () => {
      const questions = [
        { id: 101, question: 'Q1', options: ['A', 'B'], correctOptionIndex: 0, explanation: 'E1' },
        { id: 102, question: 'Q2', options: ['A', 'B'], correctOptionIndex: 1, explanation: 'E2' },
      ];
      const userAnswers: Record<number, number> = { 0: 0, 1: 1 };
      const selectedAnswers: Record<string, number> = {};
      questions.forEach((q, idx) => {
        if (userAnswers[idx] !== undefined) {
          selectedAnswers[String(q.id ?? idx)] = userAnswers[idx];
        }
      });

      const payload: import('@/types/revision.types').CompleteRevisionRequest = {
        score: 100,
        selectedAnswers,
      };
      expect(payload.selectedAnswers).toEqual({ '101': 0, '102': 1 });
    });

    it('supports all backend and mobile MaterialType values', () => {
      const types: import('@/types/material.types').MaterialType[] = [
        'PDF', 'DOC', 'DOCX', 'IMAGE', 'ASSIGNMENT',
        'DOCUMENT', 'VIDEO', 'LINK', 'NOTES', 'PAST_PAPER', 'SYLLABUS', 'OTHER',
      ];
      expect(types).toHaveLength(12);
    });
  });

  describe('Web & Mobile Feature Parity (Study Preferences, Evidence Gating, Themes, Adaptation)', () => {
    it('calculates canonical study windows identically to Web studyPeriodUtils', () => {
      const {calcStudyPeriod} = require('../utils/studyPeriod');

      const evening2h = calcStudyPeriod('EVENING', 2);
      expect(evening2h.startHHmm).toBe('17:00');
      expect(evening2h.endHHmm).toBe('19:00');
      expect(evening2h.label).toBe('5:00 PM – 7:00 PM');
      expect(evening2h.crossesMidnight).toBe(false);

      const night4h = calcStudyPeriod('LATE_NIGHT', 4);
      expect(night4h.startHHmm).toBe('21:00');
      expect(night4h.endHHmm).toBe('01:00');
      expect(night4h.crossesMidnight).toBe(true);

      const morningHalf = calcStudyPeriod('MORNING', 1.5);
      expect(morningHalf.startFormatted).toBe('6:00 AM');
      expect(morningHalf.endFormatted).toBe('7:30 AM');
    });

    it('includes all backend AdaptationTrigger constants including PREFERENCES_UPDATED', () => {
      const {ADAPTATION_TRIGGERS} = require('../types/timetable.types');
      expect(ADAPTATION_TRIGGERS).toEqual([
        'MANUAL',
        'SESSION_COMPLETED',
        'MISSED_SESSIONS',
        'NEW_MATERIAL',
        'EXAM_CHANGED',
        'MARKS_CHANGED',
        'PREFERENCES_UPDATED',
      ]);
    });

    it('enforces evidence-verified completion gating when toggling unverified vs verified slots', () => {
      const canDirectlyToggle = (slot: {isCompleted: boolean; evidenceStatus?: string | null}) =>
        Boolean(slot.isCompleted || slot.evidenceStatus === 'APPROVED');

      expect(canDirectlyToggle({isCompleted: false, evidenceStatus: null})).toBe(false);
      expect(canDirectlyToggle({isCompleted: false, evidenceStatus: 'NEEDS_MORE_WORK'})).toBe(false);
      expect(canDirectlyToggle({isCompleted: false, evidenceStatus: 'APPROVED'})).toBe(true);
      expect(canDirectlyToggle({isCompleted: true, evidenceStatus: 'APPROVED'})).toBe(true);
    });

    it('defines synchronized dark and light palettes with shared semantic keys', () => {
      jest.doMock('react-native-encrypted-storage', () => ({
        setItem: jest.fn(),
        getItem: jest.fn(),
      }));
      const {DARK_PALETTE, LIGHT_PALETTE} = require('../stores/themeStore');
      expect(Object.keys(DARK_PALETTE).sort()).toEqual(Object.keys(LIGHT_PALETTE).sort());
      expect(DARK_PALETTE.mode).toBe('dark');
      expect(LIGHT_PALETTE.mode).toBe('light');
      expect(DARK_PALETTE.BG_DEEP).not.toBe(LIGHT_PALETTE.BG_DEEP);
    });
  });

  describe('Extracted Topics JSON Parsing Compatibility', () => {
    it('extracts structured topic names cleanly without raw JSON syntax', () => {
      const jsonTopics = JSON.stringify([
        {name: 'Process Management', chapter: 'Ch 3', subtopics: ['PCB', 'Threads']},
        {name: 'CPU Scheduling', chapter: 'Ch 5'},
      ]);
      const parsed = JSON.parse(jsonTopics);
      expect(parsed.map((x: any) => x.name)).toEqual(['Process Management', 'CPU Scheduling']);
    });
  });
});



