import { tutorStream } from '@/utils/tutorStream';
import { apiClient } from '@/lib/apiClient';
import { ChatMessage, VideoRecommendation } from '@/types/api.types';

interface RawChatHistoryItem {
  id?: string;
  role: 'user' | 'assistant';
  message?: string;
  content?: string;
  sessionId?: string;
  createdAt?: string;
  timestamp?: string;
  recommendedVideos?: VideoRecommendation[];
}

export const chatApi = {
  getHistory: async (sessionId: string, offset: number = 0, limit: number = 50): Promise<ChatMessage[]> => {
    const response = await apiClient.get(`/api/ai/chat/history`, {
      params: { sessionId, offset, limit },
    });
    // Backend wraps response in ApiResponse<List<ChatHistory>>: { success: true, data: [...] }
    const rawHistory: RawChatHistoryItem[] = response.data?.data || [];
    return rawHistory.map((item) => ({
      id: item.id || String(Math.random()),
      role: item.role,
      content: item.message || item.content || '',
      sessionId: item.sessionId || sessionId,
      timestamp: item.createdAt || item.timestamp || new Date().toISOString(),
      recommendedVideos: Array.isArray(item.recommendedVideos) ? item.recommendedVideos : undefined,
    }));
  },

  sendMessage: async (payload: {
    message: string;
    sessionId?: string;
    materialId?: string;
    currentScreen?: string;
    subjectId?: string;
    slotId?: string;
    includeVideos?: boolean;
    voiceMode?: boolean;
  }, onText?: (text: string) => void): Promise<{ message: ChatMessage; sessionId: string }> => {
    const stream = tutorStream(onText);
    const response = await apiClient.post(`/api/ai/chat`, payload, {
      ...stream.config,
      timeout: 90000, // 90s — allows for cold start recovery + Groq LLM inference
    });
    // Backend returns ApiResponse<AiChatResponse>: { success: true, data: { reply: "...", sessionId: "...", timestamp: "..." } }
    const responseData = stream.final<{
      reply: string;
      sessionId?: string;
      timestamp?: string;
      recommendedVideos?: VideoRecommendation[];
    }>(response.data);
    if (!responseData?.reply?.trim()) throw new Error('The tutor returned an empty response. Please try again.');
    
    return {
      message: {
        id: String(Date.now()),
        role: 'assistant',
        content: responseData.reply || '',
        sessionId: responseData.sessionId || payload.sessionId || 'temp',
        timestamp: responseData.timestamp || new Date().toISOString(),
        recommendedVideos: Array.isArray(responseData.recommendedVideos)
          ? responseData.recommendedVideos
          : undefined,
      },
      sessionId: responseData.sessionId || payload.sessionId || 'temp',
    };
  },

  deleteSession: async (sessionId: string): Promise<void> => {
    await apiClient.delete(`/api/ai/chat/history`, { params: { sessionId } });
  },
};
