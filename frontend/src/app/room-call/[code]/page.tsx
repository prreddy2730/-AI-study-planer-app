'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { apiClient } from '@/lib/apiClient';
import { useRoomMedia } from '@/hooks/useRoomMedia';
import { RemoteSound, RemoteVideo } from '@/components/study-together/RemoteMedia';
import { Mic, MicOff, Video, VideoOff, RefreshCw, Users, AlertCircle } from 'lucide-react';

interface RoomParticipant {
  id: string;
  studentId: string;
  studentName: string;
  isOwner?: boolean;
}

interface RoomDetails {
  id: string;
  roomCode: string;
  subjectName: string;
  topic?: string;
  status: string;
  secondsRemaining: number;
  participants: RoomParticipant[];
}

export default function EmbeddedMobileRoomCallPage() {
  const params = useParams();
  const roomCode = String(params?.code || '').trim().toUpperCase();

  const [room, setRoom] = useState<RoomDetails | null>(null);
  const [meId, setMeId] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [micEnabled, setMicEnabled] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [busyMedia, setBusyMedia] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const shareRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const queryToken =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('token')
        : null;
    const hashToken =
      typeof window !== 'undefined' && window.location.hash.startsWith('#token=')
        ? decodeURIComponent(window.location.hash.slice('#token='.length))
        : '';
    const bearer = hashToken || queryToken || '';
    const interceptorId = bearer
      ? apiClient.interceptors.request.use((config) => {
          config.headers = config.headers || {};
          if (!config.headers.Authorization) {
            config.headers.Authorization = `Bearer ${bearer}`;
          }
          return config;
        })
      : null;

    let active = true;
    const loadRoom = async () => {
      try {
        const [meRes, roomRes] = await Promise.all([
          apiClient.get('/api/students/me'),
          apiClient.get(`/api/study-rooms/${encodeURIComponent(roomCode)}`),
        ]);
        if (!active) return;
        const me = meRes.data?.data ?? meRes.data;
        const rm = roomRes.data?.data ?? roomRes.data;
        setMeId(me?.id || '');
        setRoom(rm);
        setError('');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load study room call.');
      }
    };

    if (roomCode) {
      void loadRoom();
    }
    const pollId = setInterval(loadRoom, 6000);
    return () => {
      active = false;
      clearInterval(pollId);
      if (interceptorId !== null) {
        apiClient.interceptors.request.eject(interceptorId);
      }
    };
  }, [roomCode]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  const setLocalVideoNode = useCallback(
    (node: HTMLVideoElement | null) => {
      localVideoRef.current = node;
      if (node && streamRef.current && cameraEnabled) {
        node.srcObject = streamRef.current;
        void node.play().catch(() => {});
      }
    },
    [cameraEnabled]
  );

  const { peers: devices, problem, syncMedia } = useRoomMedia(
    room && room.status === 'ACTIVE' ? roomCode : '',
    streamRef,
    shareRef,
    micEnabled,
    cameraEnabled,
    false
  );

  const toggleMic = async () => {
    setMediaError(null);
    if (micEnabled) {
      streamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
      setMicEnabled(false);
      syncMedia();
      return;
    }
    setBusyMedia(true);
    try {
      const existing = streamRef.current?.getAudioTracks().find((t) => t.readyState === 'live');
      if (existing) {
        existing.enabled = true;
      } else {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const track = audioStream.getAudioTracks()[0];
        if (streamRef.current) streamRef.current.addTrack(track);
        else streamRef.current = audioStream;
      }
      setMicEnabled(true);
      syncMedia();
    } catch {
      setMediaError('Microphone access denied or unavailable on this device.');
    } finally {
      setBusyMedia(false);
    }
  };

  const toggleCamera = async (nextFacing: 'user' | 'environment' = facingMode) => {
    setMediaError(null);
    if (cameraEnabled && nextFacing === facingMode) {
      streamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = false;
        t.stop();
        streamRef.current?.removeTrack(t);
      });
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      setCameraEnabled(false);
      syncMedia();
      return;
    }
    setBusyMedia(true);
    try {
      streamRef.current?.getVideoTracks().forEach((t) => {
        t.stop();
        streamRef.current?.removeTrack(t);
      });
      const videoStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextFacing, width: { ideal: 960 }, height: { ideal: 720 } },
      });
      const track = videoStream.getVideoTracks()[0];
      if (streamRef.current) streamRef.current.addTrack(track);
      else streamRef.current = videoStream;
      setFacingMode(nextFacing);
      setCameraEnabled(true);
      syncMedia();
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = streamRef.current;
        void localVideoRef.current.play().catch(() => {});
      }
    } catch {
      setMediaError('Camera access denied or unavailable on this device.');
    } finally {
      setBusyMedia(false);
    }
  };

  const peers = (room?.participants || []).flatMap((p) => {
    const browsers = devices.filter((d) => d.studentId === p.studentId);
    if (!browsers.length && p.studentId === meId) return [];
    return (browsers.length ? browsers : [undefined]).map((remote) => ({
      ...p,
      id: remote?.device ?? p.id,
      remote,
      studentName: p.studentId === meId ? 'Your other device' : p.studentName,
      status:
        remote?.state === 'connected'
          ? remote.screen
            ? 'Presenting'
            : 'Connected'
          : remote
          ? 'Connecting…'
          : 'Waiting for media',
    }));
  });

  return (
    <div className="flex flex-col h-dvh bg-[#07131a] text-white p-3 gap-3">
      <div className="flex items-center justify-between rounded-2xl bg-[#0e222e] border border-cyan-500/25 px-3.5 py-2.5">
        <div className="min-w-0">
          <div className="text-sm font-bold truncate">{room?.subjectName || `Room ${roomCode}`}</div>
          <div className="text-[11px] text-cyan-300/80 truncate">{room?.topic || 'Live Audio & Video Call'}</div>
        </div>
        <div className="flex items-center gap-1.5 rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-semibold text-cyan-300">
          <Users size={13} />
          <span>{room?.participants?.length ?? 1}</span>
        </div>
      </div>

      {peers.map(
        (peer) =>
          peer.remote && <RemoteSound key={peer.id} peer={peer.remote} name={peer.studentName} />
      )}

      {(error || problem || mediaError) && (
        <div className="flex items-center gap-2 rounded-xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-xs text-amber-200">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error || mediaError || problem}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 min-h-0 overflow-y-auto">
        <div className="relative min-h-[210px] rounded-2xl bg-[#0c1d28] border border-cyan-500/25 overflow-hidden flex items-center justify-center">
          {cameraEnabled ? (
            <video
              ref={setLocalVideoNode}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
              style={{ transform: facingMode === 'user' ? 'scaleX(-1)' : 'none' }}
            />
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div className="h-14 w-14 rounded-full bg-cyan-600 flex items-center justify-center text-xl font-bold">
                You
              </div>
              <span className="text-xs text-slate-300">Camera Off</span>
            </div>
          )}
          <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold">
            You {micEnabled ? '• Mic On' : '• Muted'}
          </span>
        </div>

        {peers.map((peer) => (
          <div
            key={peer.id}
            className="relative min-h-[210px] rounded-2xl bg-[#0c1d28] border border-cyan-500/25 overflow-hidden flex items-center justify-center"
          >
            <div className="flex flex-col items-center gap-2">
              <div className="h-14 w-14 rounded-full bg-slate-700 flex items-center justify-center text-xl font-bold">
                {peer.studentName.charAt(0).toUpperCase()}
              </div>
              <span className="text-xs text-slate-300">{peer.status}</span>
            </div>
            <RemoteVideo peer={peer.remote} />
            <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold">
              {peer.studentName}
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-3 rounded-2xl bg-[#0e222e] border border-cyan-500/25 p-3">
        <button
          type="button"
          disabled={busyMedia}
          onClick={toggleMic}
          className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold cursor-pointer ${
            micEnabled ? 'bg-cyan-600 text-white' : 'bg-red-500/20 border border-red-400/50 text-red-200'
          }`}
        >
          {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
          <span>{micEnabled ? 'Mute' : 'Unmute'}</span>
        </button>

        <button
          type="button"
          disabled={busyMedia}
          onClick={() => toggleCamera()}
          className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold cursor-pointer ${
            cameraEnabled ? 'bg-cyan-600 text-white' : 'bg-slate-700/80 border border-slate-500/40 text-slate-100'
          }`}
        >
          {cameraEnabled ? <Video size={16} /> : <VideoOff size={16} />}
          <span>{cameraEnabled ? 'Stop Video' : 'Start Video'}</span>
        </button>

        {cameraEnabled && (
          <button
            type="button"
            disabled={busyMedia}
            onClick={() => toggleCamera(facingMode === 'user' ? 'environment' : 'user')}
            className="flex items-center gap-1.5 rounded-full bg-slate-800 border border-cyan-400/35 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Flip</span>
          </button>
        )}
      </div>
    </div>
  );
}
