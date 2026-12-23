'use client';

import React, { Suspense, useRef, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import MessageBubble from '@/components/chat/MessageBubble';
import TypingIndicator from '@/components/chat/TypingIndicator';
import ChatInput from '@/components/chat/ChatInput';
import ChatSidebar from '@/components/chat/ChatSidebar';
import { useChatWorkspace } from '@/components/chat/ChatWorkspaceContext';
import { useChat, type AttachedMaterial } from '@/hooks/useChat';
import { materialsApi } from '@/api/materials.api';
import { History, Plus, X, BookOpen, PanelLeftOpen, ArrowDown, Volume2, VolumeX } from 'lucide-react';
import styles from './chat.module.css';
import StudyDesk from './StudyDesk';
import { useAuthStore } from '@/stores/authStore';

interface Props {
  initialSessionId: string | null;
}

function ChatQueryParamBridge({
  onAttachMaterial,
  onPrefillPrompt,
}: {
  onAttachMaterial: (m: AttachedMaterial | null, hydrate?: boolean) => void;
  onPrefillPrompt: (text: string) => void;
}) {
  const searchParams = useSearchParams();
  const appliedKeyRef = useRef<string>('');

  useEffect(() => {
    const materialId = searchParams?.get('materialId');
    const title = searchParams?.get('title');
    const topic = searchParams?.get('topic');
    const subject = searchParams?.get('subject');
    const prompt = searchParams?.get('prompt');
    const key = `${materialId || ''}|${topic || ''}|${subject || ''}|${prompt || ''}`;
    if (!key.replace(/\|/g, '') || appliedKeyRef.current === key) return;
    appliedKeyRef.current = key;

    let cancelled = false;
    if (materialId) {
      onAttachMaterial({
        id: materialId,
        title: title || 'Study Material',
        fileName: title || 'Attached Study Material',
        processingStatus: 'SELECTED',
      });
      materialsApi
        .getById(materialId)
        .then((mat) => {
          if (!cancelled && mat?.id) {
            onAttachMaterial({
              id: mat.id,
              title: mat.title || title || 'Study Material',
              fileName: mat.fileName || mat.title || 'Attached Study Material',
              fileUrl: mat.fileUrl,
              fileType: mat.fileType,
              fileSizeBytes: mat.fileSizeBytes,
              processingStatus: mat.processingStatus || 'SELECTED',
            }, true);
          }
        })
        .catch(() => {
          // Keep lightweight material placeholder already attached
        });
    }

    if (prompt) {
      onPrefillPrompt(prompt);
    } else if (topic) {
      onPrefillPrompt(
        `Help me master "${topic}"${subject ? ` in ${subject}` : ''} with clear key concepts and practice questions.`,
      );
    } else if (subject) {
      onPrefillPrompt(`Based on my ${subject} materials, exams, and timetable, what should I focus on next?`);
    } else if (materialId && title) {
      onPrefillPrompt(`Summarize the key concepts and high-yield exam topics from "${title}".`);
    }

    return () => {
      cancelled = true;
      appliedKeyRef.current = '';
    };
  }, [searchParams, onAttachMaterial, onPrefillPrompt]);

  return null;
}

export default function ChatContainer({ initialSessionId }: Props) {
  const {
    messages,
    inputText,
    setInputText,
    isThinking,
    partial,
    attachedMaterial,
    setAttachedMaterial,
    voiceMode,
    setVoiceMode,
    sendMessage,
  } = useChat(initialSessionId);
  const { isCollapsed, toggleCollapsed } = useChatWorkspace();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const isNearBottomRef = useRef(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceToBottom < 120;
    isNearBottomRef.current = near;
    setIsNearBottom(near);
  };

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior,
      });
      isNearBottomRef.current = true;
      setIsNearBottom(true);
    }
  };

  useEffect(() => {
    if (scrollRef.current && isNearBottomRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isThinking, partial]);

  const user = useAuthStore((state) => state.user);
  const firstName = (user?.name || user?.fullName || '').trim().split(/\s+/)[0];
  const prefill = React.useCallback((text: string) => setInputText(prev => prev.trim() ? prev : text), [setInputText]);
  const choose = (draft: string, file?: AttachedMaterial) => {
    if (file) setAttachedMaterial(file);
    if (draft) setInputText((previous) => (previous.trim() ? previous.trimEnd() + '\n' + draft : draft));
    document.getElementById('chat-textarea')?.focus();
  };
  return (
    <div className={styles.chatWrapper} data-testid="chat-wrapper" data-empty={messages.length === 0}>
      <Suspense fallback={null}>
        <ChatQueryParamBridge
          onAttachMaterial={setAttachedMaterial}
          onPrefillPrompt={prefill}
        />
      </Suspense>
      {/* ── CHAT TOPBAR / HEADER ── */}
      <div className={styles.chatHeader} data-testid="chat-header">
        <div className={styles.headerLeft}>
          {/* Mobile History Drawer Button */}
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(true)}
            className={styles.mobileHistoryBtn}
            aria-label="Open session history"
            title="Chat History"
            data-testid="mobile-history-toggle-btn"
          >
            <History size={18} />
            <span>History</span>
          </button>

          {/* Desktop Reopen Sidebar Button (when collapsed) */}
          {isCollapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className={styles.btnSidebarToggleHeader}
              aria-label="Open recent sessions panel"
              title="Open recent sessions panel"
              data-testid="header-expand-sidebar-btn"
            >
              <PanelLeftOpen size={18} />
            </button>
          )}

          <div className={styles.tutorIdentity}>
            <BookOpen size={18} aria-hidden="true" />
            <h1 className={styles.tutorName}>Study chat</h1>
          </div>
        </div>

        <div className={styles.headerRight}>
          <button
            type="button"
            onClick={() => {
              const next = !voiceMode;
              setVoiceMode(next);
              if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
              }
            }}
            className={styles.headerNewChatBtn}
            title="Hands-Free Commute Voice Mode (concise spoken explanations)"
            style={voiceMode ? { background: 'rgba(2, 132, 199,0.18)', borderColor: 'rgba(2, 132, 199,0.45)', color: '#0284c7' } : undefined}
          >
            {voiceMode ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{voiceMode ? 'Voice On' : 'Voice Mode'}</span>
          </button>
          <Link
            onClick={() => {
              setInputText('');
              if (!initialSessionId) setAttachedMaterial(null);
            }}
            href="/chat"
            className={styles.headerNewChatBtn}
            title="New Chat Session"
            data-testid="mobile-new-chat-btn"
          >
            <Plus size={15} />
            <span>New Chat</span>
          </Link>
        </div>
      </div>

      {/* ── MOBILE SIDEBAR DRAWER OVERLAY ── */}
      {mobileSidebarOpen && (
        <div
          className={styles.mobileDrawerBackdrop}
          onClick={() => setMobileSidebarOpen(false)}
          data-testid="mobile-drawer-backdrop"
        >
          <div
            className={styles.mobileDrawerContent}
            onClick={(e) => e.stopPropagation()}
            data-testid="mobile-drawer-content"
          >
            <div className={styles.drawerHeader}>
              <span className="font-semibold text-sm">Recent Sessions</span>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className={styles.drawerCloseBtn}
                aria-label="Close history"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto">
              <ChatSidebar
                onSelectSession={() => setMobileSidebarOpen(false)}
                className="!flex !w-full !border-r-0 !h-full"
                isMobileDrawer={true}
              />
            </div>
          </div>
        </div>
      )}

      {/* ── PRIMARY SCROLLABLE MESSAGE REGION ── */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className={styles.scrollArea}
        data-testid="chat-scroll-area"
      >
        <div className={styles.messageList} data-testid="chat-message-list">
          {messages.length === 0 ? (
            <div className={styles.welcome}>
              <h2>
                {firstName ? (
                  <>
                    Hi, <em>{firstName}.</em>
                  </>
                ) : (
                  'Hi there.'
                )}
              </h2>
              <p>Ask a question or choose from your study materials.</p>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {isThinking && (partial ? <div aria-label="Tutor response in progress" aria-busy="true" className={styles.streaming}>{partial}</div> : <TypingIndicator />)}
            </>
          )}
        </div>
      </div>

      <div className={styles.composerWrapper} data-testid="chat-composer-wrapper">
        {!isNearBottom && messages.length > 0 && (
          <button type="button" onClick={() => scrollToBottom('smooth')}
            className={styles.floatingJumpBtn} aria-label="Jump to latest response" data-testid="jump-to-bottom-btn">
            <ArrowDown size={14} /> Latest response
          </button>
        )}
        <ChatInput
          key={initialSessionId ?? "new"}
          hasMessages={messages.length > 0}
          value={inputText}
          onChange={setInputText}
          onSend={sendMessage}
          isThinking={isThinking}
          attachedMaterial={attachedMaterial}
          onAttachMaterial={setAttachedMaterial}
        />
      </div>
      {messages.length === 0 && !initialSessionId && (
        <StudyDesk onChoose={choose} attachedId={attachedMaterial?.id} />
      )}
    </div>
  );
}
