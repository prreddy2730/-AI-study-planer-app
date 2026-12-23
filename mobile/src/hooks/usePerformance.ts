import {useQuery} from '@tanstack/react-query';
import {QK} from '@/constants/queryKeys';
import {
  getPerformanceReport,
  getHistoricalSnapshots,
  getPrioritySubjects,
  getAcademicReadiness,
  getAiPerformanceAnalysis,
} from '@/api/performance.api';
import {CONFIG} from '@/constants/config';

/** Fetch student performance report */
export function usePerformanceReport() {
  return useQuery({
    queryKey: QK.PERFORMANCE_REPORT,
    queryFn: getPerformanceReport,
  });
}

/** Fetch historical snapshots */
export function usePerformanceHistory() {
  return useQuery({
    queryKey: QK.PERFORMANCE_HISTORY,
    queryFn: getHistoricalSnapshots,
  });
}

/** Fetch priority/weakest subjects */
export function usePrioritySubjects() {
  return useQuery({
    queryKey: QK.PERFORMANCE_PRIORITY,
    queryFn: getPrioritySubjects,
  });
}

/** Fetch composite 4-pillar academic readiness index */
export function useAcademicReadiness() {
  return useQuery({
    queryKey: QK.ACADEMIC_READINESS,
    queryFn: getAcademicReadiness,
  });
}

/** Fetch deep structured AI performance analysis */
export function useAiPerformanceAnalysis() {
  return useQuery({
    queryKey: QK.AI_ANALYSIS,
    queryFn: getAiPerformanceAnalysis,
    staleTime: CONFIG.STALE_TIME?.PERFORMANCE ?? 60000,
  });
}
