/* eslint-disable react-hooks/set-state-in-effect */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import { chatApi } from '@/api/chat.api';
import { aiApi } from '@/api/ai.api';
import { ChatMessage, ChatSession } from '@/types/api.types';
import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useBackendHealth } from '@/hooks/useBackendHealth';
import { useSoundPreference } from '@/hooks/useSoundPreference';

/**
 * Below this, the reply lands while the student is still looking at the screen and
 * a chime would only be noise. Above it they have probably glanced away, which is
 * the one chat moment worth an audible cue.
 */
const AI_CUE_THRESHOLD_MS = 800;

export interface ChatState {
  messages: ChatMessage[];
  inputText: string;
  isThinking: boolean;
  sessionId: string | null;
}

export const useChatSessions = () => {
  const { isReady } = useBackendHealth();
  return useQuery<ChatSession[]>({
    queryKey: ['chat-sessions'],
    queryFn: aiApi.getSessions,
    staleTime: 30 * 1000, // 30 seconds
    enabled: isReady,
  });
};

export const useChatHistory = (sessionId: string | null) => {
  return useQuery({
    queryKey: ['chat-history', sessionId],
    queryFn: () => chatApi.getHistory(sessionId!),
    enabled: !!sessionId,
  });
};

export interface AttachedMaterial {
  id: string;
  title: string;
  fileName: string;
  fileUrl?: string;
  fileType?: string;
  fileSizeBytes?: number;
  page?: string;
  thumbnailUrl?: string;
  processingStatus?: 'SELECTED' | 'UPLOADING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | string;
}

