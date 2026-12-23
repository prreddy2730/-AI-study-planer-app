'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, FileText, Loader2, Mic, MicOff, Paperclip, X } from 'lucide-react';
import { useUploadMaterial } from '@/hooks/useMaterials';
import type { AttachedMaterial } from '@/hooks/useChat';
import StudyTools from './StudyTools';
import styles from './Composer.module.css';

interface Props {
  value: string;
  onChange: (val: string) => void;
  onSend: () => void;
  isThinking: boolean;
  hasMessages?: boolean;
  attachedMaterial: AttachedMaterial | null;
  onAttachMaterial: (mat: AttachedMaterial | null) => void;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.doc', '.docx', '.txt'];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

// Reveal the student's own thumbnail in the shuffled 6 × 6 tile pattern.
const tileDelays = Array.from({ length: 36 }, (_, i) => ((i * 13) % 36) * 12);

function pull(event: React.PointerEvent<HTMLButtonElement>) {
  if (event.pointerType !== 'mouse' || event.currentTarget.disabled ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = event.currentTarget.getBoundingClientRect();
  const dx = (event.clientX - box.left - box.width / 2) * .16;
  const dy = (event.clientY - box.top - box.height / 2) * .16;
  event.currentTarget.style.setProperty('--pull-x', dx + 'px');
  event.currentTarget.style.setProperty('--pull-y', dy + 'px');
}

function resetPull(event: React.PointerEvent<HTMLButtonElement>) {
  event.currentTarget.style.removeProperty('--pull-x');
  event.currentTarget.style.removeProperty('--pull-y');
}

export default function ChatInput({
  value, onChange, onSend, isThinking, hasMessages = false, attachedMaterial: file, onAttachMaterial,
}: Props) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [upload, setUpload] = useState<{name: string; percent: number} | null>(null);
  const [error, setError] = useState('');
  const [thumbnail, setThumbnail] = useState<{id: string; src: string} | null>(null);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const { mutateAsync: save } = useUploadMaterial();

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as unknown as {
      SpeechRecognition?: new () => {
        lang: string; interimResults: boolean; continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void; onend: () => void; start: () => void; stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string; interimResults: boolean; continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void; onend: () => void; start: () => void; stop: () => void;
      };
    }).SpeechRecognition || (window as unknown as {
      webkitSpeechRecognition?: new () => {
        lang: string; interimResults: boolean; continuous: boolean;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void; onend: () => void; start: () => void; stop: () => void;
      };
    }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice dictation is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (e) => {
        const transcript = Array.from(e.results).map(r => r[0]?.transcript || '').join(' ').trim();
        if (transcript) {
          onChange(value.trim() ? `${value.trimEnd()} ${transcript}` : transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };
  const busy = isThinking || !!upload;
  const canSend = !busy && (!!value.trim() || !!file);
  const pdf = file?.fileType?.includes('pdf') || file?.fileName?.toLowerCase().endsWith('.pdf');

  useEffect(() => {
    const input = textarea.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = input.scrollHeight + 'px';
  }, [value]);

  useEffect(() => {
    if (thumbnail) return () => URL.revokeObjectURL(thumbnail.src);
  }, [thumbnail]);

  const send = () => {
    if (!canSend) return;
    setError('');
    onSend();
  };

  const attach = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected || busy) return;
    if (!selected.size) return setError('Choose a non-empty file.');
    if (selected.size > MAX_FILE_SIZE) return setError('Choose a file up to 50 MB.');
    const name = selected.name;
    if (!ALLOWED_EXTENSIONS.some(ext => name.toLowerCase().endsWith(ext))) {
      return setError('Choose a PDF, Word document, text file, JPG, PNG or WebP.');
    }
    setError('');
    setUpload({name, percent: 0});
    try {
      const title = name.replace(/\.[^/.]+$/, '');
      const saved = await save({
        file: selected, title, subjectId: '',
        onProgress: percent => setUpload({name, percent}),
      });
      if (!saved?.id) throw new Error('The upload did not finish. Try again.');
      const image = /\.(png|jpe?g|webp)$/i.test(name);
      setThumbnail(image && URL.createObjectURL ? {id: saved.id, src: URL.createObjectURL(selected)} : null);
      onAttachMaterial({
        id: saved.id, title: saved.title || title, fileName: name, fileUrl: saved.fileUrl,
        fileSizeBytes: selected.size, fileType: selected.type || saved.fileType,
        processingStatus: saved.processingStatus || 'PENDING',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Try again.');
    } finally {
      setUpload(null);
    }
  };

  return (
    <div className={styles.composer} data-testid="chat-input-container" data-empty={!hasMessages}>
      <input ref={picker} type="file" accept={ALLOWED_EXTENSIONS.join(',')} hidden
        onChange={attach} aria-label="Attach academic material or image" id="chat-file-input" />
      {upload ? (
        <div className={styles.file} role="status">
          <FileText size={18} />
          <span className={styles.fileName}>{upload.name}</span>
          <span>Uploading{upload.percent > 0 ? ' ' + upload.percent + '%' : '…'}</span>
          <div role="progressbar" aria-label="Uploading file" aria-valuenow={upload.percent || undefined}
            className={styles.progress}>
            <i style={upload.percent ? {width: upload.percent + '%'} : undefined} />
          </div>
        </div>
      ) : file && (
        <div key={file.id} className={styles.file}>
          {thumbnail?.id === file.id && (
            <span className={styles.thumbnail} aria-hidden="true" style={{backgroundImage: 'url(' + thumbnail.src + ')'}}>
              {tileDelays.map(delay => <i key={delay} style={{animationDelay: delay + 'ms'}} />)}
            </span>
          )}
          <span className={styles.success} role="img" aria-label="Attached"><Check size={13} /></span>
          <span className={styles.fileName} title={file.fileName}>{file.title || file.fileName}</span>
          <span className={styles.meta}>{file.page ? 'Page ' + file.page : file.fileSizeBytes ? formatFileSize(file.fileSizeBytes) : ''}</span>
          <button type="button" onClick={() => {setThumbnail(null); setError(''); onAttachMaterial(null);}}
            disabled={isThinking} aria-label="Remove attached document"><X size={16} /></button>
        </div>
      )}
      {error && <div role="alert" className={styles.error}>
        {error}<button type="button" aria-label="Dismiss upload error" onClick={() => setError('')}><X size={15} /></button>
      </div>}
      <div className={styles.bar}>
        <button type="button" id="btn-chat-attach" onClick={() => picker.current?.click()} disabled={busy}
          className={styles.attach} aria-label="Attach PDF, notes, or image" title="Attach a file">
          <Paperclip size={19} />
        </button>
        <textarea
          id="chat-textarea" ref={textarea} value={value} rows={1} disabled={isThinking}
          onChange={event => onChange(event.target.value)}
          onKeyDown={event => {
            if (!event.nativeEvent.isComposing && event.key === 'Enter' && !event.shiftKey && !event.ctrlKey) {
              event.preventDefault();
              send();
            }
          }}
          placeholder={pdf ? 'Ask about a page…' : file ? 'Ask about this file…' : 'Ask a question…'}
          aria-label="Chat input message"
        />
        {!busy && <StudyTools attached={!!file} hasContext={hasMessages || !!value.trim()} onChoose={prompt => {
          onChange(value.trim() ? value.trimEnd() + '\n' + prompt : prompt);
          textarea.current?.focus();
        }} />}
        {!busy && (
          <button
            type="button"
            onClick={toggleVoiceInput}
            className={styles.attach}
            aria-label={listening ? 'Stop voice dictation' : 'Ask by voice'}
            title={listening ? 'Listening… click to stop' : 'Speak question (Voice Q&A)'}
            style={listening ? { color: '#ef4444' } : undefined}
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
        )}
        <button type="button" id="btn-chat-send" className={styles.send} onClick={send}
          onPointerMove={pull} onPointerLeave={resetPull} onPointerDown={resetPull}
          disabled={!canSend} aria-label="Send message" title="Send message">
          {busy ? <Loader2 className={styles.loader} size={18} /> : <ArrowUp size={20} />}
        </button>
      </div>
    </div>
  );
}
