import { apiClient } from '@/lib/apiClient';
import { AppError } from '@/utils/errorHandler';
import { mapSubjectFromBackend } from '@/api/subjects.api';
import {
  AdaptationResult,
  AdaptationTrigger,
  GenerateTimetableDTO,
  SubjectReadiness,
  Timetable,
  TimetableSlot,
  StudyEvidenceResponse,
} from '@/types/api.types';

/**
 * Normalise the subject nested inside a slot.
 *
 * The backend serialises it as a `SubjectResponse` (`subjectName`), but the whole
 * frontend reads `subject.name`. Without this the property was simply `undefined`,
 * so both the dashboard and the timetable grid silently rendered their placeholder
 * ("Study Session" / "Study") for every single slot instead of the real subject.
 * Normalising here — the same boundary where `subjectsApi` already maps — keeps
 * every consumer correct rather than repeating the fix at each render site.
 */
function normalizeSlot(slot: TimetableSlot): TimetableSlot {
  if (!slot?.subject) return slot;
  return { ...slot, subject: mapSubjectFromBackend(slot.subject) };
}

function normalizeTimetable<T extends Timetable | null>(timetable: T): T {
  if (!timetable?.slots) return timetable;
  return { ...timetable, slots: timetable.slots.map(normalizeSlot) };
}

export const timetableApi = {
  generate: async (payload: GenerateTimetableDTO): Promise<Timetable> => {
    const response = await apiClient.post('/api/timetable/generate', payload);
    return normalizeTimetable(response.data.data ?? response.data);
  },

  addCustom: async (block: Partial<TimetableSlot>): Promise<Timetable> => {
    const response = await apiClient.post('/api/timetable/custom', block);
    return normalizeTimetable(response.data.data ?? response.data);
  },

  getActive: async (): Promise<Timetable | null> => {
    try {
      const response = await apiClient.get('/api/timetable/active');
      // Backend returns ApiResponse wrapper: {success, message, data}
      return normalizeTimetable(response.data.data ?? response.data);
    } catch (err) {
      // A 404 here is a valid "no active timetable yet" empty state, not an error.
      if (err instanceof AppError && err.statusCode === 404) return null;
      throw err;
    }
  },

  markSlotComplete: async (id: string): Promise<TimetableSlot> => {
    const response = await apiClient.patch(`/api/timetable/slots/${id}/complete`);
    return normalizeSlot(response.data.data ?? response.data);
  },

  uploadEvidence: async (slotId: string, file: File): Promise<StudyEvidenceResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`/api/timetable/slots/${slotId}/evidence`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data ?? response.data;
  },

  getLatestEvidence: async (slotId: string): Promise<StudyEvidenceResponse | null> => {
    try {
      const response = await apiClient.get(`/api/timetable/slots/${slotId}/evidence`);
      return response.data.data ?? response.data ?? null;
    } catch {
      return null;
    }
  },

  approveCompletion: async (slotId: string, evidenceId: string): Promise<TimetableSlot> => {
    const response = await apiClient.post(`/api/timetable/slots/${slotId}/approve-completion`, {
      evidenceId,
    });
    return normalizeSlot(response.data.data ?? response.data);
  },

  move: async (id: string, date: string, startTime: string) => {
    await apiClient.patch('/api/timetable/slots/' + id + '/move', {date, startTime});
  },

  updateSlotStatus: async (id: string): Promise<TimetableSlot> => {
    const response = await apiClient.patch(`/api/timetable/slots/${id}/complete`);
    return normalizeSlot(response.data.data ?? response.data);
  },

  updateSlot: async (
    id: string,
    payload: { subjectId?: string; topic?: string; date?: string; startTime?: string; endTime?: string; priority?: number }
  ): Promise<TimetableSlot> => {
    const response = await apiClient.put(`/api/timetable/slots/${id}`, payload);
    return normalizeSlot(response.data.data ?? response.data);
  },

  deleteSlot: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/timetable/slots/${id}`);
  },

  /**
   * Re-plans the remaining horizon from the student's current signals — material
   * topics, marks, exam dates, and which sessions were actually completed or
   * missed. Returns the new timetable *and* the reasons it changed.
   */
  adapt: async (trigger: AdaptationTrigger = 'MANUAL'): Promise<AdaptationResult> => {
    const response = await apiClient.post(
      `/api/timetable/adapt?trigger=${encodeURIComponent(trigger)}`
    );
    const result: AdaptationResult = response.data.data ?? response.data;
    return result?.timetable
      ? { ...result, timetable: normalizeTimetable(result.timetable) }
      : result;
  },

  /** Read-only per-subject coverage / readiness / priority signals. */
  getInsights: async (): Promise<SubjectReadiness[]> => {
    const response = await apiClient.get('/api/timetable/insights');
    return response.data.data ?? response.data ?? [];
  },

  /** Archive the active timetable, moving it to history. */
  archiveActive: async (): Promise<void> => {
    await apiClient.delete('/api/timetable/active');
  },

  /** Fetch archived timetable history. */
  getHistory: async (): Promise<Timetable[]> => {
    const response = await apiClient.get('/api/timetable/history');
    const list: Timetable[] = response.data.data ?? response.data ?? [];
    return list.map(normalizeTimetable);
  },

  /** Fetch a specific timetable by ID (active or archived). */
  getById: async (id: string): Promise<Timetable | null> => {
    try {
      const response = await apiClient.get(`/api/timetable/${id}`);
      return normalizeTimetable(response.data.data ?? response.data);
    } catch {
      return null;
    }
  },

  /** Export active timetable as an RFC 5545 .ics calendar file for Google Calendar / Apple iCal / Outlook. */
  exportIcs: async (): Promise<void> => {
    const response = await apiClient.get('/api/timetable/export/ics', {
      responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'text/calendar;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'ai-study-plan.ics');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};

