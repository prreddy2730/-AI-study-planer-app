import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {QK} from '@/constants/queryKeys';
import {
  getAllMarks,
  getMarksBySubject,
  addMarks,
  updateMarks,
  deleteMarks,
} from '@/api/marks.api';
import type {MarksRequest, MarksResponse} from '@/types/performance.types';

export function useAllMarks() {
  return useQuery<MarksResponse[]>({
    queryKey: QK.MARKS_ALL,
    queryFn: () => getAllMarks(),
  });
}

export function useMarksBySubject(subjectId: string) {
  return useQuery<MarksResponse[]>({
    queryKey: QK.MARKS_BY_SUBJECT(subjectId),
    queryFn: () => getMarksBySubject(subjectId),
    enabled: Boolean(subjectId),
  });
}

export function useAddMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: MarksRequest) => addMarks(payload),
    onSuccess: (_, variables) => {
      qc.invalidateQueries({queryKey: QK.MARKS_ALL});
      qc.invalidateQueries({queryKey: QK.MARKS_BY_SUBJECT(variables.subjectId)});
      qc.invalidateQueries({queryKey: QK.MARKS_AVERAGES});
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_REPORT});
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_PRIORITY});
      qc.invalidateQueries({queryKey: QK.ACADEMIC_READINESS});
      qc.invalidateQueries({queryKey: QK.AI_ANALYSIS});
      qc.invalidateQueries({queryKey: QK.SUBJECTS});
    },
  });
}

export function useUpdateMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({id, data}: {id: string; data: MarksRequest}) => updateMarks(id, data),
    onSuccess: (_, {data}) => {
      qc.invalidateQueries({queryKey: QK.MARKS_ALL});
      qc.invalidateQueries({queryKey: QK.MARKS_BY_SUBJECT(data.subjectId)});
      qc.invalidateQueries({queryKey: QK.MARKS_AVERAGES});
      qc.invalidateQueries({queryKey: QK.SUBJECTS});
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_REPORT});
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_PRIORITY});
      qc.invalidateQueries({queryKey: QK.ACADEMIC_READINESS});
      qc.invalidateQueries({queryKey: QK.AI_ANALYSIS});
    },
  });
}

export function useDeleteMarks() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({id}: {id: string; subjectId?: string}) => deleteMarks(id),
    onSuccess: (_, {subjectId}) => {
      qc.invalidateQueries({queryKey: QK.MARKS_ALL});
      if (subjectId) {
        qc.invalidateQueries({queryKey: QK.MARKS_BY_SUBJECT(subjectId)});
      }
      qc.invalidateQueries({queryKey: QK.MARKS_AVERAGES});
      qc.invalidateQueries({queryKey: QK.SUBJECTS});
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_REPORT});
      qc.invalidateQueries({queryKey: QK.PERFORMANCE_PRIORITY});
      qc.invalidateQueries({queryKey: QK.ACADEMIC_READINESS});
      qc.invalidateQueries({queryKey: QK.AI_ANALYSIS});
    },
  });
}
