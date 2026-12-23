import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {QK} from '@/constants/queryKeys';
import {
  sendChatMessage,
  getChatHistory,
  getChatSessions,
  clearChatHistory,
  getDailyMotivation,
  getExamPrepPlan,
  analyzePerformance,
} from '@/api/ai.api';
import type {ChatRequest} from '@/types/ai.types';

/** Fetch daily motivation tip */
export function useDailyMotivation() {
  return useQuery({
    queryKey: QK.MOTIVATION,
    queryFn: getDailyMotivation,
    staleTime: 1000 * 60 * 60, // 1 hour
  });
}

/** Fetch AI Exam Prep Plan */
export function useExamPrepPlan() {
  return useQuery({
    queryKey: QK.EXAM_PREP_PLAN,
    queryFn: getExamPrepPlan,
    staleTime: 1000 * 60 * 30, // 30 min
  });
}

/** Fetch list of past chat sessions */
export function useChatSessions() {
  return useQuery({
    queryKey: QK.CHAT_SESSIONS,
    queryFn: getChatSessions,
    staleTime: 30 * 1000,
  });
}

/** Fetch chat history for a session */
export function useChatHistory(sessionId?: string) {
  return useQuery({
    queryKey: sessionId ? QK.CHAT_HISTORY(sessionId) : ['chat', 'history', 'none'],
    queryFn: () => (sessionId ? getChatHistory(sessionId) : Promise.resolve([])),
    enabled: Boolean(sessionId),
  });
}

/** Send chat message mutation */
export function useSendChatMessage(onText?: (text: string) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ChatRequest) => sendChatMessage(request, onText),
    onSuccess: (data, variables) => {
      const sid = data.sessionId || variables.sessionId;
      if (sid) {
        queryClient.setQueryData<any[]>(QK.CHAT_HISTORY(sid), (old: any[] | undefined) => {
          const prev = Array.isArray(old) ? old : [];
          const nowIso = new Date().toISOString();
          return [
            ...prev,
            {
              id: `local-user-${Date.now()}`,
              sessionId: sid,
              role: 'user',
              message: variables.message,
              createdAt: nowIso,
            },
            {
              id: `local-ai-${Date.now() + 1}`,
              sessionId: sid,
              role: 'assistant',
              message: data.reply,
              createdAt: data.timestamp || nowIso,
            },
          ];
        });
      }
      queryClient.invalidateQueries({queryKey: QK.CHAT_SESSIONS});
    },
  });
}

/** Clear chat history */
export function useClearChatHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => clearChatHistory(sessionId),
    onSuccess: (_, sessionId) => {
      queryClient.setQueryData(QK.CHAT_HISTORY(sessionId), []);
      queryClient.invalidateQueries({queryKey: QK.CHAT_SESSIONS});
    },
  });
}

/** Trigger AI performance analysis */
export function useAnalyzePerformance() {
  return useMutation({
    mutationFn: analyzePerformance,
  });
}