export const useChat = (initialSessionId: string | null) => {
  const qc = useQueryClient();
  const router = useRouter();
  const { play } = useSoundPreference();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [partial, setPartial] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const account = useAuthStore(state => state.user?.id);
  const [attachedMaterial, setAttachment] = useState<AttachedMaterial | null>(null);
  const [voiceMode, setVoiceMode] = useState(false);
  // Persist only the attachment selection for this tab, account and conversation.
  // Never persist the file URL, a thumbnail, extracted text or chat messages.
  const remember = useCallback((sid: string, file: AttachedMaterial | null) => {
    if (!account) return;
    const key = 'tutor-file:' + account + ':' + sid;
    try {
      if (!file) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({
        id: file.id, title: file.title, fileName: file.fileName, fileType: file.fileType,
        fileSizeBytes: file.fileSizeBytes, page: file.page,
      }));
    } catch { /* Storage can be disabled by the browser. */ }
  }, [account]);
  const setAttachedMaterial = useCallback((file: AttachedMaterial | null, hydrate?: boolean) => {
    if (hydrate) {
      setAttachment(current => current && current.id === file?.id ? {...current, ...file} : current);
      return;
    }
    setAttachment(file);
    if (sessionId) remember(sessionId, file);
  }, [sessionId, remember]);
  useEffect(() => {
    if (!initialSessionId || !account) return;
    try {
      const item = JSON.parse(sessionStorage.getItem('tutor-file:' + account + ':' + initialSessionId) || 'null');
      setAttachment(typeof item?.id === 'string' ? item : null);
    } catch { setAttachment(null); }
  }, [initialSessionId, account]);

  // When the in-flight question was sent, so the cue can tell "answered instantly"
  // from "answered after a wait". Cleared once used.
  const askedAtRef = useRef<number | null>(null);

  // Track last loaded sessionId to detect session changes
  const loadedSessionRef = useRef<string | null>(null);

  // Sync initial history when loaded
  const { data: history } = useChatHistory(sessionId);
  
  useEffect(() => {
    if (history && sessionId && !isThinking && loadedSessionRef.current !== sessionId) {
      setMessages(history);
      loadedSessionRef.current = sessionId;
    }
  }, [history, sessionId, isThinking]);

  // Reset messages immediately when sessionId prop changes
  useEffect(() => {
    if (initialSessionId !== sessionId) {
      setSessionId(initialSessionId);
      setMessages([]);
      setInputText('');
      setPartial('');
      if (!initialSessionId) setAttachment(null);
      loadedSessionRef.current = null;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSessionId]);

  const { mutateAsync: sendMessageMutation } = useMutation({
    mutationFn: (payload: Parameters<typeof chatApi.sendMessage>[0]) => chatApi.sendMessage(payload, setPartial),
    onSuccess: (data) => {
      // 4. Append response
      setMessages(prev => [...prev, data.message]);
      if (voiceMode && typeof window !== 'undefined' && 'speechSynthesis' in window && data.message?.content) {
        try {
          window.speechSynthesis.cancel();
          const spoken = data.message.content.replace(/[#*`>_~]/g, ' ').replace(/\s+/g, ' ').trim();
          const utter = new SpeechSynthesisUtterance(spoken.slice(0, 1200));
          utter.rate = 1.02;
          window.speechSynthesis.speak(utter);
        } catch { /* speech synthesis unavailable */ }
      }

      const waited = askedAtRef.current !== null && Date.now() - askedAtRef.current >= AI_CUE_THRESHOLD_MS;
      if (waited) play('aiResponse');

      if (data.sessionId) qc.invalidateQueries({queryKey: ['chat-history', data.sessionId]});
      if (data.sessionId && attachedMaterial) {
        const page = data.message.content.match(/^\*\*Attachment · Page (\d+) /)?.[1];
        const updated = {...attachedMaterial, page};
        remember(data.sessionId, updated);
        setAttachment(current => current?.id === updated.id ? updated : current);
      }
      // If a new session was created, update URL and state
      if (!sessionId && data.sessionId) {
        // The route change owns session selection. Updating early replays the old file deep link.
        qc.invalidateQueries({ queryKey: ['chat-sessions'] });
        router.push(`/chat/${data.sessionId}`);
      }
    },
    onSettled: () => {
      setPartial('');
      // 5. setIsThinking(false)
      setIsThinking(false);
      askedAtRef.current = null;
    }
  });

  const sendMessage = useCallback(async () => {
    if ((!inputText.trim() && !attachedMaterial) || isThinking) return;

    let messageContent = inputText.trim();
    const isImage = attachedMaterial?.fileType?.includes('image') || 
                    attachedMaterial?.fileName?.match(/\.(jpg|jpeg|png|webp|gif)$/i);

    if (attachedMaterial && !messageContent) {
      if (isImage) {
        messageContent = `Please review and explain this study diagram/image: "${attachedMaterial.title || attachedMaterial.fileName}"`;
      } else {
        messageContent = `Please review and summarize the attached study material: "${attachedMaterial.title || attachedMaterial.fileName}"`;
      }
    }

    if (attachedMaterial?.page && !/\b(?:pages?|pg|p\.|entire|whole|overview|all pages)\b/i.test(messageContent)) {
      messageContent = 'Page ' + attachedMaterial.page + '\n' + messageContent;
    }

    const attachBadge = isImage ? 'Image' : 'File';
    const optimisticMessage: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: 'user',
      content: attachedMaterial 
        ? `${attachBadge} · ${attachedMaterial.title || attachedMaterial.fileName}\n\n${messageContent}`
        : messageContent,
      sessionId: sessionId || 'temp',
      timestamp: new Date().toISOString(),
    };

    // 1. Append instantly (optimistic)
    setMessages(prev => [...prev, optimisticMessage]);
    const currentInput = messageContent;
    const currentMaterialId = attachedMaterial?.id;
    setInputText('');
    if (sessionId) loadedSessionRef.current = sessionId;
    
    // 2. setIsThinking(true)
    setIsThinking(true);
    askedAtRef.current = Date.now();

    try {
      // 3. POST /api/ai/chat
      await sendMessageMutation({ 
        message: currentInput, 
        sessionId: sessionId || undefined,
        materialId: currentMaterialId,
        currentScreen: 'chat',
        voiceMode,
      });
    } catch (err: unknown) {
      setIsThinking(false);

      // Determine if this is an auth error (401 or 403)
      const isAuthError = err instanceof Error && 
        (err.message.includes('Session expired') || err.message.includes('sign in'));
      
      // Determine if it's a network error
      const isNetworkError = err instanceof Error && 
        (err.message.includes('reach the server') || err.message.includes('timed out'));

      let displayMessage: string;

      if (isAuthError) {
        // Auth errors: guide the user to re-login; also attempt a background token refresh
        displayMessage = '🔐 Your session has expired. Please **sign out and sign back in** to continue chatting.';
        // Attempt silent refresh so next message works without page reload
        try {
          const { auth } = await import('@/lib/firebase');
          const currentUser = auth.currentUser;
          if (currentUser) {
            const freshToken = await currentUser.getIdToken(true);
            await fetch('/api/auth/refresh', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ firebaseToken: freshToken }),
            });
            // Retry succeeded — clear error message and try sending again
            displayMessage = '🔄 Session refreshed. Please send your message again.';
          }
        } catch {
          // Silent refresh failed — keep the re-login message
        }
      } else if (isNetworkError) {
        displayMessage = '📡 Unable to reach the AI service. Please check your connection and try again.';
      } else {
        displayMessage = err instanceof Error ? err.message : '⚠️ Unable to generate a response. Please try again.';
      }

      setMessages(prev => [
        ...prev,
        {
          id: 'error-' + Date.now(),
          role: 'assistant',
          content: displayMessage,
      sessionId: sessionId || `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  }, [inputText, isThinking, sessionId, attachedMaterial, voiceMode, sendMessageMutation]);

  return {
    messages,
    inputText,
    setInputText,
    isThinking,
    partial,
    sessionId,
    attachedMaterial,
    setAttachedMaterial,
    voiceMode,
    setVoiceMode,
    sendMessage,
  };
};
