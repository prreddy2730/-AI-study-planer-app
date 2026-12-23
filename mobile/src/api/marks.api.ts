import apiClient from './apiClient';
import type {ApiResponse, PageResponse} from '@/types/api.types';
import type {MarksRequest, MarksResponse} from '@/types/performance.types';

/** GET /api/marks */
export async function getAllMarks(page = 0, pageSize = 100): Promise<MarksResponse[]> {
  const res = await apiClient.get<ApiResponse<PageResponse<MarksResponse>>>('/api/marks', {
    params: {page, pageSize},
  });
  return res.data.data?.content ?? [];
}

/** GET /api/marks/subject/{subjectId} */
export async function getMarksBySubject(
  subjectId: string,
  page = 0,
  pageSize = 50,
): Promise<MarksResponse[]> {
  const res = await apiClient.get<ApiResponse<PageResponse<MarksResponse>>>(
    `/api/marks/subject/${subjectId}`,
    {params: {page, pageSize}},
  );
  return res.data.data?.content ?? [];
}

/** POST /api/marks */
export async function addMarks(payload: MarksRequest): Promise<MarksResponse> {
  const res = await apiClient.post<ApiResponse<MarksResponse>>('/api/marks', payload);
  return res.data.data;
}

/** PUT /api/marks/{marksId} */
export async function updateMarks(
  marksId: string,
  payload: MarksRequest,
): Promise<MarksResponse> {
  const res = await apiClient.put<ApiResponse<MarksResponse>>(`/api/marks/${marksId}`, payload);
  return res.data.data;
}

/** DELETE /api/marks/{marksId} */
export async function deleteMarks(marksId: string): Promise<void> {
  await apiClient.delete(`/api/marks/${marksId}`);
}
