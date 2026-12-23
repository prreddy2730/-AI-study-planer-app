import apiClient from './apiClient';
import type {ApiResponse} from '@/types/api.types';

export interface NotificationItem {
  id: string;
  type:
    | 'EXAM_ALERT'
    | 'DAILY_REMINDER'
    | 'LOW_PERFORMANCE'
    | 'STREAK_ALERT'
    | 'STUDY_ROOM'
    | string;
  title: string;
  message: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW' | string;
  actionUrl?: string | null;
  createdAt?: string | null;
  isRead?: boolean | null;
}

/** GET /api/notifications */
export async function getNotifications(): Promise<NotificationItem[]> {
  const res = await apiClient.get<ApiResponse<NotificationItem[]>>(
    '/api/notifications',
  );
  return Array.isArray(res.data?.data) ? res.data.data : [];
}
