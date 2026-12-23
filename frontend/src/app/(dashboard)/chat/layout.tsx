'use client';

import React from 'react';
import { ChatWorkspaceProvider, useChatWorkspace } from '@/components/chat/ChatWorkspaceContext';
import ChatSidebar from '@/components/chat/ChatSidebar';
import styles from '@/components/chat/chat.module.css';

function ChatWorkspaceLayout({ children }: { children: React.ReactNode }) {
  const { sidebarWidth, isCollapsed, startResizing, isDragging } = useChatWorkspace();

  return (
    <div className={styles.workspaceWrapper} data-testid="chat-workspace-wrapper">
      {/* Desktop Resizable / Collapsible Sidebar Shell */}
      <div
        className={`${styles.sidebarWrapper} ${isCollapsed ? styles.sidebarCollapsed : ''} ${isDragging ? styles.sidebarNoTransition : ''}`}
        style={{ width: isCollapsed ? 0 : `${sidebarWidth}px` }}
      >
        <ChatSidebar />
      </div>

      {/* Draggable Vertical Divider (Desktop Only) */}
      {!isCollapsed && (
        <div
          className={`${styles.resizeDivider} ${isDragging ? styles.resizeDividerActive : ''}`}
          onMouseDown={startResizing}
          onPointerDown={startResizing}
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize recent sessions sidebar"
          title="Drag to resize session sidebar"
          data-testid="chat-sidebar-resizer"
        >
          <div className={styles.resizeHandle} />
        </div>
      )}

      {/* Main Chat Workspace Area */}
      <div className={styles.mainChatArea}>
        {children}
      </div>
    </div>
  );
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <ChatWorkspaceProvider>
      <ChatWorkspaceLayout>{children}</ChatWorkspaceLayout>
    </ChatWorkspaceProvider>
  );
}
