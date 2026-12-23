'use client';

import React, { useState, useMemo, useId } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMaterials, useDeleteMaterial } from '@/hooks/useMaterials';
import { useSubjects } from '@/hooks/useSubjects';
import { materialsApi } from '@/api/materials.api';
import { QK } from '@/constants/queryKeys';
import { StudyMaterial } from '@/types/api.types';
import { getMaterialCategory, getMaterialTypeDisplay } from '@/utils/fileHelpers';
import UploadZone from '@/components/materials/UploadZone';
import MaterialCard from '@/components/materials/MaterialCard';
import MaterialDetailModal from '@/components/materials/MaterialDetailModal';
import { EmptyState } from '@/components/common/EmptyState';
import Link from 'next/link';
import {
  FileText,
  Image as ImageIcon,
  Video,
  File,
  Plus,
  Search,
  LayoutGrid,
  List,
  Layers,
  Sparkles,
  MessageSquare,
  Trash2,
  BookOpen,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileQuestion,
  X
} from 'lucide-react';
import styles from './materials.module.css';

type FileTypeFilter = 'all' | 'pdf' | 'image' | 'video' | 'doc';
type SortOption = 'recent' | 'title-asc' | 'title-desc' | 'subject';
type ViewMode = 'grid' | 'list';

function onNavigation(refresh: () => void) {
  window.addEventListener('popstate', refresh);
  return () => window.removeEventListener('popstate', refresh);
}

