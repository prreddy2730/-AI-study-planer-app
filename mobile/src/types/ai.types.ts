export interface VideoRecommendation {
  videoId?: string | null;
  title: string;
  channelName: string;
  duration?: string;
  thumbnailUrl?: string | null;
  watchUrl: string;
  embedUrl?: string | null;
  subjectName?: string;
  topic?: string;
  reason?: string;
}

export interface StudyRecommendationsResponse {
  focusTopics: Array<{
    subjectId?: string;
    subjectName: string;
    topic: string;
    reason: string;
    urgency: string;
    searchQuery: string;
  }>;
  youtubeRecommendations: VideoRecommendation[];
  materialQuizRecommendations: Array<{
    materialId: string;
    materialTitle: string;
    subjectName: string;
    topicHint?: string;
    hasQuiz: boolean;
    lastScore?: number | null;
    totalQuestions?: number;
    processingStatus?: string;
  }>;
  smartStudyActions: Array<{
    id: string;
    title: string;
    description: string;
    actionType: string;
    targetRoute: string;
    badge?: string;
    query?: string;
  }>;
}

export interface ChatRequest {
  materialId?: string;
  message: string;
  sessionId?: string;
  currentScreen?: string;
  subjectId?: string;
  examId?: string;
  slotId?: string;
  includeVideos?: boolean;
  voiceMode?: boolean;
}

export interface ChatSessionItem {
  id: string;
  title: string;
  createdAt: string;
  lastMessage?: string;
}

export interface AiChatResponse {
  reply: string;
  sessionId: string;
  timestamp: string;
  recommendedVideos?: VideoRecommendation[];
}

export interface ChatHistoryItem {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  message: string;
  createdAt: string;
  recommendedVideos?: VideoRecommendation[];
}

export interface MessageBubble {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isError?: boolean;
  retryPrompt?: string;
  materialTitle?: string;
  recommendedVideos?: VideoRecommendation[];
}
