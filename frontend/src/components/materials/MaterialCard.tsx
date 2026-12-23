'use client';

import React, { useState, useMemo } from 'react';
import { StudyMaterial, MaterialTopic, MaterialChapter } from '@/types/api.types';
import { getMaterialCategory, getMaterialTypeDisplay } from '@/utils/fileHelpers';
import Image from 'next/image';
import Link from 'next/link';
import {
  FileText,
  Image as ImageIcon,
  Video,
  File,
  Trash2,
  Sparkles,
  BookOpen,
  RotateCw,
  Layers,
  MessageSquare,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  BrainCircuit
} from 'lucide-react';
import { useDeleteMaterial } from '@/hooks/useMaterials';
import { materialsApi } from '@/api/materials.api';
import { useQueryClient } from '@tanstack/react-query';
import { QK } from '@/constants/queryKeys';
import MaterialDetailModal, { MaterialTabType } from './MaterialDetailModal';
import styles from '@/app/(dashboard)/materials/materials.module.css';

interface Props {
  material: StudyMaterial;
  onDeleteSuccess?: () => void;
}

export default function MaterialCard({ material, onDeleteSuccess }: Props) {
  const qc = useQueryClient();
  const { mutate: deleteMaterial, isPending: isDeleting } = useDeleteMaterial();
  const [showLightbox, setShowLightbox] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<MaterialTabType>('summary');
  const [isReprocessing, setIsReprocessing] = useState(false);

  // Parse topics safely
  const parsedTopics: MaterialTopic[] = useMemo(() => {
    if (!material.extractedTopics) return [];
    if (Array.isArray(material.extractedTopics)) return material.extractedTopics;
    try {
      return JSON.parse(material.extractedTopics);
    } catch {
      return [];
    }
  }, [material.extractedTopics]);

  const parsedChapters: MaterialChapter[] = useMemo(() => {
    if (!material.extractedChapters) return [];
    if (Array.isArray(material.extractedChapters)) return material.extractedChapters;
    try {
      return JSON.parse(material.extractedChapters);
    } catch {
      return [];
    }
  }, [material.extractedChapters]);

  const parsedKeywords: string[] = useMemo(() => {
    if (!material.extractedKeywords) return [];
    if (Array.isArray(material.extractedKeywords)) return material.extractedKeywords;
    try {
      return JSON.parse(material.extractedKeywords);
    } catch {
      return [];
    }
  }, [material.extractedKeywords]);

  const getIcon = () => {
    const cat = getMaterialCategory(material);
    switch (cat) {
      case 'pdf':   return <FileText size={20} className="text-red-500" />;
      case 'image': return <ImageIcon size={20} className="text-blue-500" />;
      case 'video': return <Video size={20} className="text-purple-500" />;
      default:      return <File size={20} className="text-emerald-500" />;
    }
  };

  const handlePreview = () => {
    if (!material.fileUrl) {
      setIsDetailModalOpen(true);
      return;
    }
    const cat = getMaterialCategory(material);
    if (cat === 'pdf') {
      window.open(material.fileUrl, '_blank');
    } else if (cat === 'image') {
      setShowLightbox(true);
    } else {
      setIsDetailModalOpen(true);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm(`Are you sure you want to delete "${material.title}" from your library?`)) {
      deleteMaterial(material.id, {
        onSuccess: () => {
          onDeleteSuccess?.();
        }
      });
    }
  };

  const handleReprocess = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      setIsReprocessing(true);
      await materialsApi.reprocess(material.id);
      qc.invalidateQueries({ queryKey: QK.materials });
    } catch (err) {
      console.error('Reprocessing error:', err);
    } finally {
      setIsReprocessing(false);
    }
  };

  const status = material.processingStatus || (material.aiSummary ? 'COMPLETED' : 'PENDING');
  const displayTitle = material.title ? material.title.replace(/_/g, ' ') : 'Untitled Material';
  const subjectName = material.subjectName || (typeof material.subject === 'object' ? (material.subject?.name || (material.subject as { subjectName?: string })?.subjectName) : '') || '';

  // Format date
  const formattedDate = useMemo(() => {
    if (!material.uploadedAt) return '';
    try {
      const d = new Date(material.uploadedAt);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return '';
    }
  }, [material.uploadedAt]);

  const _hasIntelligence = Boolean(
    material.aiSummary ||
    parsedTopics.length > 0 ||
    parsedChapters.length > 0 ||
    parsedKeywords.length > 0 ||
    material.difficultyReason
  );

  return (
    <>
      <div className={styles.matCard} data-testid="material-card">
        {/* Card Header: Icon & Format Badge & Delete Button */}
        <div className={styles.cardHeader}>
          <div className={styles.cardTypeWrap}>
            <div className={styles.iconBox} onClick={handlePreview} style={{ cursor: 'pointer' }}>
              {getIcon()}
            </div>
            <span className={styles.fileTypeBadge}>
              {getMaterialTypeDisplay(material)}
            </span>
          </div>

          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className={styles.deleteBtn}
            title="Delete material"
            aria-label="Delete material"
          >
            <Trash2 size={15} />
          </button>
        </div>

        {/* Card Body: Title, Subject, Date */}
        <div className={styles.cardContent} onClick={() => setIsDetailModalOpen(true)}>
          <h4 className={styles.matTitle} title={displayTitle}>
            {displayTitle}
          </h4>

          <div className={styles.cardMetaRow}>
            {subjectName && (
              <span className={styles.subjectTag}>
                <BookOpen size={10} />
                <span>{subjectName}</span>
              </span>
            )}
            {formattedDate && (
              <span className={styles.uploadDate}>
                {formattedDate}
              </span>
            )}
          </div>

          {/* Semantic Status & Topics Badges */}
          <div className={styles.badgeRow}>
            {status === 'PROCESSING' || status === 'PENDING' ? (
              <span className={styles.statusProcessing}>
                <Clock size={10} className="animate-spin" />
                <span>Analyzing</span>
              </span>
            ) : status === 'FAILED' ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                <span className={styles.statusFailed}>
                  <AlertCircle size={10} />
                  <span>Failed</span>
                </span>
                <button
                  onClick={handleReprocess}
                  disabled={isReprocessing}
                  className={styles.btnDetails}
                  style={{ padding: '2px 6px', fontSize: '0.65rem' }}
                  title="Retry NLP Analysis"
                >
                  <RotateCw size={10} className={isReprocessing ? 'animate-spin' : ''} />
                  Retry
                </button>
              </div>
            ) : (
              <span className={styles.statusReady}>
                <CheckCircle2 size={10} />
                <span>Ready</span>
              </span>
            )}

            {parsedTopics.length > 0 && (
              <span className={styles.topicsCountChip} title={`${parsedTopics.length} Extracted Topics`}>
                <Layers size={10} />
                <span>{parsedTopics.length} {parsedTopics.length === 1 ? 'Topic' : 'Topics'}</span>
              </span>
            )}
          </div>
        </div>

        {/* Card Actions: Summary, Topics & Ask AI Tutor */}
        <div className={styles.cardActions}>
          {material.aiSummary && (
            <button
              type="button"
              className={styles.btnDetails}
              onClick={() => {
                setModalTab('summary');
                setIsDetailModalOpen(true);
              }}
              title="View AI Curriculum Summary"
            >
              <Sparkles size={12} />
              <span>Summary</span>
            </button>
          )}

          {parsedTopics.length > 0 && (
            <button
              type="button"
              className={styles.btnDetails}
              onClick={() => {
                setModalTab('topics');
                setIsDetailModalOpen(true);
              }}
              title={`View ${parsedTopics.length} Extracted Topics`}
            >
              <BookOpen size={12} />
              <span>Topics ({parsedTopics.length})</span>
            </button>
          )}

          {!material.aiSummary && parsedTopics.length === 0 && (
            <button
              type="button"
              className={styles.btnDetails}
              onClick={() => {
                setModalTab('topics');
                setIsDetailModalOpen(true);
              }}
              title="View Details"
            >
              <Eye size={12} />
              <span>Details</span>
            </button>
          )}

          <button
            type="button"
            className={styles.btnDetails}
            onClick={() => {
              setModalTab('quiz');
              setIsDetailModalOpen(true);
            }}
            title="Generate or take interactive quiz from this material"
          >
            <BrainCircuit size={12} />
            <span>Quiz</span>
          </button>

          <Link
            href={`/chat?materialId=${encodeURIComponent(material.id)}&title=${encodeURIComponent(displayTitle)}`}
            className={styles.btnAskAi}
            title="Discuss this material with AI Academic Tutor"
          >
            <MessageSquare size={12} />
            <span>Ask AI</span>
          </Link>
        </div>
      </div>

      {/* Material Detail Modal */}
      <MaterialDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => setIsDetailModalOpen(false)}
        material={material}
        initialTab={modalTab}
        onPreviewFile={handlePreview}
      />

      {/* Lightbox for images */}
      {showLightbox && material.fileUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setShowLightbox(false)}
        >
          <div className="relative w-full h-full max-w-5xl max-h-[90vh]">
            <Image
              src={material.fileUrl}
              alt={material.title}
              fill
              className="object-contain drop-shadow-2xl"
              unoptimized
            />
          </div>
        </div>
      )}
    </>
  );
}


