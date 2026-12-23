import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { examsApi } from '@/api/exams.api';
import { QK } from '@/constants/queryKeys';
import { Exam } from '@/types/api.types';
import { useBackendHealth } from '@/hooks/useBackendHealth';

export const useExams = () => {
  const { isReady } = useBackendHealth();
  return useQuery({
    queryKey: QK.exams,
    queryFn: examsApi.getUpcoming,
    staleTime: 5 * 60 * 1000,
    enabled: isReady,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10000),
  });
};

export const useUpcomingExams = useExams;

export const useAllExams = () => {
  const { isReady } = useBackendHealth();
  return useQuery({
    queryKey: QK.examsAll,
    queryFn: examsApi.getAll,
    staleTime: 5 * 60 * 1000,
    enabled: isReady,
    retry: 2,
  });
};

export const useHistoryExams = () => {
  const { isReady } = useBackendHealth();
  return useQuery({
    queryKey: QK.examsHistory,
    queryFn: examsApi.getHistory,
    staleTime: 5 * 60 * 1000,
    enabled: isReady,
    retry: 2,
  });
};

export const useCreateExam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: examsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.exams });
      qc.invalidateQueries({ queryKey: QK.examsAll });
      qc.invalidateQueries({ queryKey: QK.subjects });
      qc.invalidateQueries({ queryKey: QK.timetable });
    },
  });
};

export const useUpdateExam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Exam> }) => examsApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.exams });
      qc.invalidateQueries({ queryKey: QK.examsAll });
      qc.invalidateQueries({ queryKey: QK.examsHistory });
      qc.invalidateQueries({ queryKey: QK.subjects });
      qc.invalidateQueries({ queryKey: QK.timetable });
    },
  });
};

export const useMarkExamComplete = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: examsApi.markComplete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QK.exams });
      qc.invalidateQueries({ queryKey: QK.examsAll });
      qc.invalidateQueries({ queryKey: QK.examsHistory });
      qc.invalidateQueries({ queryKey: QK.subjects });
      qc.invalidateQueries({ queryKey: QK.timetable });
    },
  });
};

export const useDeleteExam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: examsApi.remove,
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: QK.exams });
      const prev = qc.getQueryData<Exam[]>(QK.exams);
      qc.setQueryData(QK.exams, (old: Exam[] | undefined) =>
        old ? old.filter((e) => e.id !== id) : []
      );
      return { prev };
    },
    onError: (_, __, ctx) => {
      if (ctx?.prev) qc.setQueryData(QK.exams, ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: QK.exams });
      qc.invalidateQueries({ queryKey: QK.examsAll });
      qc.invalidateQueries({ queryKey: QK.examsHistory });
      qc.invalidateQueries({ queryKey: QK.subjects });
      qc.invalidateQueries({ queryKey: QK.timetable });
    },
  });
};
