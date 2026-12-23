import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {QK} from '@/constants/queryKeys';
import {
  getMaterials,
  getMaterialsBySubject,
  saveMaterialMetadata,
  deleteMaterial,
  uploadMaterialFile,
  reprocessMaterial,
} from '@/api/materials.api';
import type {MaterialResponse, MaterialUploadRequest} from '@/types/material.types';

/** Fetch all study materials (polls automatically while any item is still analyzing) */
export function useMaterials() {
  return useQuery<MaterialResponse[]>({
    queryKey: QK.MATERIALS,
    queryFn: getMaterials,
    refetchInterval: (query: any) => {
      const list: MaterialResponse[] | undefined = query?.state?.data;
      if (
        Array.isArray(list) &&
        list.some(
          m =>
            m.processingStatus === 'PENDING' ||
            m.processingStatus === 'PROCESSING',
        )
      ) {
        return 4000;
      }
      return false;
    },
  });
}

/** Fetch materials by subject */
export function useMaterialsBySubject(subjectId: string) {
  return useQuery<MaterialResponse[]>({
    queryKey: QK.MATERIALS_BY_SUBJECT(subjectId),
    queryFn: () => getMaterialsBySubject(subjectId),
    enabled: Boolean(subjectId),
  });
}

/** Upload actual document/image file and extract topics via AI */
export function useUploadMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadMaterialFile,
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: QK.MATERIALS});
      queryClient.invalidateQueries({queryKey: QK.SUBJECTS});
    },
  });
}

/** Save new material metadata */
export function useSaveMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      request,
      fileUrl,
      fileType,
      fileSizeBytes,
    }: {
      request: MaterialUploadRequest;
      fileUrl: string;
      fileType: string;
      fileSizeBytes: number;
    }) => saveMaterialMetadata(request, fileUrl, fileType, fileSizeBytes),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: QK.MATERIALS});
    },
  });
}

/** Re-trigger AI analysis for a FAILED/PENDING material */
export function useReprocessMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (materialId: string) => reprocessMaterial(materialId),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: QK.MATERIALS});
    },
  });
}

/** Delete a study material */
export function useDeleteMaterial() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (materialId: string) => deleteMaterial(materialId),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: QK.MATERIALS});
    },
  });
}