export default function MaterialsPage() {
  const qc = useQueryClient();
  const { data: materials = [], isLoading: loadingMats } = useMaterials();
  const { data: subjects = [] } = useSubjects();
  const { mutate: deleteMaterial } = useDeleteMaterial();

  const search = React.useSyncExternalStore(onNavigation, () => window.location.search, () => '');
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const linkedSubject = subjects.find(subject => subject.id === params.get('subjectId'))?.id;
  const [uploadOpen, setIsUploadOpen] = useState<boolean>();
  const isUploadOpen = uploadOpen ?? (!!linkedSubject && params.get('upload') === '1');
  const [searchQuery, setSearchQuery] = useState('');
  const [chosenSubject, setSelectedSubjectId] = useState<string>();
  const selectedSubjectId = chosenSubject ?? linkedSubject ?? 'all';
  const [selectedType, setSelectedType] = useState<FileTypeFilter>('all');
  const [sortOption, setSortOption] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  // Only open a deep link if the student owns the file and it belongs to this subject, OR explicit quizMaterialId deep link.
  const quizMaterialIdParam = params.get('quizMaterialId');
  const [chosenMaterial, setActiveModalMaterial] = useState<StudyMaterial | null>();
  const [modalInitialTab, setModalInitialTab] = useState<'summary' | 'quiz'>('summary');
  const [recentlyUploaded, setRecentlyUploaded] = useState<StudyMaterial | null>(null);
  const quizDeepLinkMaterial = quizMaterialIdParam
    ? materials.find(m => m.id === quizMaterialIdParam) ?? null
    : null;
  const activeModalMaterial = chosenMaterial !== undefined ? chosenMaterial :
    (quizDeepLinkMaterial ?? (linkedSubject && materials.find(m => m.id === params.get('file') &&
      (m.subjectId ?? (typeof m.subject === 'object' ? m.subject?.id : undefined)) === linkedSubject)));

  const searchId = useId();
  const subjectFilterId = useId();
  const sortFilterId = useId();

  // Multi-dimensional filtering and sorting
  const filteredMaterials = useMemo(() => {
    return materials
      .filter((mat) => {
        // Search query filter (title and aiCategorizedSubject)
        const q = searchQuery.toLowerCase().trim();
        const matchesSearch =
          !q ||
          mat.title.toLowerCase().includes(q) ||
          (mat.aiCategorizedSubject && mat.aiCategorizedSubject.toLowerCase().includes(q));

        // Subject filter
        const matSubjectId =
          mat.subjectId || (typeof mat.subject === 'object' ? mat.subject?.id : undefined);
        const matchesSubject =
          selectedSubjectId === 'all' || matSubjectId === selectedSubjectId;

        // File type filter
        const matchesType =
          selectedType === 'all' || getMaterialCategory(mat) === selectedType;

        return matchesSearch && matchesSubject && matchesType;
      })
      .sort((a, b) => {
        if (sortOption === 'title-asc') {
          return a.title.localeCompare(b.title);
        }
        if (sortOption === 'title-desc') {
          return b.title.localeCompare(a.title);
        }
        if (sortOption === 'subject') {
          const subA = a.subjectName || '';
          const subB = b.subjectName || '';
          return subA.localeCompare(subB);
        }
        // default: 'recent'
        const dateA = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
        const dateB = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
        return dateB - dateA;
      });
  }, [materials, searchQuery, selectedSubjectId, selectedType, sortOption]);

  // Counts per type for filter pills
  const typeCounts = useMemo(() => {
    const counts = { all: materials.length, pdf: 0, image: 0, video: 0, doc: 0 };
    materials.forEach((m) => {
      const cat = getMaterialCategory(m);
      if (cat in counts) {
        counts[cat as keyof typeof counts] += 1;
      }
    });
    return counts;
  }, [materials]);

  const isFiltered =
    searchQuery.trim() !== '' ||
    selectedSubjectId !== 'all' ||
    selectedType !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedSubjectId('all');
    setSelectedType('all');
    setSortOption('recent');
  };

  const getFileIcon = (mat: StudyMaterial | string | null | undefined) => {
    const cat = getMaterialCategory(mat);
    switch (cat) {
      case 'pdf':   return <FileText size={18} className="text-red-500" />;
      case 'image': return <ImageIcon size={18} className="text-blue-500" />;
      case 'video': return <Video size={18} className="text-purple-500" />;
      default:      return <File size={18} className="text-emerald-500" />;
    }
  };

  return (
    <div className={styles.container}>
      {/* ── Knowledge Library Header Row ──────────────────────────────────── */}
      <div className={styles.headerRow}>
        <div className={styles.headerInfo}>
          <h1 className={styles.pageTitle}>Study Materials</h1>
          <p className={styles.pageSubtitle}>
            Your academic library for notes, PDFs, videos, and course resources
            {!loadingMats && materials.length > 0 && (
              <span className="font-medium text-foreground ml-1">
                • {materials.length} {materials.length === 1 ? 'item' : 'items'} in library
              </span>
            )}
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            onClick={() => setIsUploadOpen(!isUploadOpen)}
            className={`${styles.uploadTriggerBtn} ${isUploadOpen ? styles.uploadTriggerBtnActive : ''}`}
            aria-expanded={isUploadOpen}
          >
            {isUploadOpen ? <X size={15} /> : <Plus size={15} />}
            <span>{isUploadOpen ? 'Close Uploader' : '+ Upload Material'}</span>
          </button>
        </div>
      </div>

      {/* ── Collapsible Upload Zone ───────────────────────────────────────── */}
      {isUploadOpen && (
        <UploadZone
          defaultSubject={selectedSubjectId === 'all' ? '' : selectedSubjectId}
          subjects={subjects}
          onUploadSuccess={(uploadedMat) => {
            if (uploadedMat) {
              setRecentlyUploaded(uploadedMat);
            }
          }}
        />
      )}

      {recentlyUploaded && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/35 bg-sky-500/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-sm">
            <Sparkles size={16} className="text-primary shrink-0" />
            <span>
              <strong>{recentlyUploaded.title || 'Your material'}</strong> was uploaded — generate and take an interactive quiz from it right now!
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setModalInitialTab('quiz');
                setActiveModalMaterial(recentlyUploaded);
                setRecentlyUploaded(null);
              }}
              className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Take Interactive Quiz
            </button>
            <button
              type="button"
              onClick={() => setRecentlyUploaded(null)}
              aria-label="Dismiss quiz prompt"
              className="rounded-lg p-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ── Knowledge Library Workspace Card ──────────────────────────────── */}
      <div className={styles.libraryWorkspace}>
        {/* Toolbar Top Row: Search, Subject, Sort, View Mode */}
        <div className={styles.toolbarTopRow}>
          {/* Search Box */}
          <div className={styles.searchBox}>
            <label className={styles.srOnly} htmlFor={searchId}>
              Search materials
            </label>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              placeholder="Search materials by title or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={styles.searchInput}
            />
          </div>

          {/* Controls: Subject, Sort, View Mode */}
          <div className={styles.toolbarControls}>
            {/* Subject Filter */}
            <div>
              <label className={styles.srOnly} htmlFor={subjectFilterId}>
                Filter by subject
              </label>
              <select
                id={subjectFilterId}
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className={styles.filterSelect}
              >
                <option value="all">All Subjects ({materials.length})</option>
                {subjects.map((sub) => {
                  const count = materials.filter(
                    (m) => (m.subjectId || (typeof m.subject === 'object' ? m.subject?.id : undefined)) === sub.id
                  ).length;
                  return (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} {count > 0 ? `(${count})` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Sort Options */}
            <div>
              <label className={styles.srOnly} htmlFor={sortFilterId}>
                Sort materials
              </label>
              <select
                id={sortFilterId}
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as SortOption)}
                className={styles.filterSelect}
              >
                <option value="recent">Recently Uploaded</option>
                <option value="title-asc">Title (A–Z)</option>
                <option value="title-desc">Title (Z–A)</option>
                <option value="subject">Subject (A–Z)</option>
              </select>
            </div>

            {/* View Mode Toggle */}
            <div className={styles.viewModeToggle} role="group" aria-label="View layout mode">
              <button
                type="button"
                className={`${styles.viewModeBtn} ${viewMode === 'grid' ? styles.viewModeBtnActive : ''}`}
                onClick={() => setViewMode('grid')}
                title="Grid View"
                aria-label="Grid View"
              >
                <LayoutGrid size={15} />
              </button>
              <button
                type="button"
                className={`${styles.viewModeBtn} ${viewMode === 'list' ? styles.viewModeBtnActive : ''}`}
                onClick={() => setViewMode('list')}
                title="List View"
                aria-label="List View"
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* Type Filter Pills Row */}
        <div className={styles.typePillsRow}>
          <button
            type="button"
            className={`${styles.typePill} ${selectedType === 'all' ? styles.typePillActive : ''}`}
            onClick={() => setSelectedType('all')}
          >
            <span>All Types</span>
            <span className={styles.typePillCount}>{typeCounts.all}</span>
          </button>

          <button
            type="button"
            className={`${styles.typePill} ${selectedType === 'pdf' ? styles.typePillActive : ''}`}
            onClick={() => setSelectedType('pdf')}
          >
            <FileText size={12} className="text-red-500" />
            <span>PDF</span>
            <span className={styles.typePillCount}>{typeCounts.pdf}</span>
          </button>

          <button
            type="button"
            className={`${styles.typePill} ${selectedType === 'image' ? styles.typePillActive : ''}`}
            onClick={() => setSelectedType('image')}
          >
            <ImageIcon size={12} className="text-blue-500" />
            <span>Images</span>
            <span className={styles.typePillCount}>{typeCounts.image}</span>
          </button>

          <button
            type="button"
            className={`${styles.typePill} ${selectedType === 'video' ? styles.typePillActive : ''}`}
            onClick={() => setSelectedType('video')}
          >
            <Video size={12} className="text-purple-500" />
            <span>Videos</span>
            <span className={styles.typePillCount}>{typeCounts.video}</span>
          </button>

          <button
            type="button"
            className={`${styles.typePill} ${selectedType === 'doc' ? styles.typePillActive : ''}`}
            onClick={() => setSelectedType('doc')}
          >
            <File size={12} className="text-emerald-500" />
            <span>Documents</span>
            <span className={styles.typePillCount}>{typeCounts.doc}</span>
          </button>

          {isFiltered && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs text-primary underline ml-2 cursor-pointer font-medium hover:opacity-80"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className={styles.catalog}>
        {/* ── Materials Catalog Content ─────────────────────────────────────── */}
        {loadingMats ? (
          <div className={styles.materialsGrid} aria-hidden="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className={styles.matCardSkeleton}
                style={{ animationDelay: `${i * 60}ms` }}
              />
            ))}
          </div>
        ) : filteredMaterials.length === 0 ? (
          <EmptyState
            icon={FileQuestion}
            title={isFiltered ? 'No Matching Materials' : 'Your Academic Library is Empty'}
            message={
              isFiltered
                ? 'No documents match your active search or filters. Try a different keyword or reset filters.'
                : 'Upload PDF lecture notes, textbook chapters, or reference materials. The AI will extract curriculum topics and schedule them directly into your study timetable.'
            }
            action={
              isFiltered
                ? {
                    label: 'Reset All Filters',
                    onClick: clearFilters,
                  }
                : {
                    label: 'Upload Your First Material',
                    onClick: () => setIsUploadOpen(true),
                    icon: Plus,
                  }
            }
          />
        ) : viewMode === 'grid' ? (
          /* Grid View Layout */
          <div className={styles.materialsGrid}>
            {filteredMaterials.map((mat) => (
              <MaterialCard key={mat.id} material={mat} />
            ))}
          </div>
        ) : (
          /* List View Layout */
          <div className={styles.materialsList}>
            {filteredMaterials.map((mat) => {
              const displayTitle = mat.title ? mat.title.replace(/_/g, ' ') : 'Untitled Material';
              const subjectName =
                mat.subjectName ||
                (typeof mat.subject === 'object' ? (mat.subject?.name || (mat.subject as { subjectName?: string })?.subjectName) : '') ||
                '';
              const status = mat.processingStatus || (mat.aiSummary ? 'COMPLETED' : 'PENDING');
              
              let topicCount = 0;
              if (Array.isArray(mat.extractedTopics)) {
                topicCount = mat.extractedTopics.length;
              } else if (typeof mat.extractedTopics === 'string') {
                try {
                  topicCount = JSON.parse(mat.extractedTopics).length;
                } catch {
                  topicCount = 0;
                }
              }

              const formattedDate = mat.uploadedAt
                ? new Date(mat.uploadedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : '';

              return (
                <div key={mat.id} className={styles.listRow} data-testid="material-card">
                  {/* Left: Icon, Title, Subject Tag */}
                  <div className={styles.listRowLeft}>
                    <div className={styles.iconBox}>
                      {getFileIcon(mat)}
                    </div>
                    <div className={styles.listRowTitleGroup}>
                      <h4
                        className={styles.listTitle}
                        onClick={() => setActiveModalMaterial(mat)}
                        title={displayTitle}
                      >
                        {displayTitle}
                      </h4>
                      <div className={styles.listRowMeta}>
                        <span className={styles.fileTypeBadge}>{getMaterialTypeDisplay(mat)}</span>
                        {subjectName && (
                          <span className={styles.subjectTag}>
                            <BookOpen size={9} />
                            {subjectName}
                          </span>
                        )}
                        {formattedDate && (
                          <span className={styles.uploadDate}>{formattedDate}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Topics badge, Status, Action Buttons */}
                  <div className={styles.listRowRight}>
                    {topicCount > 0 && (
                      <span className={styles.topicsCountChip}>
                        <Layers size={10} />
                        {topicCount} Topics
                      </span>
                    )}

                    {status === 'PROCESSING' || status === 'PENDING' ? (
                      <span className={styles.statusProcessing}>
                        <Clock size={10} className="animate-spin" />
                        Analyzing
                      </span>
                    ) : status === 'FAILED' ? (
                      <span className={styles.statusFailed}>
                        <AlertCircle size={10} />
                        Failed
                      </span>
                    ) : (
                      <span className={styles.statusReady}>
                        <CheckCircle2 size={10} />
                        Ready
                      </span>
                    )}

                    <button
                      type="button"
                      className={styles.btnDetails}
                      onClick={() => setActiveModalMaterial(mat)}
                      title="View Details"
                    >
                      <Sparkles size={11} />
                      <span>Details</span>
                    </button>

                    <Link
                      href={`/chat?materialId=${encodeURIComponent(mat.id)}&title=${encodeURIComponent(displayTitle)}`}
                      className={styles.btnAskAi}
                      title="Ask AI Academic Tutor"
                    >
                      <MessageSquare size={11} />
                      <span>Ask AI</span>
                    </Link>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Are you sure you want to delete "${mat.title}"?`)) {
                          deleteMaterial(mat.id);
                        }
                      }}
                      className={styles.deleteBtn}
                      title="Delete material"
                      aria-label="Delete material"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      </div>

      {/* List View / Quiz Deep-Link Material Detail Modal */}
      {activeModalMaterial && (
        <MaterialDetailModal
          isOpen={Boolean(activeModalMaterial)}
          onClose={() => {
            setActiveModalMaterial(null);
            setModalInitialTab('summary');
          }}
          material={activeModalMaterial}
          subjects={subjects}
          onUpdateMaterial={async (id, payload) => {
            const updated = await materialsApi.update(id, payload);
            setActiveModalMaterial(updated);
            await Promise.all([
              qc.invalidateQueries({ queryKey: QK.materials }),
              qc.invalidateQueries({ queryKey: QK.timetableInsights }),
              qc.invalidateQueries({ queryKey: QK.readiness }),
            ]);
            return updated;
          }}
          initialTab={quizDeepLinkMaterial && chosenMaterial === undefined ? 'quiz' : modalInitialTab}
          onPreviewFile={() => {
            if (activeModalMaterial.fileUrl) {
              window.open(activeModalMaterial.fileUrl, '_blank');
            }
          }}
        />
      )}
    </div>
  );
}

