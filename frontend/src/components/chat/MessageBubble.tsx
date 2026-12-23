'use client';

import React, { useState } from 'react';
import { ChatMessage } from '@/types/api.types';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { tutorMath } from '@/utils/tutorMath';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Copy, Check, BookOpen, Play, ExternalLink, PlayCircle, Volume2, Square } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import AvatarImage from '@/components/common/AvatarImage';
import styles from './chat.module.css';

interface Props {
  message: ChatMessage;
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
      // Clipboard unavailable (e.g. HTTP context or permission denied)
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

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === 'user';
  const { user } = useAuthStore();
  const [copiedResponse, setCopiedResponse] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  
  const rowClass = isUser ? styles.bubbleRowUser : styles.bubbleRowBot;
  const contentClass = isUser ? styles.bubbleContentUser : styles.bubbleContentBot;
  const avatarClass = isUser ? styles.avatarUser : styles.avatarBot;
  const boxClass = isUser ? styles.bubbleBoxUser : styles.bubbleBoxBot;
  const timeClass = isUser ? styles.timestampUser : styles.timestampBot;

  const photo = user?.photoUrl || user?.profilePictureUrl;
  const initial = (user?.name || user?.fullName || 'U').charAt(0).toUpperCase();

  const source = !isUser && message.content.match(/^\*\*Attachment · ([^\n*]+)\*\*\s*\n/);
  const body = isUser ? message.content : tutorMath(source ? message.content.slice(source[0].length) : message.content);

  const handleCopyFullMessage = () => {
    navigator.clipboard.writeText(message.content);
    setCopiedResponse(true);
    setTimeout(() => setCopiedResponse(false), 2000);
  };

  return (
    <div className={`${styles.bubbleRow} ${rowClass}`}>
      <div className={`${styles.bubbleContent} ${contentClass}`}>
        
        <div className={`${styles.avatar} ${avatarClass}`} style={{ overflow: 'hidden' }}>
          {isUser ? (
            photo ? (
              <AvatarImage
                src={photo}
                alt="User"
                width={32}
                height={32}
                style={{ borderRadius: '50%', objectFit: 'cover' }}
                fallback={<span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{initial}</span>}
              />
            ) : (
              <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{initial}</span>
            )
          ) : (
            <BookOpen size={16} />
          )}
        </div>

        <div className={`${styles.bubbleBox} ${boxClass}`}>
          {/* Subtle Material Grounding Badge */}
          {source && (
            <div className={styles.materialGroundingBadge} data-testid="grounding-badge">
              <BookOpen size={12} className={styles.groundingIcon} />
              <span>Attachment · {source[1]}</span>
            </div>
          )}

          {isUser ? (
            <p className={styles.bubbleText} style={{ whiteSpace: 'pre-wrap' }}>{message.content}</p>
          ) : (
            <div className={styles.bubbleProse}>
              {body.split(/(?=^#{2,4} (?:Worked Example|Step-by-Step Method|Example|Explanation|Why It Matters)\b)/im).map((section,index) => {
                const fold = section.match(/^#{2,4} (.+)\n/i);
                const content = <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={{
                  // Code blocks and inline code
                  code({ className, children }) {
                    return <CodeBlock className={className}>{children}</CodeBlock>;
                  },
                  // Responsive GFM Tables
                  table({ children }) {
                    return (
                      <div className={styles.tableContainer} role="region" aria-label="Scrollable table" tabIndex={0}>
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
                  // Headings with visual hierarchy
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
                  // Educational Callout Blockquotes
                  blockquote({ children }) {
                    return <blockquote className={styles.proseBlockquote}>{children}</blockquote>;
                  },
                  // Lists
                  ul({ children }) {
                    return <ul className={styles.proseUl}>{children}</ul>;
                  },
                  ol({ children }) {
                    return <ol className={styles.proseOl}>{children}</ol>;
                  },
                  li({ children }) {
                    return <li className={styles.proseLi}>{children}</li>;
                  },
                  // Paragraphs
                  p({ children }) {
                    return <p className={styles.proseP}>{children}</p>;
                  },
                  // Links
                  a({ href, children }) {
                    const safeHref = typeof href === 'string' && /^https?:\/\//i.test(href) ? href : '#';
                    return (
                      <a href={safeHref} target="_blank" rel="noopener noreferrer" className={styles.proseLink}>
                        {children}
                      </a>
                    );
                  },
                  // Dividers
                  hr() {
                    return <hr className={styles.proseHr} />;
                  },
                }}
              >
                {fold && index > 0 ? section.slice(fold[0].length) : section}
              </ReactMarkdown>;
                return fold && index > 0 ? <details className={styles.lesson} key={index} open>
                  <summary>{fold[1]}</summary>{content}
                </details> : <React.Fragment key={index}>{content}</React.Fragment>;
              })}
            </div>
          )}

          {/* YouTube Video Recommendations (if returned by AI Tutor) */}
          {!isUser && message.recommendedVideos && message.recommendedVideos.length > 0 && (
            <div className="mt-3 pt-3 border-t border-[var(--glass-border)]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-2">
                <PlayCircle size={14} className="text-red-500" />
                <span>Recommended YouTube Lectures</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {message.recommendedVideos.map((vid, idx) => (
                  <a
                    key={vid.videoId || `${vid.watchUrl}-${idx}`}
                    href={vid.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group rounded-xl border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] hover:bg-[var(--glass-bg-elevated)] hover:border-primary/40 transition-all overflow-hidden flex flex-col no-underline"
                  >
                    {vid.thumbnailUrl && (
                      <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={vid.thumbnailUrl}
                          alt={vid.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-90 group-hover:opacity-100">
                          <span className="h-8 w-8 rounded-full bg-sky-600/90 text-white flex items-center justify-center shadow">
                            <Play size={14} fill="currentColor" />
                          </span>
                        </span>
                        {vid.duration && (
                          <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {vid.duration}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="p-2 flex flex-col gap-1 flex-1 justify-between">
                      <div className="text-xs font-semibold text-foreground line-clamp-2 leading-snug">
                        {vid.title}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground mt-1">
                        <span className="truncate">{vid.channelName}</span>
                        <ExternalLink size={11} className="shrink-0 opacity-70" />
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Assistant Action Bar */}
          {!isUser && (
            <div className={styles.botActionBar}>
              <button
                type="button"
                onClick={handleCopyFullMessage}
                className={styles.actionBtn}
                title="Copy response"
                aria-label="Copy full AI response"
              >
                {copiedResponse ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                <span>{copiedResponse ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
                  if (speaking) {
                    window.speechSynthesis.cancel();
                    setSpeaking(false);
                    return;
                  }
                  window.speechSynthesis.cancel();
                  const clean = (message.content || '').replace(/[#*`>_~]/g, ' ').replace(/\s+/g, ' ').trim();
                  const u = new SpeechSynthesisUtterance(clean.slice(0, 1500));
                  u.onend = () => setSpeaking(false);
                  u.onerror = () => setSpeaking(false);
                  setSpeaking(true);
                  window.speechSynthesis.speak(u);
                }}
                className={styles.actionBtn}
                title={speaking ? 'Stop reading aloud' : 'Listen to explanation'}
                aria-label={speaking ? 'Stop reading aloud' : 'Listen to explanation'}
              >
                {speaking ? <Square size={11} className="text-sky-500" /> : <Volume2 size={12} />}
                <span>{speaking ? 'Stop' : 'Listen'}</span>
              </button>
            </div>
          )}

          <div className={`${styles.timestamp} ${timeClass}`}>
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>
    </div>
  );
}
