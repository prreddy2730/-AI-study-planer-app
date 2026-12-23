/**
 * Canonical File Type Normalization & Categorization for Study Materials.
 *
 * Ground Truth: Backend stores raw MIME types (e.g. "application/pdf", "image/png",
 * "application/vnd.openxmlformats-officedocument.wordprocessingml.document") in `fileType`,
 * or occasionally short category codes or file extensions.
 *
 * This utility provides ONE single source of truth for:
 * 1. Categorization ('pdf' | 'image' | 'video' | 'doc' | 'other')
 * 2. Display badges ('PDF', 'Image', 'Video', 'Document', 'File')
 * 3. File size formatting (e.g. "2.4 MB", "512 KB")
 */

export type MaterialCategory = 'pdf' | 'image' | 'video' | 'doc' | 'other';

export interface MaterialLike {
  fileType?: string | null;
  fileName?: string | null;
  title?: string | null;
  fileUrl?: string | null;
  materialType?: string | null;
}

/**
 * Returns the canonical category for any material object, MIME type string, or file path/name.
 */
export function getMaterialCategory(input: MaterialLike | string | null | undefined): MaterialCategory {
  if (!input) return 'other';

  let rawType = '';
  let nameOrUrl = '';
  let materialType = '';

  if (typeof input === 'string') {
    rawType = input.toLowerCase().trim();
    nameOrUrl = input.toLowerCase().trim();
  } else {
    rawType = (input.fileType || '').toLowerCase().trim();
    nameOrUrl = (input.fileName || input.title || input.fileUrl || '').toLowerCase().trim();
    materialType = (input.materialType || '').toLowerCase().trim();
  }

  // 1. Explicit materialType enum from backend (if present)
  if (materialType === 'pdf') return 'pdf';
  if (materialType === 'image') return 'image';
  if (materialType === 'video') return 'video';
  if (
    materialType === 'doc' ||
    materialType === 'docx' ||
    materialType === 'document' ||
    materialType === 'notes' ||
    materialType === 'assignment'
  ) {
    return 'doc';
  }

  // 2. MIME type & Substring matching
  if (
    rawType.includes('pdf') ||
    rawType === 'application/pdf' ||
    rawType === 'application/x-pdf' ||
    rawType === 'application/acrobat' ||
    rawType === 'applications/vnd.pdf' ||
    rawType === 'text/pdf' ||
    rawType === 'text/x-pdf'
  ) {
    return 'pdf';
  }

  if (
    rawType.startsWith('image/') ||
    rawType === 'image/jpeg' ||
    rawType === 'image/png' ||
    rawType === 'image/webp' ||
    rawType === 'image/gif' ||
    rawType === 'image/svg+xml' ||
    rawType === 'image/bmp' ||
    rawType === 'image/tiff' ||
    rawType === 'image/x-icon' ||
    rawType === 'image/vnd.microsoft.icon'
  ) {
    return 'image';
  }

  if (
    rawType.startsWith('video/') ||
    rawType === 'video/mp4' ||
    rawType === 'video/webm' ||
    rawType === 'video/quicktime' ||
    rawType === 'video/x-matroska' ||
    rawType === 'video/x-msvideo' ||
    rawType === 'video/ogg'
  ) {
    return 'video';
  }

  if (
    rawType.includes('word') ||
    rawType.includes('document') ||
    rawType.includes('presentation') ||
    rawType.includes('powerpoint') ||
    rawType.includes('excel') ||
    rawType.includes('spreadsheet') ||
    rawType.includes('msword') ||
    rawType.includes('officedocument') ||
    rawType.startsWith('text/') ||
    rawType === 'application/rtf' ||
    rawType === 'application/json' ||
    rawType === 'application/xml' ||
    rawType === 'text/plain' ||
    rawType === 'text/markdown' ||
    rawType === 'text/csv'
  ) {
    return 'doc';
  }

  // 3. File extension fallback on name or URL
  if (/\.pdf(\?.*)?$/i.test(nameOrUrl)) return 'pdf';
  if (/\.(jpg|jpeg|png|webp|gif|svg|bmp|ico|tiff|heic)(\?.*)?$/i.test(nameOrUrl)) return 'image';
  if (/\.(mp4|webm|mov|mkv|avi|m4v|3gp|wmv|flv|ogv)(\?.*)?$/i.test(nameOrUrl)) return 'video';
  if (/\.(doc|docx|ppt|pptx|xls|xlsx|txt|md|rtf|epub|csv|odt|ods|odp)(\?.*)?$/i.test(nameOrUrl)) return 'doc';

  // 4. Exact short strings
  if (rawType === 'pdf') return 'pdf';
  if (rawType === 'image' || rawType === 'images' || rawType === 'img') return 'image';
  if (rawType === 'video' || rawType === 'videos') return 'video';
  if (
    rawType === 'doc' || rawType === 'docs' || rawType === 'docx' ||
    rawType === 'ppt' || rawType === 'pptx' || rawType === 'ppsx' ||
    rawType === 'xls' || rawType === 'xlsx' || rawType === 'csv' ||
    rawType === 'odt' || rawType === 'odp' || rawType === 'ods' ||
    rawType === 'md' || rawType === 'rtf' || rawType === 'epub' ||
    rawType === 'document' || rawType === 'documents'
  ) return 'doc';

  return 'other';
}

/**
 * Returns a human-friendly display label for badges (e.g. "PDF", "Image", "Video", "Document").
 */
export function getMaterialTypeDisplay(input: MaterialLike | string | null | undefined): string {
  const cat = getMaterialCategory(input);
  switch (cat) {
    case 'pdf':
      return 'PDF';
    case 'image':
      return 'Image';
    case 'video':
      return 'Video';
    case 'doc':
      return 'Document';
    default:
      return 'File';
  }
}

/**
 * Format bytes into human-readable string (e.g. "2.4 MB", "512 KB").
 */
export function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Backwards compatibility helper for existing inferType callers.
 */
export function inferType(mimeType: string): 'pdf' | 'image' | 'video' | 'doc' {
  const cat = getMaterialCategory(mimeType);
  return cat === 'other' ? 'doc' : cat;
}
