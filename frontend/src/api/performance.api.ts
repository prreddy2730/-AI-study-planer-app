import { apiClient } from '@/lib/apiClient';
import { Mark, PerformanceReport, SubjectPerformance, SubjectPriority, AcademicReadiness, AiPerformanceAnalysis } from '@/types/api.types';

interface BackendMarksRecord {
  id: string;
  subjectId?: string;
  subject?: { id?: string; subjectName?: string; name?: string };
  examType?: string;
  marksObtained?: number;
  totalMarks?: number;
  percentage?: number;
  examDate?: string;
}

export interface MarksLogItem {
  id: string;
  subjectId: string;
  subjectName: string;
  examType: string;
  marksObtained: number;
  totalMarks: number;
  percentage: number;
  examDate: string;
}

export const performanceApi = {
  getMarks: async (): Promise<MarksLogItem[]> => {
    const marksRes = await apiClient.get('/api/marks', { params: { page: 0, pageSize: 200 } });
    const pageData = marksRes.data?.data ?? marksRes.data;
    const rawMarks: BackendMarksRecord[] = Array.isArray(pageData?.content)
      ? pageData.content
      : Array.isArray(pageData)
        ? pageData
        : [];
    return rawMarks.map((m) => {
      const total = Number(m.totalMarks ?? 100) || 100;
      const obtained = Number(m.marksObtained ?? 0);
      const pct = m.percentage != null ? Number(m.percentage) : Math.round((obtained / total) * 1000) / 10;
      return {
        id: m.id,
        subjectId: m.subjectId || m.subject?.id || '',
        subjectName: m.subject?.subjectName || m.subject?.name || 'Subject',
        examType: m.examType || 'MIDTERM',
        marksObtained: obtained,
        totalMarks: total,
        percentage: pct,
        examDate: m.examDate || '',
      };
    });
  },

  addMark: async (data: Partial<Mark>): Promise<Mark> => {
    const raw = data as Record<string, unknown>;
    const payload = {
      subjectId: data.subjectId,
      examType: (raw.examType as string) || 'MIDTERM',
      marksObtained: raw.marksObtained ?? data.score ?? 0,
      totalMarks: raw.totalMarks ?? data.maxScore ?? 100,
      examDate: (raw.examDate as string) ?? data.date,
    };
    const response = await apiClient.post('/api/marks', payload);
    return response.data.data ?? response.data;
  },

  getReport: async (): Promise<PerformanceReport> => {
    const response = await apiClient.get('/api/performance/report');
    const raw = response.data.data ?? response.data;

    if (Array.isArray(raw?.subjectBreakdown) && raw?.overallAverage !== undefined) {
      return raw as PerformanceReport;
    }

    let rawMarks: BackendMarksRecord[] = [];
    try {
      const marksRes = await apiClient.get('/api/marks', { params: { page: 0, pageSize: 200 } });
      const pageData = marksRes.data?.data ?? marksRes.data;
      rawMarks = Array.isArray(pageData?.content) ? pageData.content : Array.isArray(pageData) ? pageData : [];
    } catch {
      rawMarks = [];
    }

    const marksBySubjectName = new Map<string, Mark[]>();
    const subjectIdByName = new Map<string, string>();
    const allSortedMarks: Array<{ date: string; score: number }> = [];

    for (const m of rawMarks) {
      const subName = m.subject?.subjectName || m.subject?.name || '';
      const subId = m.subjectId || m.subject?.id || subName;
      const total = Number(m.totalMarks ?? 100) || 100;
      const pct = m.percentage != null
        ? Number(m.percentage)
        : (Number(m.marksObtained ?? 0) / total) * 100;
      const dateStr = m.examDate || '';
      if (subName) {
        if (subId) subjectIdByName.set(subName, subId);
        const list = marksBySubjectName.get(subName) ?? [];
        list.push({
          id: m.id,
          subjectId: subId,
          score: Math.round(pct * 10) / 10,
          maxScore: 100,
          testName: m.examType || 'Assessment',
          date: dateStr,
        });
        marksBySubjectName.set(subName, list);
      }
      if (dateStr) {
        allSortedMarks.push({ date: dateStr, score: pct });
      }
    }

    const subjectWise: Record<string, number> = raw?.subjectWiseMarks || {};
    const breakdown: SubjectPerformance[] = Object.entries(subjectWise).map(([subjectName, avg], idx) => {
      const history = (marksBySubjectName.get(subjectName) ?? [])
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date));
      return {
        subjectId: subjectIdByName.get(subjectName) || `sub-${idx}-${subjectName}`,
        subjectName,
        averageScore: Number(avg ?? 0),
        marksHistory: history,
        priority: idx + 1,
      };
    });

    allSortedMarks.sort((a, b) => a.date.localeCompare(b.date));
    let trend: 'improving' | 'declining' | 'stable' = raw?.trend || 'stable';
    if (!raw?.trend && allSortedMarks.length >= 2) {
      const mid = Math.floor(allSortedMarks.length / 2);
      const earlyAvg = allSortedMarks.slice(0, mid).reduce((acc, m) => acc + m.score, 0) / mid;
      const lateAvg = allSortedMarks.slice(mid).reduce((acc, m) => acc + m.score, 0) / (allSortedMarks.length - mid);
      if (lateAvg - earlyAvg >= 3) trend = 'improving';
      else if (earlyAvg - lateAvg >= 3) trend = 'declining';
      else trend = 'stable';
    }

    return {
      overallAverage: Number(raw?.overallAverage ?? raw?.overallPercentage ?? 0),
      subjectBreakdown: breakdown,
      trend,
      recommendations: Array.isArray(raw?.recommendations) ? raw.recommendations : [],
    };
  },

  getPriority: async (): Promise<SubjectPriority[]> => {
    const response = await apiClient.get('/api/performance/priority');
    return response.data.data ?? response.data;
  },

  getReadiness: async (): Promise<AcademicReadiness> => {
    const response = await apiClient.get('/api/performance/readiness');
    return response.data.data ?? response.data;
  },

  getAiAnalysis: async (): Promise<AiPerformanceAnalysis> => {
    const response = await apiClient.get('/api/performance/ai-analysis');
    return response.data.data ?? response.data;
  },

  updateMark: async (
    marksId: string,
    payload: { subjectId?: string; examType?: string; marksObtained?: number; totalMarks?: number; examDate?: string }
  ): Promise<Mark> => {
    const response = await apiClient.put(`/api/marks/${marksId}`, payload);
    return response.data.data ?? response.data;
  },

  deleteMark: async (marksId: string): Promise<void> => {
    await apiClient.delete(`/api/marks/${marksId}`);
  },
};

