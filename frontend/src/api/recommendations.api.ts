import { apiClient } from '@/lib/apiClient';
import { StudyRecommendationsResponse, VideoRecommendation } from '@/types/api.types';

export const recommendationsApi = {
  getStudyRecommendations: async (): Promise<StudyRecommendationsResponse> => {
    const response = await apiClient.get('/api/recommendations/study');
    return response.data?.data || response.data;
  },

  searchVideos: async (query: string, subjectId?: string): Promise<VideoRecommendation[]> => {
    const response = await apiClient.get('/api/recommendations/videos', {
      params: subjectId ? { query, subjectId } : { query },
    });
    const list = response.data?.data || response.data;
    return Array.isArray(list) ? list : [];
  },
};
