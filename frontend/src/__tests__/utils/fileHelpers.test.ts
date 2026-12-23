import {
  getMaterialCategory,
  getMaterialTypeDisplay,
  formatFileSize,
  inferType,
} from '@/utils/fileHelpers';

describe('fileHelpers Utility', () => {
  describe('getMaterialCategory', () => {
    it('correctly classifies standard and MIME PDF types', () => {
      expect(getMaterialCategory('application/pdf')).toBe('pdf');
      expect(getMaterialCategory('application/x-pdf')).toBe('pdf');
      expect(getMaterialCategory('APPLICATION/PDF')).toBe('pdf');
      expect(getMaterialCategory({ fileType: 'application/pdf' })).toBe('pdf');
      expect(getMaterialCategory({ fileType: 'pdf' })).toBe('pdf');
      expect(getMaterialCategory({ fileName: 'lecture_notes.pdf' })).toBe('pdf');
      expect(getMaterialCategory({ fileUrl: 'https://example.com/files/doc.pdf?token=123' })).toBe('pdf');
      expect(getMaterialCategory({ materialType: 'PDF' })).toBe('pdf');
    });

    it('correctly classifies image formats and MIME types', () => {
      expect(getMaterialCategory('image/png')).toBe('image');
      expect(getMaterialCategory('image/jpeg')).toBe('image');
      expect(getMaterialCategory('image/webp')).toBe('image');
      expect(getMaterialCategory('image/svg+xml')).toBe('image');
      expect(getMaterialCategory({ fileType: 'image/png' })).toBe('image');
      expect(getMaterialCategory({ fileName: 'diagram.png' })).toBe('image');
      expect(getMaterialCategory({ fileName: 'photo.jpg' })).toBe('image');
      expect(getMaterialCategory({ fileName: 'scan.webp' })).toBe('image');
      expect(getMaterialCategory({ materialType: 'IMAGE' })).toBe('image');
    });

    it('correctly classifies video formats and MIME types', () => {
      expect(getMaterialCategory('video/mp4')).toBe('video');
      expect(getMaterialCategory('video/webm')).toBe('video');
      expect(getMaterialCategory('video/quicktime')).toBe('video');
      expect(getMaterialCategory({ fileType: 'video/mp4' })).toBe('video');
      expect(getMaterialCategory({ fileName: 'lecture.mp4' })).toBe('video');
      expect(getMaterialCategory({ fileUrl: 'https://example.com/stream.mov' })).toBe('video');
      expect(getMaterialCategory({ materialType: 'VIDEO' })).toBe('video');
    });

    it('correctly classifies documents, spreadsheets, text, and slides', () => {
      expect(getMaterialCategory('application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('doc');
      expect(getMaterialCategory('application/msword')).toBe('doc');
      expect(getMaterialCategory('application/vnd.ms-powerpoint')).toBe('doc');
      expect(getMaterialCategory('application/vnd.openxmlformats-officedocument.presentationml.presentation')).toBe('doc');
      expect(getMaterialCategory('application/vnd.ms-excel')).toBe('doc');
      expect(getMaterialCategory('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe('doc');
      expect(getMaterialCategory('text/plain')).toBe('doc');
      expect(getMaterialCategory('text/markdown')).toBe('doc');
      expect(getMaterialCategory('text/csv')).toBe('doc');
      expect(getMaterialCategory({ fileName: 'assignment.docx' })).toBe('doc');
      expect(getMaterialCategory({ fileName: 'summary.txt' })).toBe('doc');
      expect(getMaterialCategory({ fileName: 'slides.pptx' })).toBe('doc');
      expect(getMaterialCategory({ materialType: 'DOCX' })).toBe('doc');
    });

    it('handles null, undefined, empty strings, and unknown types gracefully', () => {
      expect(getMaterialCategory(null)).toBe('other');
      expect(getMaterialCategory(undefined)).toBe('other');
      expect(getMaterialCategory('')).toBe('other');
      expect(getMaterialCategory({})).toBe('other');
      expect(getMaterialCategory('application/unknown-binary')).toBe('other');
    });
  });

  describe('getMaterialTypeDisplay', () => {
    it('returns human-friendly uppercase labels for UI badges', () => {
      expect(getMaterialTypeDisplay({ fileType: 'application/pdf' })).toBe('PDF');
      expect(getMaterialTypeDisplay({ fileType: 'image/jpeg' })).toBe('Image');
      expect(getMaterialTypeDisplay({ fileType: 'video/mp4' })).toBe('Video');
      expect(getMaterialTypeDisplay({ fileType: 'application/msword' })).toBe('Document');
      expect(getMaterialTypeDisplay({ fileType: 'text/plain' })).toBe('Document');
      expect(getMaterialTypeDisplay({ fileType: 'unknown' })).toBe('File');
    });
  });

  describe('formatFileSize', () => {
    it('formats bytes, kilobytes, and megabytes accurately', () => {
      expect(formatFileSize(null)).toBe('');
      expect(formatFileSize(undefined)).toBe('');
      expect(formatFileSize(0)).toBe('');
      expect(formatFileSize(512)).toBe('512 B');
      expect(formatFileSize(1024)).toBe('1.0 KB');
      expect(formatFileSize(153600)).toBe('150.0 KB');
      expect(formatFileSize(2097152)).toBe('2.0 MB');
      expect(formatFileSize(5242880)).toBe('5.0 MB');
    });
  });

  describe('inferType', () => {
    it('maintains backwards compatibility for legacy callers', () => {
      expect(inferType('application/pdf')).toBe('pdf');
      expect(inferType('image/png')).toBe('image');
      expect(inferType('video/mp4')).toBe('video');
      expect(inferType('text/plain')).toBe('doc');
      expect(inferType('application/octet-stream')).toBe('doc');
    });
  });
});
