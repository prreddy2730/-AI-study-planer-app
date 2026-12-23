import apiClient from './apiClient';
import type {ApiResponse} from '@/types/api.types';

export interface SubscriptionStatusResponse {
  isPremium: boolean;
  plan?: string;
  expiresAt?: string;
  features?: string[];
}

export async function getSubscriptionStatus(): Promise<SubscriptionStatusResponse> {
  const res = await apiClient.get<ApiResponse<SubscriptionStatusResponse>>(
    '/api/subscriptions/status',
  );
  return res.data.data;
}
