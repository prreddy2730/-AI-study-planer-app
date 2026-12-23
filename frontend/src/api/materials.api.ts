import { apiClient } from '@/lib/apiClient';
import { MaterialQuiz, StudyMaterial } from '@/types/api.types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapMaterialFromBackend(raw: any): StudyMaterial {
  if (!raw) return raw;
  const subjectId = raw.subjectId || raw.subject?.id || undefined;
  const subjectName = raw.subjectName || raw.subject?.subjectName || raw.subject?.name || undefined;
  return {
    ...raw,
    subjectId,
    subjectName,
    subject: raw.subject ? {
      id: raw.subject.id,
      name: raw.subject.subjectName || raw.subject.name || '',
      studentId: raw.subject.studentId || '',
    } : undefined,
  };
}

export const materialsApi = {
  /**
   * Upload a file and persist its metadata. Split large files to fit the hosted proxy.
   *
   * Uses the native fetch API (not the axios apiClient) so the browser sets the
   * `multipart/form-data; boundary=...` Content-Type itself. The request goes through the Next.js
   * proxy, which attaches the httpOnly auth cookie and forwards the raw bytes to the backend.
   */
  upload: async (
    file: File,
    meta: { title: string; subjectId?: string; textPreview?: string; onProgress?: (percent: number) => void }
  ): Promise<StudyMaterial> => {
    const partSize = 3 * 1024 * 1024;
    if (file.size > 50 * 1024 * 1024) throw new Error('Choose a file up to 50 MB.');
    const uploadId = file.size > 4 * 1024 * 1024 ? crypto.randomUUID() : null;
    const count = uploadId ? Math.ceil(file.size / partSize) : 1;
    for (let index = 0; index < count; index++) {
      const form = new FormData();
      if (uploadId) {
        form.append('uploadId', uploadId);
        form.append('index', String(index));
        form.append('total', String(file.size));
        form.append('file', file.slice(index * partSize, (index + 1) * partSize, file.type), file.name);
      } else {
        form.append('file', file);
      }
      form.append('title', meta.title);
      if (meta.subjectId) form.append('subjectId', meta.subjectId);
      if (meta.textPreview) form.append('textPreview', meta.textPreview);
      const res = await fetch(uploadId ? '/api/materials/upload-part' : '/api/materials/upload', {
        method: 'POST', body: form, credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.message || err?.error || 'Upload failed (' + res.status + ')');
      }
      if (index < count - 1) {
        if (res.status !== 202) throw new Error('Upload interrupted. Please select the file again.');
        // Only report bytes that the server has accepted.
        meta.onProgress?.(Math.floor(((index + 1) * partSize / file.size) * 100));
        continue;
      }
      const data = await res.json();
      return mapMaterialFromBackend(data.data ?? data);
    }
    throw new Error('The upload did not complete.');
  },

  getUploadUrl: async (filename: string, fileType: string): Promise<{ uploadUrl: string; fileUrl: string }> => {
    const response = await apiClient.get(`/api/materials/upload-url`, {
      params: {
        fileName: filename,
        fileType: fileType,
      },
    });
    // Backend returns ApiResponse<Map<String, String>>
    // Extract the actual data from the wrapper
    return response.data.data || response.data;
  },

  save: async (
    meta: Partial<StudyMaterial>,
    fileUrl: string,
    fileType: string,
    fileSizeBytes: number
  ): Promise<StudyMaterial> => {
    const response = await apiClient.post(
      '/api/materials/',
      meta,
      {
        params: {
          fileUrl,
          fileType,
          fileSizeBytes,
        },
      }
    );
    // Backend returns ApiResponse<MaterialResponse>
    return mapMaterialFromBackend(response.data.data || response.data);
  },

  getAll: async (subjectId?: string): Promise<StudyMaterial[]> => {
    const response = await apiClient.get('/api/materials/', {
      params: subjectId ? { subjectId } : undefined,
    });
    // Backend returns ApiResponse<List<MaterialResponse>>
    const rawList = response.data.data || response.data;
    return Array.isArray(rawList) ? rawList.map(mapMaterialFromBackend) : [];
  },

  getBySubject: async (id: string): Promise<StudyMaterial[]> => {
    const response = await apiClient.get(`/api/materials/subject/${id}`);
    // Backend returns ApiResponse<List<MaterialResponse>>
    const rawList = response.data.data || response.data;
    return Array.isArray(rawList) ? rawList.map(mapMaterialFromBackend) : [];
  },

  getById: async (id: string): Promise<StudyMaterial | null> => {
    const all = await materialsApi.getAll();
    return all.find((m) => m.id === id) ?? null;
  },

  update: async (
    id: string,
    payload: { title?: string; subjectId?: string; materialType?: string }
  ): Promise<StudyMaterial> => {
    const response = await apiClient.put(`/api/materials/${id}`, payload);
    return mapMaterialFromBackend(response.data.data || response.data);
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/materials/${id}`);
  },

  reprocess: async (id: string): Promise<StudyMaterial> => {
    const response = await apiClient.post(`/api/materials/${id}/process`);
    return mapMaterialFromBackend(response.data.data || response.data);
  },

  getQuiz: async (materialId: string, autoGenerate: boolean = true): Promise<MaterialQuiz | null> => {
    const response = await apiClient.get(`/api/materials/${materialId}/quiz`, {
      params: { autoGenerate },
    });
    return response.data?.data ?? null;
  },

  generateQuiz: async (
    materialId: string,
    payload?: { questionCount?: number; difficulty?: 'EASY' | 'MEDIUM' | 'HARD'; focusTopic?: string; forceRegenerate?: boolean }
  ): Promise<MaterialQuiz> => {
    const response = await apiClient.post(`/api/materials/${materialId}/quiz`, payload ?? {}, {
      timeout: 90000,
    });
    return response.data?.data || response.data;
  },

  submitQuiz: async (
    materialId: string,
    quizId: string,
    selectedAnswers: Record<string, number>
  ): Promise<MaterialQuiz> => {
    const response = await apiClient.post(`/api/materials/${materialId}/quiz/${quizId}/submit`, {
      selectedAnswers,
    });
    return response.data?.data || response.data;
  },

  deleteQuiz: async (materialId: string, quizId: string): Promise<void> => {
    await apiClient.delete(`/api/materials/${materialId}/quiz/${quizId}`);
  },
};
