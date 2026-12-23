import apiClient from './apiClient';
import type {ApiResponse} from '@/types/api.types';
import type {
  MaterialQuizResponse,
  MaterialResponse,
  MaterialUploadRequest,
  StorageUploadUrlResponse,
} from '@/types/material.types';

/**
 * Study Materials API
 */

/** GET /api/materials/ */
export async function getMaterials(): Promise<MaterialResponse[]> {
  const res = await apiClient.get<ApiResponse<MaterialResponse[]>>(
    '/api/materials/',
  );
  return res.data.data;
}

/** GET /api/materials/subject/{subjectId} */
export async function getMaterialsBySubject(
  subjectId: string,
): Promise<MaterialResponse[]> {
  const res = await apiClient.get<ApiResponse<MaterialResponse[]>>(
    `/api/materials/subject/${subjectId}`,
  );
  return res.data.data;
}

/** GET /api/materials/upload-url */
export async function getStorageUploadUrl(
  fileName: string,
  fileType?: string,
): Promise<StorageUploadUrlResponse> {
  const res = await apiClient.get<ApiResponse<StorageUploadUrlResponse>>(
    '/api/materials/upload-url',
    {
      params: {fileName, fileType},
    },
  );
  return res.data.data;
}

/** POST /api/materials/ */
export async function saveMaterialMetadata(
  request: MaterialUploadRequest,
  fileUrl: string,
  fileType: string,
  fileSizeBytes: number,
): Promise<MaterialResponse> {
  const res = await apiClient.post<ApiResponse<MaterialResponse>>(
    '/api/materials/',
    request,
    {
      params: {fileUrl, fileType, fileSizeBytes},
    },
  );
  return res.data.data;
}

/** PUT /api/materials/{materialId} */
export async function updateMaterial(
  materialId: string,
  payload: {title?: string; subjectId?: string; materialType?: string},
): Promise<MaterialResponse> {
  const res = await apiClient.put<ApiResponse<MaterialResponse>>(
    `/api/materials/${materialId}`,
    payload,
  );
  return res.data.data;
}

/** DELETE /api/materials/{materialId} */
export async function deleteMaterial(materialId: string): Promise<void> {
  await apiClient.delete(`/api/materials/${materialId}`);
}

export async function uploadMaterialFile(input: {
  file: {uri: string; type: string | null; name: string | null};
  title: string;
  subjectId?: string;
  textPreview?: string;
}): Promise<MaterialResponse> {
  const data = new FormData();
  data.append('file', {uri: input.file.uri, name: input.file.name || 'document', type: input.file.type || 'application/octet-stream'});
  data.append('title', input.title);
  if (input.subjectId) data.append('subjectId', input.subjectId);
  if (input.textPreview) data.append('textPreview', input.textPreview);
  const response = await apiClient.post<ApiResponse<MaterialResponse>>('/api/materials/upload', data, {
    timeout: 120000,
  });
  return response.data.data;
}

/** POST /api/materials/{materialId}/process */
export async function reprocessMaterial(
  materialId: string,
): Promise<MaterialResponse> {
  const response = await apiClient.post<ApiResponse<MaterialResponse>>(
    `/api/materials/${materialId}/process`,
    undefined,
    {timeout: 120000},
  );
  return response.data.data;
}

/** GET /api/materials/{materialId}/quiz */
export async function getMaterialQuiz(
  materialId: string,
  autoGenerate = true,
): Promise<MaterialQuizResponse | null> {
  const response = await apiClient.get<ApiResponse<MaterialQuizResponse | null>>(
    `/api/materials/${materialId}/quiz`,
    {params: {autoGenerate}, timeout: 90000},
  );
  return response.data.data ?? null;
}

/** POST /api/materials/{materialId}/quiz */
export async function generateMaterialQuiz(
  materialId: string,
  payload?: {questionCount?: number; difficulty?: 'EASY' | 'MEDIUM' | 'HARD'; forceRegenerate?: boolean},
): Promise<MaterialQuizResponse> {
  const response = await apiClient.post<ApiResponse<MaterialQuizResponse>>(
    `/api/materials/${materialId}/quiz`,
    payload ?? {},
    {timeout: 90000},
  );
  return response.data.data;
}

/** POST /api/materials/{materialId}/quiz/{quizId}/submit */
export async function submitMaterialQuiz(
  materialId: string,
  quizId: string,
  selectedAnswers: Record<string, number>,
): Promise<MaterialQuizResponse> {
  const response = await apiClient.post<ApiResponse<MaterialQuizResponse>>(
    `/api/materials/${materialId}/quiz/${quizId}/submit`,
    {selectedAnswers},
    {timeout: 30000},
  );
  return response.data.data;
}

/** DELETE /api/materials/{materialId}/quiz/{quizId} */
export async function deleteMaterialQuiz(
  materialId: string,
  quizId: string,
): Promise<void> {
  await apiClient.delete(`/api/materials/${materialId}/quiz/${quizId}`);
}
