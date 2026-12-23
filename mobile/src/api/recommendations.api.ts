import apiClient from './apiClient';
import type {ApiResponse} from '@/types/api.types';
import type {
  StudyRecommendationsResponse,
  VideoRecommendation,
} from '@/types/ai.types';

export async function getStudyRecommendations(): Promise<StudyRecommendationsResponse> {
  const res = await apiClient.get<ApiResponse<StudyRecommendationsResponse>>(
    '/api/recommendations/study',
    {timeout: 30000},
  );
  return res.data.data;
}

export async function searchStudyVideos(
  query: string,
  subjectId?: string,
): Promise<VideoRecommendation[]> {
  const res = await apiClient.get<ApiResponse<VideoRecommendation[]>>(
    '/api/recommendations/videos',
    {
      params: subjectId ? {query, subjectId} : {query},
      timeout: 20000,
    },
  );
  return Array.isArray(res.data.data) ? res.data.data : [];
}
