import {describe, it, expect, jest, beforeEach} from '@jest/globals';
import axios from 'axios';
import {getIstDateString} from '@/utils/dateUtils';
import {
  getMaterialCategory,
  inferMimeFromUrlOrName,
  formatFileSize,
  getMaxMaterialUploadBytes,
} from '@/utils/fileHelpers';

// Mock native storage & firebase for isolated unit verification of apiClient, evidence, and notifications
jest.mock('react-native-encrypted-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => {}),
  removeItem: jest.fn(async () => {}),
}));

jest.mock('@/auth/firebaseAuth', () => ({
  getCurrentIdToken: jest.fn(async () => null),
  firebaseSignOut: jest.fn(async () => {}),
  restoreGoogleSessionQuietly: jest.fn(async () => null),
  sendPasswordReset: jest.fn(async () => {}),
  deleteCurrentFirebaseUser: jest.fn(async () => {}),
}));

jest.mock('@/auth/tokenStorage', () => ({
  getJwt: jest.fn(async () => 'mock-jwt-token'),
  clearSessionData: jest.fn(async () => {}),
  saveJwt: jest.fn(async () => {}),
}));

import apiClient, {normalizeError} from '@/api/apiClient';
import {uploadSlotEvidence} from '@/api/evidence.api';
import {uploadMaterialFile} from '@/api/materials.api';
import {uploadAvatar} from '@/api/student.api';
import {getNotifications} from '@/api/notifications.api';
import {shouldStopRoomPolling} from '@/hooks/useStudyRoom';

describe('Mobile Bug Fixes & Web Parity Tests', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('IST Midnight Rollover (Asia/Kolkata)', () => {
    it('keeps 18:29:59 UTC on the current IST calendar day and switches at 18:30:00 UTC', () => {
      const beforeIstMidnight = new Date('2026-12-14T18:29:59.000Z');
      const atIstMidnight = new Date('2026-12-14T18:30:00.000Z');
      expect(getIstDateString(beforeIstMidnight)).toBe('2026-12-14');
      expect(getIstDateString(atIstMidnight)).toBe('2026-12-15');
    });
  });

  describe('fileHelpers material categorization & MIME inference', () => {
    it('classifies PPTX, XLSX, MD, RTF, CSV, EPUB, and ZIP into doc category', () => {
      expect(getMaterialCategory({fileName: 'lecture-slides.pptx'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'grades.xlsx'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'notes.md'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'syllabus.rtf'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'dataset.csv'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'textbook.epub'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'archive.zip'})).toBe('doc');
      expect(getMaterialCategory({fileName: 'handout.pdf'})).toBe('pdf');
      expect(getMaterialCategory({fileName: 'diagram.webp'})).toBe('image');
      expect(getMaterialCategory({fileName: 'recording.mp4'})).toBe('video');
    });

    it('infers canonical MIME types from URLs and filenames', () => {
      expect(inferMimeFromUrlOrName('https://cdn.example.com/deck.pptx?dl=1')).toEqual({
        fileType:
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        fileName: 'deck.pptx',
      });
      expect(inferMimeFromUrlOrName('https://cdn.example.com/sheet.xlsx')).toEqual({
        fileType:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        fileName: 'sheet.xlsx',
      });
      expect(inferMimeFromUrlOrName('https://cdn.example.com/notes.md')).toEqual({
        fileType: 'text/markdown',
        fileName: 'notes.md',
      });
      expect(formatFileSize(1536)).toBe('1.5 KB');
      expect(getMaxMaterialUploadBytes()).toBe(50 * 1024 * 1024);
    });
  });

  describe('React Native FormData & API Error Handling', () => {
    it('sends React Native {string, name, type} part without hardcoded multipart header on note evidence', async () => {
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
        data: {
          data: {
            id: 'ev-1',
            slotId: 'slot-1',
            fileName: 'math-notes.txt',
            fileUrl: 'https://example.com/math-notes.txt',
            verificationStatus: 'APPROVED',
          },
        },
      } as any);

      // Simulate React Native FormData with getParts()
      const origFormData = (globalThis as any).FormData;
      class MockNativeFormData {
        _parts: Array<[string, unknown]> = [];
        append(k: string, v: unknown) {
          this._parts.push([k, v]);
        }
        getParts() {
          return this._parts;
        }
      }
      (globalThis as any).FormData = MockNativeFormData;

      try {
        await uploadSlotEvidence('slot-1', {
          name: 'math-notes.txt',
          type: 'text/plain',
          textContent: 'Reviewed eigenvalues and diagonalization steps.',
        });

        expect(postSpy).toHaveBeenCalledTimes(1);
        const [, formArg, configArg] = postSpy.mock.calls[0];
        const parts = (formArg as MockNativeFormData).getParts();
        expect(parts).toHaveLength(1);
        expect(parts[0][0]).toBe('file');
        expect(parts[0][1]).toEqual({
          string: 'Reviewed eigenvalues and diagonalization steps.',
          name: 'math-notes.txt',
          type: 'text/plain',
        });
        expect((configArg as any)?.headers?.['Content-Type']).toBeUndefined();
      } finally {
        (globalThis as any).FormData = origFormData;
      }
    });

    it('omits hardcoded Content-Type on material and avatar multipart uploads', async () => {
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({
        data: {data: {id: 'ok'}},
      } as any);

      await uploadMaterialFile({
        file: {uri: 'content://doc/1', name: 'notes.pdf', type: 'application/pdf'},
        title: 'Notes',
      });
      await uploadAvatar({
        uri: 'content://img/avatar.png',
        name: 'avatar.png',
        type: 'image/png',
      });

      expect((postSpy.mock.calls[0][2] as any)?.headers?.['Content-Type']).toBeUndefined();
      expect((postSpy.mock.calls[1][2] as any)?.headers?.['Content-Type']).toBeUndefined();
    });

    it('preserves server messages on 403 and 429 responses', () => {
      const err403 = Object.assign(new Error('Forbidden'), {
        isAxiosError: true,
        response: {
          status: 403,
          data: {message: 'Please join this study room first'},
        },
      });
      const err429 = Object.assign(new Error('Too Many Requests'), {
        isAxiosError: true,
        response: {
          status: 429,
          data: {message: 'Rate limit reached — wait 20 seconds'},
        },
      });
      jest.spyOn(axios, 'isAxiosError').mockReturnValue(true);

      expect(normalizeError(err403).message).toBe('Please join this study room first');
      expect(normalizeError(err429).message).toBe('Rate limit reached — wait 20 seconds');
    });
  });

  describe('Notifications API & Study Room Polling Guard', () => {
    it('fetches notifications array cleanly from GET /api/notifications', async () => {
      jest.spyOn(apiClient, 'get').mockResolvedValue({
        data: {
          data: [
            {
              id: 'exam-urgent-1',
              type: 'EXAM_ALERT',
              title: 'Exam Tomorrow',
              message: 'Algorithms exam tomorrow',
              priority: 'HIGH',
              actionUrl: '/exams',
              isRead: false,
            },
          ],
        },
      } as any);

      const list = await getNotifications();
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe('exam-urgent-1');
    });

    it('stops StudyRoom polling immediately on 403, 404, or 410 responses', () => {
      expect(shouldStopRoomPolling({status: 403})).toBe(true);
      expect(shouldStopRoomPolling({status: 404})).toBe(true);
      expect(shouldStopRoomPolling({status: 410})).toBe(true);
      expect(shouldStopRoomPolling({status: 500})).toBe(false);
    });
  });
});
