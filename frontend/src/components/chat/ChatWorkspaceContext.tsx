'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';

interface ChatWorkspaceContextValue {
  sidebarWidth: number;
  isCollapsed: boolean;
  isDragging: boolean;
  setSidebarWidth: (width: number) => void;
  toggleCollapsed: () => void;
  setCollapsed: (collapsed: boolean) => void;
  startResizing: (e: React.MouseEvent | React.PointerEvent) => void;
}

const ChatWorkspaceContext = createContext<ChatWorkspaceContextValue | null>(null);

const STORAGE_KEY_WIDTH = 'ai-tutor-sidebar-width';
const STORAGE_KEY_COLLAPSED = 'ai-tutor-sidebar-collapsed';
const MIN_WIDTH = 260;
const MAX_WIDTH = 420;
const DEFAULT_WIDTH = 300;

export function ChatWorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidthState] = useState<number>(() => {
    if (typeof window === 'undefined') return DEFAULT_WIDTH;
    try {
      const savedWidth = localStorage.getItem(STORAGE_KEY_WIDTH);
      if (savedWidth) {
        const parsed = parseInt(savedWidth, 10);
        if (!isNaN(parsed) && parsed >= MIN_WIDTH && parsed <= MAX_WIDTH) {
          return parsed;
        }
      }
    } catch {
      // Ignore localStorage unavailable (SSR/private mode)
    }
    return DEFAULT_WIDTH;
  });

  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(STORAGE_KEY_COLLAPSED) === 'true';
    } catch {
      return false;
    }
  });

  const [isDragging, setIsDragging] = useState<boolean>(false);

  const setSidebarWidth = useCallback((width: number) => {
    const clamped = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
    setSidebarWidthState(clamped);
    try {
      localStorage.setItem(STORAGE_KEY_WIDTH, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY_COLLAPSED, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const setCollapsed = useCallback((collapsed: boolean) => {
    setIsCollapsed(collapsed);
    try {
      localStorage.setItem(STORAGE_KEY_COLLAPSED, String(collapsed));
    } catch {
      // ignore
    }
  }, []);

  const startResizing = useCallback(
    (e: React.MouseEvent | React.PointerEvent) => {
      e.preventDefault();
      setIsDragging(true);
      const startX = e.clientX;
      const startWidth = sidebarWidth;

      const handlePointerMove = (moveEvent: PointerEvent | MouseEvent) => {
        const delta = moveEvent.clientX - startX;
        const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + delta));
        setSidebarWidthState(newWidth);
        try {
          localStorage.setItem(STORAGE_KEY_WIDTH, String(newWidth));
        } catch {
          // ignore
        }
      };

      const handlePointerUp = () => {
        setIsDragging(false);
        document.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('pointerup', handlePointerUp);
        document.removeEventListener('mousemove', handlePointerMove);
        document.removeEventListener('mouseup', handlePointerUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      };

      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      document.addEventListener('pointermove', handlePointerMove);
      document.addEventListener('pointerup', handlePointerUp);
      document.addEventListener('mousemove', handlePointerMove);
      document.addEventListener('mouseup', handlePointerUp);
    },
    [sidebarWidth]
  );

  return (
    <ChatWorkspaceContext.Provider
      value={{
        sidebarWidth,
        isCollapsed,
        isDragging,
        setSidebarWidth,
        toggleCollapsed,
        setCollapsed,
        startResizing,
      }}
    >
      {children}
    </ChatWorkspaceContext.Provider>
  );
}

export function useChatWorkspace() {
  const context = useContext(ChatWorkspaceContext);
  if (!context) {
    // Return safe fallback for testing or isolated rendering
    return {
      sidebarWidth: DEFAULT_WIDTH,
      isCollapsed: false,
      isDragging: false,
      setSidebarWidth: () => {},
      toggleCollapsed: () => {},
      setCollapsed: () => {},
      startResizing: () => {},
    };
  }
  return context;
}
