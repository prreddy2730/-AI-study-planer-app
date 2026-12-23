import apiClient from './apiClient';
import {CONFIG} from '@/constants/config';
import type {ApiResponse} from '@/types/api.types';
import type {
  TimetableResponse,
  GenerateTimetableRequest,
  TimetableRequest,
  SlotResponse,
  AdaptationResponse,
} from '@/types/timetable.types';

const AI_TIMEOUT = {timeout: CONFIG.AI_REQUEST_TIMEOUT_MS};

/**
 * Timetable API
 * All endpoints require Authorization: Bearer <jwt>
 */

export async function moveStudySession(id:string, date:string, startTime:string){
  await apiClient.patch('/api/timetable/slots/'+id+'/move',{date,startTime});
}

/** GET /api/timetable/active */
export async function getActiveTimetable(): Promise<TimetableResponse | null> {
  try {
    const res = await apiClient.get<ApiResponse<TimetableResponse>>(
      '/api/timetable/active',
    );
    return res.data.data ?? null;
  } catch (err: any) {
    // 404 indicates no active timetable has been created yet (valid empty state)
    if (err?.status === 404 || err?.response?.status === 404) {
      return null;
    }
    throw err;
  }
}

/** GET /api/timetable/all */
export async function getAllTimetables(): Promise<TimetableResponse[]> {
  try {
    const res = await apiClient.get<ApiResponse<TimetableResponse[]>>(
      '/api/timetable/all',
    );
    return res.data.data ?? [];
  } catch (err: any) {
    if (err?.status === 404 || err?.response?.status === 404) {
      return [];
    }
    throw err;
  }
}

/** POST /api/timetable/generate */
export async function generateAiTimetable(
  request: GenerateTimetableRequest,
): Promise<TimetableResponse> {
  const res = await apiClient.post<ApiResponse<TimetableResponse>>(
    '/api/timetable/generate',
    request,
    AI_TIMEOUT,
  );
  return res.data.data;
}

/** POST /api/timetable/custom */
export async function createCustomTimetable(
  request: TimetableRequest,
): Promise<TimetableResponse> {
  const res = await apiClient.post<ApiResponse<TimetableResponse>>(
    '/api/timetable/custom',
    request,
  );
  return res.data.data;
}

/**
 * PATCH /api/timetable/slots/{slotId}/complete
 * Toggles slot completion and updates study streak.
 */
export async function toggleSlotComplete(slotId: string): Promise<SlotResponse> {
  const res = await apiClient.patch<ApiResponse<SlotResponse>>(
    `/api/timetable/slots/${slotId}/complete`,
  );
  return res.data.data;
}

export async function updateSlot(
  slotId: string,
  payload: {subjectId?: string; topic?: string; date?: string; startTime?: string; endTime?: string; priority?: number},
): Promise<SlotResponse> {
  const res = await apiClient.put<ApiResponse<SlotResponse>>(
    `/api/timetable/slots/${slotId}`,
    payload,
  );
  return res.data.data;
}

export async function deleteSlot(slotId: string): Promise<void> {
  await apiClient.delete(`/api/timetable/slots/${slotId}`);
}

/** DELETE /api/timetable/active — Non-destructive archive of active timetable */
export async function archiveActiveTimetable(): Promise<void> {
  await apiClient.delete('/api/timetable/active');
}

/** GET /api/timetable/history — Returns student's archived/past timetables */
export async function getTimetableHistory(): Promise<TimetableResponse[]> {
  try {
    const res = await apiClient.get<ApiResponse<TimetableResponse[]>>(
      '/api/timetable/history',
    );
    return res.data.data ?? [];
  } catch (err: any) {
    if (err?.status === 404 || err?.response?.status === 404) {
      return [];
    }
    throw err;
  }
}

/** GET /api/timetable/{timetableId} — Fetch specific timetable by ID */
export async function getTimetableById(timetableId: string): Promise<TimetableResponse> {
  const res = await apiClient.get<ApiResponse<TimetableResponse>>(
    `/api/timetable/${timetableId}`,
  );
  return res.data.data;
}

/** DELETE /api/timetable/{timetableId} */
export async function deleteTimetable(timetableId: string): Promise<void> {
  await apiClient.delete(`/api/timetable/${timetableId}`);
}

/** POST /api/timetable/adapt */
export async function adaptTimetable(trigger?: string): Promise<AdaptationResponse> {
  const res = await apiClient.post<ApiResponse<AdaptationResponse>>(
    '/api/timetable/adapt',
    null,
    {
      params: trigger ? {trigger} : undefined,
      ...AI_TIMEOUT,
    },
  );
  return res.data.data;
}

/** GET /api/timetable/export/ics */
export async function exportTimetableIcs(): Promise<string> {
  const res = await apiClient.get<string>('/api/timetable/export/ics', {
    responseType: 'text' as any,
  });
  return typeof res.data === 'string' ? res.data : String(res.data ?? '');
}




