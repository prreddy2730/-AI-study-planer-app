import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import {QK} from '@/constants/queryKeys';
import type {
  StudyRoom,
  StudyRoomMessage,
  CreateStudyRoomRequest,
} from '@/api/studyRoom.api';
import {
  getActiveStudyRooms,
  createStudyRoom,
  getStudyRoom,
  joinStudyRoom,
  leaveStudyRoom,
  endStudyRoom,
  getStudyRoomMessages,
  sendStudyRoomMessage,
} from '@/api/studyRoom.api';

export function useActiveStudyRooms() {
  return useQuery<StudyRoom[]>({
    queryKey: QK.STUDY_ROOMS,
    queryFn: getActiveStudyRooms,
    refetchInterval: 10000,
  });
}

export function shouldStopRoomPolling(error: unknown): boolean {
  const status = (error as {status?: number} | null)?.status;
  return status === 403 || status === 404 || status === 410;
}

export function useStudyRoom(code: string | null) {
  return useQuery<StudyRoom>({
    queryKey: QK.STUDY_ROOM(code ?? ''),
    queryFn: () => getStudyRoom(code!),
    enabled: Boolean(code),
    retry: (count, error) => !shouldStopRoomPolling(error) && count < 1,
    refetchInterval: query =>
      query.state.error && shouldStopRoomPolling(query.state.error) ? false : 5000,
  });
}

export function useStudyRoomMessages(code: string | null) {
  return useQuery<StudyRoomMessage[]>({
    queryKey: QK.STUDY_ROOM_MESSAGES(code ?? ''),
    queryFn: () => getStudyRoomMessages(code!),
    enabled: Boolean(code),
    retry: (count, error) => !shouldStopRoomPolling(error) && count < 1,
    refetchInterval: query =>
      query.state.error && shouldStopRoomPolling(query.state.error) ? false : 3000,
  });
}

export function useCreateStudyRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateStudyRoomRequest) => createStudyRoom(payload),
    onSuccess: () => {
      qc.invalidateQueries({queryKey: QK.STUDY_ROOMS});
    },
  });
}

export function useJoinStudyRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => joinStudyRoom(code),
    onSuccess: room => {
      qc.invalidateQueries({queryKey: QK.STUDY_ROOMS});
      qc.invalidateQueries({queryKey: QK.STUDY_ROOM(room.roomCode)});
    },
  });
}

export function useLeaveStudyRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => leaveStudyRoom(code),
    onSuccess: (_, code) => {
      qc.invalidateQueries({queryKey: QK.STUDY_ROOMS});
      qc.invalidateQueries({queryKey: QK.STUDY_ROOM(code)});
    },
  });
}

export function useEndStudyRoom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => endStudyRoom(code),
    onSuccess: (_, code) => {
      qc.invalidateQueries({queryKey: QK.STUDY_ROOMS});
      qc.invalidateQueries({queryKey: QK.STUDY_ROOM(code)});
    },
  });
}

export function useSendStudyRoomMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      code,
      message,
      isAi = false,
    }: {
      code: string;
      message: string;
      isAi?: boolean;
    }) => sendStudyRoomMessage(code, message, isAi),
    onSuccess: (_, {code}) => {
      qc.invalidateQueries({queryKey: QK.STUDY_ROOM_MESSAGES(code)});
    },
  });
}
