/**
 * Canonical file type normalization & categorization for Mobile Study Materials,
 * matching Web `frontend/src/utils/fileHelpers.ts` and backend `Constants.ALLOWED_FILE_TYPES`.
 */
export type MobileMaterialCategory = 'pdf' | 'image' | 'video' | 'doc' | 'other';

export interface MaterialLike {
  fileType?: string | null;
  fileName?: string | null;
  title?: string | null;
  fileUrl?: string | null;
  materialType?: string | null;
}

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

export function getMaxMaterialUploadBytes(): number {
  return MAX_UPLOAD_BYTES;
}

export function getMaterialCategory(
  input: MaterialLike | string | null | undefined,
): MobileMaterialCategory {
  if (!input) return 'other';

  let rawType = '';
  let nameOrUrl = '';
  let materialType = '';

  if (typeof input === 'string') {
    rawType = input.toLowerCase().trim();
    nameOrUrl = rawType;
  } else {
    rawType = (input.fileType || '').toLowerCase().trim();
    nameOrUrl = (input.fileName || input.title || input.fileUrl || '')
      .toLowerCase()
      .trim();
    materialType = (input.materialType || '').toLowerCase().trim();
  }

  if (materialType === 'pdf') return 'pdf';
  if (materialType === 'image') return 'image';
  if (materialType === 'video') return 'video';
  if (
    materialType === 'doc' ||
    materialType === 'docx' ||
    materialType === 'document' ||
    materialType === 'notes' ||
    materialType === 'assignment' ||
    materialType === 'syllabus' ||
    materialType === 'past_paper'
  ) {
    return 'doc';
  }

  if (
    rawType.includes('pdf') ||
    rawType === 'application/pdf' ||
    rawType === 'application/x-pdf' ||
    rawType === 'text/pdf'
  ) {
    return 'pdf';
  }

  if (
    rawType.startsWith('image/') ||
    rawType === 'image/jpeg' ||
    rawType === 'image/jpg' ||
    rawType === 'image/png' ||
    rawType === 'image/webp' ||
    rawType === 'image/gif' ||
    rawType === 'image/heic'
  ) {
    return 'image';
  }

  if (rawType.startsWith('video/')) {
    return 'video';
  }

  if (
    rawType.includes('word') ||
    rawType.includes('document') ||
    rawType.includes('presentation') ||
    rawType.includes('powerpoint') ||
    rawType.includes('excel') ||
    rawType.includes('spreadsheet') ||
    rawType.includes('opendocument') ||
    rawType.includes('officedocument') ||
    rawType.startsWith('text/') ||
    rawType === 'application/rtf' ||
    rawType === 'application/csv' ||
    rawType === 'application/epub+zip' ||
    rawType === 'application/zip' ||
    rawType === 'application/x-zip-compressed'
  ) {
    return 'doc';
  }

  if (/\.pdf(\?.*)?$/i.test(nameOrUrl)) return 'pdf';
  if (/\.(jpg|jpeg|png|webp|gif|svg|bmp|heic)(\?.*)?$/i.test(nameOrUrl)) {
    return 'image';
  }
  if (/\.(mp4|webm|mov|mkv|avi|m4v)(\?.*)?$/i.test(nameOrUrl)) {
    return 'video';
  }
  if (
    /\.(doc|docx|ppt|pptx|ppsx|xls|xlsx|txt|md|rtf|epub|csv|odt|ods|odp|zip)(\?.*)?$/i.test(
      nameOrUrl,
    )
  ) {
    return 'doc';
  }

  if (rawType === 'pdf') return 'pdf';
  if (rawType === 'image' || rawType === 'images') return 'image';
  if (rawType === 'video' || rawType === 'videos') return 'video';
  if (
    [
      'doc',
      'docs',
      'docx',
      'ppt',
      'pptx',
      'ppsx',
      'xls',
      'xlsx',
      'csv',
      'odt',
      'odp',
      'ods',
      'md',
      'rtf',
      'epub',
      'zip',
      'document',
      'documents',
    ].includes(rawType)
  ) {
    return 'doc';
  }

  return 'other';
}

export function inferMimeFromUrlOrName(urlOrName: string): {
  fileType: string;
  fileName?: string;
} {
  const cleanUrl = urlOrName.split('?')[0].split('#')[0];
  const lower = cleanUrl.toLowerCase();
  const rawSegment = cleanUrl.split('/').filter(Boolean).pop() || '';
  const derivedName =
    rawSegment && rawSegment.includes('.') ? rawSegment : undefined;

  if (lower.endsWith('.pdf')) {
    return {fileType: 'application/pdf', fileName: derivedName};
  }
  if (lower.endsWith('.docx')) {
    return {
      fileType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      fileName: derivedName,
    };
  }
  if (lower.endsWith('.doc')) {
    return {fileType: 'application/msword', fileName: derivedName};
  }
  if (lower.endsWith('.pptx')) {
    return {
      fileType:
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      fileName: derivedName,
    };
  }
  if (lower.endsWith('.ppt')) {
    return {fileType: 'application/vnd.ms-powerpoint', fileName: derivedName};
  }
  if (lower.endsWith('.xlsx')) {
    return {
      fileType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      fileName: derivedName,
    };
  }
  if (lower.endsWith('.xls')) {
    return {fileType: 'application/vnd.ms-excel', fileName: derivedName};
  }
  if (lower.endsWith('.csv')) {
    return {fileType: 'text/csv', fileName: derivedName};
  }
  if (lower.endsWith('.md')) {
    return {fileType: 'text/markdown', fileName: derivedName};
  }
  if (lower.endsWith('.rtf')) {
    return {fileType: 'application/rtf', fileName: derivedName};
  }
  if (lower.endsWith('.epub')) {
    return {fileType: 'application/epub+zip', fileName: derivedName};
  }
  if (lower.endsWith('.zip')) {
    return {fileType: 'application/zip', fileName: derivedName};
  }
  if (lower.endsWith('.txt')) {
    return {fileType: 'text/plain', fileName: derivedName};
  }
  if (lower.endsWith('.png')) {
    return {fileType: 'image/png', fileName: derivedName};
  }
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
    return {fileType: 'image/jpeg', fileName: derivedName};
  }
  if (lower.endsWith('.webp')) {
    return {fileType: 'image/webp', fileName: derivedName};
  }
  if (lower.endsWith('.gif')) {
    return {fileType: 'image/gif', fileName: derivedName};
  }

  return {fileType: 'text/uri-list', fileName: derivedName};
}

export function formatFileSize(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
