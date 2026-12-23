'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useChatSessions } from '@/hooks/useChat';
import { chatApi } from '@/api/chat.api';
import { Search, MessageSquare, Clock, PanelLeftClose, Trash2 } from 'lucide-react';
import { useChatWorkspace } from './ChatWorkspaceContext';
import styles from './chat.module.css';

interface ChatSidebarProps {
  onSelectSession?: () => void;
  className?: string;
  isMobileDrawer?: boolean;
}

interface ChatSessionItem {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
}

function formatSessionTime(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function groupSessionsByDate(sessions: ChatSessionItem[]): { label: string; items: ChatSessionItem[] }[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).getTime();
  const sevenDaysAgoStart = todayStart - 6 * 86400000;

  const today: ChatSessionItem[] = [];
  const yesterday: ChatSessionItem[] = [];
  const previous7Days: ChatSessionItem[] = [];
  const older: ChatSessionItem[] = [];

  for (const session of sessions) {
    const stamp = session.updatedAt || session.createdAt;
    const time = stamp ? new Date(stamp).getTime() : 0;
    if (isNaN(time) || time === 0) {
      older.push(session);
    } else if (time >= todayStart) {
      today.push(session);
    } else if (time >= yesterdayStart) {
      yesterday.push(session);
    } else if (time >= sevenDaysAgoStart) {
      previous7Days.push(session);
    } else {
      older.push(session);
    }
  }

  const groups: { label: string; items: ChatSessionItem[] }[] = [];
  if (today.length > 0) groups.push({ label: 'Today', items: today });
  if (yesterday.length > 0) groups.push({ label: 'Yesterday', items: yesterday });
  if (previous7Days.length > 0) groups.push({ label: 'Previous 7 Days', items: previous7Days });
  if (older.length > 0) groups.push({ label: 'Older', items: older });

  return groups;
}

export default function ChatSidebar({
  onSelectSession,
  className = '',
  isMobileDrawer = false,
}: ChatSidebarProps) {
  const { data: rawSessions, isLoading } = useChatSessions();
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { toggleCollapsed } = useChatWorkspace();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteSession = async (sessionId: string, isActive: boolean) => {
    setDeletingId(sessionId);
    try {
      await chatApi.deleteSession(sessionId);
      await qc.invalidateQueries({ queryKey: ['chat-sessions'] });
      qc.removeQueries({ queryKey: ['chat-history', sessionId] });
      if (isActive) {
        router.push('/chat');
      }
    } catch {
      // ignore failure silently; user can retry
    } finally {
      setDeletingId(null);
    }
  };

  const [query, setQuery] = React.useState('');
  const sessions = useMemo(() => {
    return (rawSessions || []) as ChatSessionItem[];
  }, [rawSessions]);

  const groupedSessions = useMemo(() => {
    const search = query.trim().toLowerCase();
    return groupSessionsByDate(sessions.filter((item) => (item.title || '').toLowerCase().includes(search)));
  }, [sessions, query]);

  return (
    <aside
      className={`${styles.sidebarContainer} ${className}`}
      data-testid="chat-sidebar"
      aria-label="AI Tutor Chat History"
    >
      {/* ── Top Header Actions ── */}
      <div className={styles.sidebarHeader}>
        <label className={styles.historySearch}>
          <Search size={16} />
          <input
            type="search"
            placeholder="Search chats"
            aria-label="Search chats"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {!isMobileDrawer && (
          <button
            type="button"
            onClick={toggleCollapsed}
            className={styles.btnCollapseSidebar}
            title="Collapse sessions sidebar"
            aria-label="Collapse sessions sidebar"
            data-testid="collapse-sidebar-btn"
          >
            <PanelLeftClose size={16} />
          </button>
        )}
      </div>

      {/* ── Session History List ── */}
      <div className={styles.sidebarScrollArea} data-testid="chat-sidebar-history">
        {isLoading ? (
          <div className={styles.sidebarSkeletonList}>
            <div className={styles.sidebarSkeletonItem} />
            <div className={styles.sidebarSkeletonItem} />
            <div className={styles.sidebarSkeletonItem} />
          </div>
        ) : sessions.length === 0 ? (
          <div className={styles.sidebarEmptyWrap}>
            <div className={styles.sidebarEmptyIconBox}>
              <MessageSquare size={18} />
            </div>
            <p className={styles.sidebarEmptyTitle}>No conversations yet</p>
            <p className={styles.sidebarEmptyDesc}>Your conversations will appear here.</p>
          </div>
        ) : (
          <div className={styles.sessionGroupsList}>
            {!groupedSessions.length && <p className={styles.sidebarEmptyDesc}>No matching conversations.</p>}
            {groupedSessions.map((group) => (
              <div key={group.label} className={styles.sessionGroup}>
                <span className={styles.sessionGroupLabel}>{group.label}</span>
                <div className={styles.sessionItemsColumn}>
                  {group.items.map((session) => {
                    const chatPath = `/chat/${session.id}`;
                    const isActive = pathname === chatPath || pathname.startsWith(`${chatPath}/`);
                    const timeFormatted = formatSessionTime(session.updatedAt || session.createdAt);

                    return (
                      <div
                        key={session.id}
                        className="group relative flex items-center gap-1"
                      >
                        <Link
                          href={chatPath}
                          onClick={onSelectSession}
                          className={`${styles.sessionRow} ${isActive ? styles.sessionRowActive : ''} flex-1 min-w-0`}
                          data-testid={`chat-session-${session.id}`}
                          title={session.title}
                        >
                          <div className={styles.sessionRowLeft}>
                            {isActive ? (
                              <MessageSquare size={14} className={styles.sessionRowIconActive} />
                            ) : (
                              <MessageSquare size={14} className={styles.sessionRowIcon} />
                            )}
                            <span className={styles.sessionRowTitle}>{session.title}</span>
                          </div>

                          {timeFormatted && (
                            <span className={styles.sessionRowTime}>
                              <Clock size={10} />
                              {timeFormatted}
                            </span>
                          )}
                        </Link>
                        <button
                          type="button"
                          disabled={deletingId === session.id}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDeleteSession(session.id, isActive);
                          }}
                          aria-label={`Delete conversation ${session.title}`}
                          title="Delete conversation"
                          className="shrink-0 rounded-md p-1.5 text-muted-foreground opacity-70 hover:opacity-100 hover:bg-red-500/12 hover:text-red-500 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
