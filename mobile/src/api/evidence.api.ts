import apiClient from './apiClient';
import {CONFIG} from '@/constants/config';
import type {ApiResponse} from '@/types/api.types';
import type {SlotResponse, StudyEvidenceResponse} from '@/types/timetable.types';

const AI_TIMEOUT = {timeout: CONFIG.AI_REQUEST_TIMEOUT_MS};

export interface EvidenceFilePayload {
  uri?: string;
  name: string;
  type: string;
  textContent?: string;
}

/**
 * POST /api/timetable/slots/{slotId}/evidence
 * Uploads either a picked PDF/image/text file or synthesized study notes text file for AI verification.
 */
export async function uploadSlotEvidence(
  slotId: string,
  payload: EvidenceFilePayload,
): Promise<StudyEvidenceResponse> {
  const formData = new FormData();

  if (payload.uri) {
    formData.append('file', {
      uri: payload.uri,
      name: payload.name || 'study-proof.pdf',
      type: payload.type || 'application/octet-stream',
    } as any);
  } else if (payload.textContent != null) {
    const partName = payload.name || 'study-notes.txt';
    const isNativeFormData =
      typeof (formData as unknown as {getParts?: unknown}).getParts === 'function';

    if (isNativeFormData) {
      // React Native NetworkingModule reads `{ string, name, type }` as a UTF-8 file part
      // without failing on Hermes Blob or Android Bitmap-only data: URI decoding.
      formData.append('file', {
        string: payload.textContent,
        name: partName,
        type: 'text/plain',
      } as any);
    } else if (typeof Blob !== 'undefined') {
      const textBlob = new Blob([payload.textContent], {
        type: 'text/plain',
      } as any);
      (formData as any).append('file', textBlob, partName);
    } else {
      formData.append('file', {
        uri: `data:text/plain;charset=utf-8,${encodeURIComponent(payload.textContent)}`,
        name: partName,
        type: 'text/plain',
      } as any);
    }
  }

  const res = await apiClient.post<ApiResponse<StudyEvidenceResponse>>(
    `/api/timetable/slots/${slotId}/evidence`,
    formData,
    {
      timeout: Math.max(CONFIG.AI_REQUEST_TIMEOUT_MS, 120000),
    },
  );
  return res.data.data;
}

/**
 * GET /api/timetable/slots/{slotId}/evidence
 * Returns null cleanly on 404 when no proof has been submitted yet.
 */
export async function getLatestSlotEvidence(
  slotId: string,
): Promise<StudyEvidenceResponse | null> {
  try {
    const res = await apiClient.get<ApiResponse<StudyEvidenceResponse>>(
      `/api/timetable/slots/${slotId}/evidence`,
    );
    return res.data.data ?? null;
  } catch (err: any) {
    if (err?.status === 404 || err?.response?.status === 404) {
      return null;
    }
    throw err;
  }
}

/**
 * POST /api/timetable/slots/{slotId}/approve-completion
 * Approves verified study proof and completes the session + streak.
 */
export async function approveSlotCompletion(
  slotId: string,
  evidenceId: string,
): Promise<SlotResponse> {
  const res = await apiClient.post<ApiResponse<SlotResponse>>(
    `/api/timetable/slots/${slotId}/approve-completion`,
    {evidenceId},
    AI_TIMEOUT,
  );
  return res.data.data;
}
