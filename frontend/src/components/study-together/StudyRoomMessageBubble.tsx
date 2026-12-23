'use client';

import React, { useState } from 'react';
import { StudyRoomMessage } from '@/types/api.types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Copy, Check, Sparkles, User, Trash2 } from 'lucide-react';
import styles from './studyRoomBubble.module.css';

interface Props {
  message: StudyRoomMessage;
  currentUserId?: string;
  onAskFollowUp?: (topic: string) => void;
  canDelete?: boolean;
  onDelete?: (messageId: string) => void;
}

function CodeBlock({ children, className }: { children?: React.ReactNode; className?: string }) {
  const [copied, setCopied] = useState(false);
  const text = String(children || '').replace(/\n$/, '');
  const isInline = !className;

  if (isInline) {
    return <code className={styles.inlineCode}>{children}</code>;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const language = className?.replace('language-', '') || 'code';

  return (
    <div className={styles.codeBlockWrapper}>
      <div className={styles.codeBlockHeader}>
        <span className={styles.codeLanguage}>{language}</span>
        <button
          onClick={handleCopy}
          className={styles.copyBtn}
          title="Copy code"
          type="button"
          aria-label="Copy code block"
        >
          {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className={styles.codeContent}>
        <code>{children}</code>
      </pre>
    </div>
  );
}

export default function StudyRoomMessageBubble({ message, currentUserId, canDelete, onDelete }: Props) {
  const isMe = !message.isAi && message.senderId === currentUserId;
  const isAi = message.isAi;
  const [copiedResponse, setCopiedResponse] = useState(false);

  const handleCopyFullMessage = () => {
    navigator.clipboard.writeText(message.message);
    setCopiedResponse(true);
    setTimeout(() => setCopiedResponse(false), 2000);
  };

  const timeFormatted = message.createdAt
    ? new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  if (isAi) {
    return (
      <div className={styles.aiMessageWrapper} data-testid="study-room-ai-message">
        <div className={styles.aiHeader}>
          <div className={styles.aiIdentity}>
            <div className={styles.aiAvatar}>
              <Sparkles size={14} />
            </div>
            <div>
              <span className={styles.aiName}>✨ Room AI Tutor</span>
              <span className={styles.aiBadge}>Academic Assistance</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyFullMessage}
            className={styles.aiCopyBtn}
            title="Copy answer"
            aria-label="Copy full AI response"
          >
            {copiedResponse ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
            <span>{copiedResponse ? 'Copied' : 'Copy'}</span>
          </button>
          {canDelete && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              className={styles.aiCopyBtn}
              title="Delete message"
              aria-label="Delete message"
            >
              <Trash2 size={12} color="#ef4444" />
            </button>
          )}
        </div>

        <div className={styles.aiProseContent}>
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkMath]}
            rehypePlugins={[rehypeKatex]}
            components={{
              code({ className, children }) {
                return <CodeBlock className={className}>{children}</CodeBlock>;
              },
              table({ children }) {
                return (
                  <div className={styles.tableContainer}>
                    <table className={styles.gfmTable}>{children}</table>
                  </div>
                );
              },
              thead({ children }) {
                return <thead className={styles.gfmThead}>{children}</thead>;
              },
              tbody({ children }) {
                return <tbody className={styles.gfmTbody}>{children}</tbody>;
              },
              tr({ children }) {
                return <tr className={styles.gfmTr}>{children}</tr>;
              },
              th({ children }) {
                return <th className={styles.gfmTh}>{children}</th>;
              },
              td({ children }) {
                return <td className={styles.gfmTd}>{children}</td>;
              },
              h1({ children }) {
                return <h1 className={styles.proseH1}>{children}</h1>;
              },
              h2({ children }) {
                return <h2 className={styles.proseH2}>{children}</h2>;
              },
              h3({ children }) {
                return <h3 className={styles.proseH3}>{children}</h3>;
              },
              h4({ children }) {
                return <h4 className={styles.proseH4}>{children}</h4>;
              },
              blockquote({ children }) {
                return <blockquote className={styles.proseBlockquote}>{children}</blockquote>;
              },
              ul({ children }) {
                return <ul className={styles.proseUl}>{children}</ul>;
              },
              ol({ children }) {
                return <ol className={styles.proseOl}>{children}</ol>;
              },
              li({ children }) {
                return <li className={styles.proseLi}>{children}</li>;
              },
              p({ children }) {
                return <p className={styles.proseP}>{children}</p>;
              },
              hr() {
                return <hr className={styles.proseHr} />;
              },
              a({ href, children }) {
                const safeHref = typeof href === 'string' && /^https?:\/\//i.test(href) ? href : '#';
                return (
                  <a href={safeHref} target="_blank" rel="noopener noreferrer" className={styles.proseLink}>
                    {children}
                  </a>
                );
              },
            }}
          >
            {message.message}
          </ReactMarkdown>
        </div>

        {timeFormatted && <div className={styles.timestamp}>{timeFormatted}</div>}
      </div>
    );
  }

  return (
    <div
      className={`${styles.messageRow} ${isMe ? styles.messageRowUser : styles.messageRowPeer}`}
      data-testid={isMe ? 'study-room-user-message' : 'study-room-peer-message'}
    >
      {!isMe && (
        <div className={styles.peerAvatar}>
          <User size={12} />
        </div>
      )}

      <div className={`${styles.bubbleWrapper} ${isMe ? styles.bubbleWrapperUser : styles.bubbleWrapperPeer}`}>
        <div className={styles.senderHeader}>
          <span className={styles.senderName}>{isMe ? 'You' : message.senderName}</span>
          {timeFormatted && <span className={styles.timestampInline}>{timeFormatted}</span>}
          {canDelete && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              aria-label="Delete message"
              title="Delete message"
              className="ml-1 text-muted-foreground hover:text-red-500 cursor-pointer"
            >
              <Trash2 size={11} />
            </button>
          )}
        </div>

        <div className={`${styles.bubble} ${isMe ? styles.bubbleUser : styles.bubblePeer}`}>
          <p className={styles.messageText}>{message.message}</p>
        </div>
      </div>
    </div>
  );
}
