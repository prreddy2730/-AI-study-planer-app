import apiClient from './apiClient';
import type {ApiResponse} from '@/types/api.types';

export interface StudyRoomParticipant {
  id: string;
  studentId: string;
  studentName: string;
  avatarUrl?: string;
  isOwner: boolean;
  joinedAt: string;
}

export interface StudyRoomMessage {
  id: string;
  senderId?: string;
  senderName: string;
  message: string;
  isAi: boolean;
  createdAt: string;
}

export interface StudyRoom {
  id: string;
  roomCode: string;
  ownerId: string;
  ownerName: string;
  subjectId?: string;
  subjectName: string;
  topic?: string;
  durationMinutes: number;
  maxParticipants: number;
  currentParticipantsCount: number;
  status: 'ACTIVE' | 'COMPLETED' | 'EXPIRED';
  createdAt: string;
  expiresAt: string;
  secondsRemaining: number;
  participants: StudyRoomParticipant[];
  recentMessages?: StudyRoomMessage[];
}

export interface CreateStudyRoomRequest {
  subjectId?: string;
  subjectName?: string;
  topic?: string;
  durationMinutes?: number;
  maxParticipants?: number;
}

export async function getActiveStudyRooms(): Promise<StudyRoom[]> {
  const res = await apiClient.get<ApiResponse<StudyRoom[]>>('/api/study-rooms/active');
  return res.data.data ?? [];
}

export async function createStudyRoom(
  payload: CreateStudyRoomRequest,
): Promise<StudyRoom> {
  const res = await apiClient.post<ApiResponse<StudyRoom>>('/api/study-rooms', payload);
  return res.data.data;
}

export async function getStudyRoom(code: string): Promise<StudyRoom> {
  const res = await apiClient.get<ApiResponse<StudyRoom>>(
    `/api/study-rooms/${encodeURIComponent(code)}`,
  );
  return res.data.data;
}

export async function joinStudyRoom(code: string): Promise<StudyRoom> {
  const res = await apiClient.post<ApiResponse<StudyRoom>>(
    `/api/study-rooms/${encodeURIComponent(code)}/join`,
  );
  return res.data.data;
}

export async function leaveStudyRoom(code: string): Promise<void> {
  await apiClient.post(`/api/study-rooms/${encodeURIComponent(code)}/leave`);
}

export async function endStudyRoom(code: string): Promise<void> {
  await apiClient.post(`/api/study-rooms/${encodeURIComponent(code)}/end`);
}

export async function getStudyRoomMessages(code: string): Promise<StudyRoomMessage[]> {
  const res = await apiClient.get<ApiResponse<StudyRoomMessage[]>>(
    `/api/study-rooms/${encodeURIComponent(code)}/messages`,
  );
  return res.data.data ?? [];
}

export async function sendStudyRoomMessage(
  code: string,
  message: string,
  isAi = false,
): Promise<StudyRoomMessage> {
  const res = await apiClient.post<ApiResponse<StudyRoomMessage>>(
    `/api/study-rooms/${encodeURIComponent(code)}/messages`,
    {message, isAi},
  );
  return res.data.data;
}

export async function updateStudyRoom(
  code: string,
  payload: {topic?: string; durationMinutes?: number; maxParticipants?: number},
): Promise<StudyRoom> {
  const res = await apiClient.put<ApiResponse<StudyRoom>>(
    `/api/study-rooms/${encodeURIComponent(code)}`,
    payload,
  );
  return res.data.data;
}

export async function deleteStudyRoom(code: string): Promise<void> {
  await apiClient.delete(`/api/study-rooms/${encodeURIComponent(code)}`);
}

export async function deleteStudyRoomMessage(
  code: string,
  messageId: string,
): Promise<void> {
  await apiClient.delete(
    `/api/study-rooms/${encodeURIComponent(code)}/messages/${encodeURIComponent(messageId)}`,
  );
}
