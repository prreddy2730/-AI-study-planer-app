'use client';

import React, { useCallback, useId, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, Loader2, FolderPlus } from 'lucide-react';
import { useUploadMaterial } from '@/hooks/useMaterials';
import { useToast } from '@/components/ui/ToastProvider';
import { StudyMaterial, Subject } from '@/types/api.types';
import styles from '@/app/(dashboard)/materials/materials.module.css';

interface Props {
  subjects: Subject[];
  defaultSubject?: string;
  onUploadSuccess?: (material?: StudyMaterial) => void;
}

export default function UploadZone({ subjects, defaultSubject = '', onUploadSuccess }: Props) {
  const [selectedSubject, setSelectedSubject] = useState<string>(defaultSubject);
  const [error, setError] = useState<string>('');
  const { mutateAsync: uploadFile, isPending } = useUploadMaterial();
  const { toast } = useToast();
  const selectId = useId();

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (!selectedSubject) {
      setError('Please select a subject folder before uploading.');
      return;
    }
    setError('');

    let uploaded = 0;
    let lastUploaded: StudyMaterial | undefined;
    for (const file of acceptedFiles) {
      try {
        lastUploaded = await uploadFile({
          file,
          title: file.name.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
          subjectId: selectedSubject,
        });
        uploaded += 1;
      } catch (err) {
        console.error('Upload failed for', file.name, err);
        const detail = err instanceof Error && err.message ? err.message.trim() : '';
        setError(detail && !detail.includes(file.name)
          ? `Failed to upload ${file.name}: ${detail}`
          : (detail || `Failed to upload ${file.name}`));
      }
    }

    if (uploaded > 0) {
      toast.success(
        uploaded === 1
          ? 'Material uploaded! AI is extracting topics and building an interactive quiz.'
          : `${uploaded} materials uploaded! AI topic extraction and quiz generation started.`,
        'uploadComplete'
      );
      onUploadSuccess?.(lastUploaded);
    }
  }, [selectedSubject, uploadFile, toast, onUploadSuccess]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: isPending,
  });

  return (
    <div className={styles.uploadSection}>
      <div className={styles.uploadHeader}>
        <div className={styles.uploadTitleGroup}>
          <FolderPlus size={18} className="text-primary" />
          <h3 className={styles.uploadTitle}>Upload Study Resources</h3>
        </div>

        <div className={styles.subjectSelectGroup}>
          <label className={styles.subjectSelectLabel} htmlFor={selectId}>
            Upload To:
          </label>
          <select
            id={selectId}
            className={styles.subjectSelect}
            value={selectedSubject}
            onChange={(e) => {
              setSelectedSubject(e.target.value);
              setError('');
            }}
          >
            <option value="" disabled>Select Subject Folder</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>{sub.name}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <p className={styles.uploadError} role="alert">{error}</p>}

      <div
        {...getRootProps()}
        aria-busy={isPending || undefined}
        className={`${styles.dropZone} ${isDragActive ? styles.dropZoneActive : ''} ${isPending ? styles.dropZoneDisabled : ''}`}
      >
        <input {...getInputProps()} />

        {isPending ? (
          <>
            <div className={styles.uploadIconWrap}>
              <Loader2 size={22} className="animate-spin text-primary" aria-hidden="true" />
            </div>
            <p className={styles.uploadMainText}>Uploading to secure knowledge vault…</p>
            <p className={styles.uploadSubText}>Extracting text and curriculum structure...</p>
          </>
        ) : (
          <>
            <div className={styles.uploadIconWrap}>
              <UploadCloud size={22} aria-hidden="true" />
            </div>
            <p className={styles.uploadMainText}>
              {isDragActive ? 'Drop your files to upload...' : 'Drag & drop academic files here, or click to browse'}
            </p>
            <p className={styles.uploadSubText}>
              Supports PDF, PPT/PPTX slides, DOCX, XLSX/CSV, TXT/MD, images &amp; ZIP (up to 50MB)
            </p>
          </>
        )}
      </div>
    </div>
  );
}

