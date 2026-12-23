'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { studyRoomApi } from '@/api/studyRoom.api';
import { QK } from '@/constants/queryKeys';
import {
  useStudyRoom,
  useJoinStudyRoom,
  useStudyRoomMessages,
  useLeaveStudyRoom,
  useEndStudyRoom,
  useSendStudyRoomMessage,
} from '@/hooks/useStudyRoom';
import { useAuthStore } from '@/stores/authStore';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, Clock,
  Send, Sparkles, MessageSquare, Users, Crown, Copy, Check,
  AlertCircle, PanelRightClose, PanelRightOpen, ArrowDown,
  X, ScreenShare, StopCircle, Maximize2, Layout,
  Settings, Activity, RefreshCw, Volume2, ShieldCheck, Swords, Pencil, Trash2
} from 'lucide-react';
import { useRoomMedia } from '@/hooks/useRoomMedia';
import { RemoteSound, RemoteVideo } from '@/components/study-together/RemoteMedia';
import StudyRoomMessageBubble from '@/components/study-together/StudyRoomMessageBubble';
import RoomQuizBattlePanel from '@/components/study-together/RoomQuizBattlePanel';
import styles from './studyRoom.module.css';

const DEFAULT_RAIL_WIDTH = 380;
const MIN_RAIL_WIDTH = 280;
const MAX_RAIL_WIDTH = 650;

export default function StudyRoomPage() {
  const params = useParams();
  const router = useRouter();
  const qc = useQueryClient();
  const roomCode = String(params?.code || '').trim().toUpperCase();
  const currentUser = useAuthStore((s) => s.user);

  const { data: room, isLoading: loadingRoom, error: roomError } = useStudyRoom(roomCode);
  const { data: messages } = useStudyRoomMessages(room ? roomCode : '');
  const acceptInvite = useJoinStudyRoom();
  const needsJoin = (roomError as {code?: string} | null)?.code === 'FORBIDDEN';
  const leaveMutation = useLeaveStudyRoom();
  const endMutation = useEndStudyRoom();
  const sendMessageMutation = useSendStudyRoomMessage();

  // Layout & Resizing State
  const [railWidth, setRailWidth] = useState<number>(DEFAULT_RAIL_WIDTH);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'participants' | 'battle'>('chat');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Chat Composer State
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [showEditRoomModal, setShowEditRoomModal] = useState(false);
  const [editRoomTopic, setEditRoomTopic] = useState('');
  const [editRoomDuration, setEditRoomDuration] = useState(50);
  const [savingRoomEdit, setSavingRoomEdit] = useState(false);

  // Auto-scroll State
  const messageListRef = useRef<HTMLDivElement>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const isNearBottomRef = useRef(true);

  // Local media stream state
  const [micEnabled, setMicEnabled] = useState(false);
  const [micRevision, setMicRevision] = useState(0);
  const [isMicStarting, setIsMicStarting] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Hardware Devices & Diagnostics State
  const [audioDevices, setAudioDevices] = useState<MediaDeviceInfo[]>([]);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState<string>('');
  const [selectedVideoId, setSelectedVideoId] = useState<string>('');
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagTab, setDiagTab] = useState<'devices' | 'telemetry'>('devices');
  const [diagnosticCopied, setDiagnosticCopied] = useState(false);
  const [micVolumeLevel, setMicVolumeLevel] = useState<number>(0);

  // Screen Sharing / Presentation State
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [presentationMode, setPresentationMode] = useState<'focus' | 'sideBySide'>('focus');
  const [presentationError, setPresentationError] = useState<string | null>(null);

  // Media Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const reduceMotion = useReducedMotion();
  const [participated,setParticipated] = useState('');
  useEffect(()=>{
    if(room?.status==='ACTIVE' && room.secondsRemaining>0 && !needsJoin) setParticipated(roomCode);
  },[room?.status,room?.secondsRemaining,needsJoin,roomCode]);
  const completed = participated===roomCode && !needsJoin && (room?.status==='COMPLETED'||room?.status==='EXPIRED');
  const closed = Boolean(room && (needsJoin || room.status !== 'ACTIVE'));
  const { peers: devices, problem, syncMedia } = useRoomMedia(
    room && !closed ? roomCode : '', streamRef, screenStreamRef, micEnabled, cameraEnabled, isScreenSharing
  );

  useEffect(() => {
    if (!closed) return;
    streamRef.current?.getTracks().forEach(track => track.stop());
    screenStreamRef.current?.getTracks().forEach(track => track.stop());
    setMicEnabled(false);
    setCameraEnabled(false);
    setIsScreenSharing(false);
  }, [closed]);

  // Enumerate hardware devices
  const refreshDevices = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter((d) => d.kind === 'audioinput');
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setAudioDevices(audioInputs);
        setVideoDevices(videoInputs);
        if (audioInputs.length > 0) {
          setSelectedAudioId((prev) => prev || audioInputs[0].deviceId);
        }
        if (videoInputs.length > 0) {
          setSelectedVideoId((prev) => prev || videoInputs[0].deviceId);
        }
      } catch (e) {
        console.warn('Failed to enumerate devices:', e);
      }
    }
  }, []);

  useEffect(() => {
    refreshDevices();
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
      return () => {
        navigator.mediaDevices.removeEventListener('devicechange', refreshDevices);
      };
    }
  }, [refreshDevices]);

  // Callback ref for reliable video element binding
  const setLocalVideoRef = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (node && streamRef.current && cameraEnabled) {
      const activeVideoTracks = streamRef.current.getVideoTracks().filter((t) => t.enabled);
      if (activeVideoTracks.length > 0) {
        node.srcObject = streamRef.current;
        node.play().catch((err) => {
          console.warn('Local video play prevented:', err);
        });
      }
    }
  }, [cameraEnabled]);

  const setScreenVideoRef = useCallback((node: HTMLVideoElement | null) => {
    screenVideoRef.current = node;
    if (node && screenStreamRef.current && isScreenSharing) {
      node.srcObject = screenStreamRef.current;
      node.play().catch((err) => {
        console.warn('Screen share play prevented:', err);
      });
    }
  }, [isScreenSharing]);

  // Local timer state synced with room.secondsRemaining
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const targetEndMsRef = useRef<number | null>(null);

  // Load rail width and collapsed preference from localStorage
  useEffect(() => {
    try {
      const savedWidth = localStorage.getItem('study-together-rail-width');
      if (savedWidth) {
        const parsed = parseInt(savedWidth, 10);
        if (!isNaN(parsed) && parsed >= MIN_RAIL_WIDTH && parsed <= MAX_RAIL_WIDTH) {
          setRailWidth(parsed);
        }
      }
      const savedCollapsed = localStorage.getItem('study-together-rail-collapsed');
      if (savedCollapsed !== null) {
        setIsCollapsed(JSON.parse(savedCollapsed));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  // Synchronize timer without recreating interval every second
  useEffect(() => {
    if (room?.secondsRemaining !== undefined) {
      targetEndMsRef.current = Date.now() + room.secondsRemaining * 1000;
      setSecondsRemaining(room.secondsRemaining);
    }
  }, [room?.secondsRemaining]);

  useEffect(() => {
    if (!room || closed) return;
    const interval = setInterval(() => {
      if (targetEndMsRef.current === null) return;
      setSecondsRemaining(Math.max(0, Math.round((targetEndMsRef.current - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [room, closed]);

  // Media tracks cleanup on component unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        try {
          audioContextRef.current.close();
        } catch {}
        audioContextRef.current = null;
      }
    };
  }, []);

  // Web Audio API Speaking Detection
  useEffect(() => {
    if (!micEnabled || !streamRef.current) {
      setIsSpeaking(false);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        try {
          audioContextRef.current.suspend();
        } catch {}
      }
      return;
    }

    const audioTracks = streamRef.current.getAudioTracks().filter((t) => t.enabled);
    if (audioTracks.length === 0) {
      setIsSpeaking(false);
      return;
    }

    let active = true;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioContextRef.current || audioContextRef.current.state === 'closed') {
        audioContextRef.current = new AudioCtx();
      } else if (audioContextRef.current.state === 'suspended') {
        audioContextRef.current.resume().catch(() => {});
      }

      const audioCtx = audioContextRef.current;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.4;
      analyserRef.current = analyser;

      const source = audioCtx.createMediaStreamSource(streamRef.current);
      source.connect(analyser);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkAudio = () => {
        if (!active) return;
        analyser.getByteFrequencyData(dataArray);

        let sum = 0;
        for (let i = 0; i < bufferLength; i++) {
          sum += dataArray[i];
        }
        const avg = sum / bufferLength;
        // Speaking threshold: active only when speaking amplitude is detected
        setIsSpeaking(avg > 14);
        setMicVolumeLevel(Math.min(100, Math.round((avg / 128) * 100)));

        animFrameRef.current = requestAnimationFrame(checkAudio);
      };

      checkAudio();
    } catch (err) {
      console.warn('Audio analyzer error:', err);
    }

    return () => {
      active = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [micEnabled, micRevision]);

  // Video element binding effect
  useEffect(() => {
    if (cameraEnabled && videoRef.current && streamRef.current) {
      const activeVideoTracks = streamRef.current.getVideoTracks().filter((t) => t.enabled);
      if (activeVideoTracks.length > 0) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch((err) => {
          console.warn('Local video playback prevented:', err);
        });
      }
    }
  }, [cameraEnabled, loadingRoom]);

  // Screen share video element binding effect
  useEffect(() => {
    if (isScreenSharing && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
      screenVideoRef.current.play().catch((err) => {
        console.warn('Screen share playback prevented:', err);
      });
    }
  }, [isScreenSharing]);

  // Device switching methods
  const changeAudioDevice = async (deviceId: string) => {
    setSelectedAudioId(deviceId);
    if (micEnabled && streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.stop();
        if (typeof streamRef.current?.removeTrack === 'function') {
          streamRef.current.removeTrack(t);
        }
      });
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId ? { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true } : true,
        });
        const newTrack = audioStream.getAudioTracks()[0];
        if (newTrack) {
          streamRef.current.addTrack(newTrack);
          syncMedia();
          setMicRevision((v) => v + 1);
        }
      } catch (err) {
        setMicEnabled(false);
        setMediaError('Microphone unavailable. Choose another device.');
        console.warn('Failed to switch audio device:', err);
      }
    }
  };

  const changeVideoDevice = async (deviceId: string) => {
    setSelectedVideoId(deviceId);
    if (cameraEnabled && streamRef.current) {
      streamRef.current.getVideoTracks().forEach((t) => {
        t.stop();
        if (typeof streamRef.current?.removeTrack === 'function') {
          streamRef.current.removeTrack(t);
        }
      });
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: deviceId ? { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } : true,
        });
        const newTrack = videoStream.getVideoTracks()[0];
        if (newTrack) {
          streamRef.current.addTrack(newTrack);
          syncMedia();
          if (videoRef.current) {
            videoRef.current.srcObject = streamRef.current;
            videoRef.current.play().catch(() => {});
          }
        }
      } catch (err) {
        setCameraEnabled(false);
        setMediaError('Camera unavailable. Choose another device.');
        console.warn('Failed to switch video device:', err);
      }
    }
  };

  // Toggle Camera with real getUserMedia and robust device/permission error handling
  const toggleCamera = async () => {
    setMediaError(null);
    if (!cameraEnabled) {
      setIsCameraStarting(true);
      try {
        if (!navigator?.mediaDevices?.getUserMedia) {
          setMediaError('Camera is not supported in this browser environment or non-secure HTTP context.');
          setIsCameraStarting(false);
          return;
        }

        // Check if stream already has video track
        if (streamRef.current) {
          const videoTracks = streamRef.current.getVideoTracks();
          if (videoTracks.length > 0 && videoTracks[0].readyState === 'live') {
            videoTracks.forEach((t) => {
              t.enabled = true;
            });
            setCameraEnabled(true);
            setIsCameraStarting(false);
            syncMedia();
            if (videoRef.current) {
              videoRef.current.srcObject = streamRef.current;
              videoRef.current.play().catch(() => {});
            }
            return;
          }
        }

        // Request real webcam stream with selected device constraint if available
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        };
        if (selectedVideoId) {
          videoConstraints.deviceId = { exact: selectedVideoId };
        }

        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
        });
        const videoTrack = videoStream.getVideoTracks()[0];
        if (streamRef.current) {
          streamRef.current.addTrack(videoTrack);
        } else {
          streamRef.current = videoStream;
        }
        setCameraEnabled(true);
        setIsCameraStarting(false);
        syncMedia();
        if (videoRef.current) {
          videoRef.current.srcObject = streamRef.current;
          videoRef.current.play().catch(() => {});
        }
      } catch (err: unknown) {
        setIsCameraStarting(false);
        setCameraEnabled(false);
        const error = err as { name?: string; message?: string };
        console.warn('Camera access error:', error);
        const errName = error?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setMediaError('Camera access was blocked. Allow camera permission in your browser address bar (lock icon 🔒) and click Start Video.');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setMediaError('No camera device found on this system. Please connect a webcam.');
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setMediaError('Camera is currently in use by another application (e.g. Zoom, Teams, Meet).');
        } else {
          setMediaError('Failed to access camera. Please check your browser and system camera permissions.');
        }
      }
    } else {
      // Turn off camera
      if (streamRef.current) {
        streamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = false;
          t.stop();
          if (typeof streamRef.current?.removeTrack === 'function') {
            streamRef.current.removeTrack(t);
          }
        });
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setCameraEnabled(false);
      setIsCameraStarting(false);
      syncMedia();
    }
  };

  // Toggle Microphone with real getUserMedia and robust device/permission error handling
  const toggleMic = async () => {
    setMediaError(null);
    if (!micEnabled) {
      setIsMicStarting(true);
      try {
        if (!navigator?.mediaDevices?.getUserMedia) {
          setMediaError('Microphone is not supported in this browser or non-secure HTTP context.');
          setIsMicStarting(false);
          return;
        }

        if (streamRef.current) {
          const audioTracks = streamRef.current.getAudioTracks();
          if (audioTracks.length > 0 && audioTracks[0].readyState === 'live') {
            audioTracks.forEach((t) => {
              t.enabled = true;
            });
            setMicEnabled(true);
            setIsMicStarting(false);
            syncMedia();
            return;
          }
        }

        const audioConstraints: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        };
        if (selectedAudioId) {
          audioConstraints.deviceId = { exact: selectedAudioId };
        }

        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: audioConstraints,
        });
        const audioTrack = audioStream.getAudioTracks()[0];
        if (streamRef.current) {
          streamRef.current.addTrack(audioTrack);
        } else {
          streamRef.current = audioStream;
        }
        setMicEnabled(true);
        setIsMicStarting(false);
        syncMedia();
      } catch (err: unknown) {
        setIsMicStarting(false);
        setMicEnabled(false);
        const error = err as { name?: string; message?: string };
        console.warn('Mic access error:', error);
        const errName = error?.name || '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setMediaError('Microphone access was blocked. Allow microphone permission in your browser address bar (lock icon 🔒) and click Unmute.');
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setMediaError('No microphone detected. Please plug in a microphone or headset.');
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          setMediaError('Microphone is currently in use or locked by another application.');
        } else {
          setMediaError('Unable to enable microphone. Please check your browser audio permissions.');
        }
      }
    } else {
      if (streamRef.current) {
        streamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setMicEnabled(false);
      setIsMicStarting(false);
      syncMedia();
      setIsSpeaking(false);
      setMicVolumeLevel(0);
    }
  };

  const copyDiagnosticReport = () => {
    const isSecure = typeof window !== 'undefined' ? window.isSecureContext : false;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const report = {
      timestamp: new Date().toISOString(),
      origin,
      isSecureContext: isSecure,
      mediaDevicesAvailable: typeof navigator !== 'undefined' && !!navigator.mediaDevices,
      micEnabled,
      cameraEnabled,
      isScreenSharing,
      presentationMode,
      selectedAudioId,
      selectedVideoId,
      audioDevicesCount: audioDevices.length,
      videoDevicesCount: videoDevices.length,
      audioDevices: audioDevices.map((d) => ({ id: d.deviceId, label: d.label })),
      videoDevices: videoDevices.map((d) => ({ id: d.deviceId, label: d.label })),
      activeAudioTracks: streamRef.current?.getAudioTracks().map((t) => ({ label: t.label, enabled: t.enabled, readyState: t.readyState })) || [],
      activeVideoTracks: streamRef.current?.getVideoTracks().map((t) => ({ label: t.label, enabled: t.enabled, readyState: t.readyState })) || [],
      lastMediaError: mediaError,
    };
    navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    setDiagnosticCopied(true);
    setTimeout(() => setDiagnosticCopied(false), 2500);
  };

  // Screen Sharing / Presentation Methods
  const startScreenShare = async () => {
    setPresentationError(null);
    if (!navigator?.mediaDevices?.getDisplayMedia) {
      setPresentationError('Screen sharing is not supported by this browser or device.');
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      screenStreamRef.current = screenStream;
      setIsScreenSharing(true);
      syncMedia();

      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = screenStream;
        screenVideoRef.current.play().catch(() => {});
      }

      // Listen for browser native "Stop sharing" action bar
      const videoTrack = screenStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopScreenShare();
        };
      }
    } catch (err: unknown) {
      const error = err as { name?: string; message?: string };
      console.warn('Screen share request note:', error);
      const errName = error?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'AbortError') {
        // User dismissed/cancelled picker
        setIsScreenSharing(false);
      } else {
        setPresentationError('Unable to start screen sharing. Please check display capture permissions.');
        setIsScreenSharing(false);
      }
    }
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    setIsScreenSharing(false);
    syncMedia();
    setPresentationError(null);
  };

  // Handle scroll in chat message list
  const handleScroll = () => {
    if (!messageListRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messageListRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    const nearBottom = distanceFromBottom < 80;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
  };

  const scrollToBottom = () => {
    if (messageListRef.current) {
      messageListRef.current.scrollTo({
        top: messageListRef.current.scrollHeight,
        behavior: 'smooth',
      });
      setShowScrollBottom(false);
      isNearBottomRef.current = true;
    }
  };

  // Auto-scroll when new messages arrive if already near bottom
  useEffect(() => {
    if (isNearBottomRef.current && messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    }
  }, [messages, room?.recentMessages]);

  // Draggable Split Divider Handler
  const handleDragStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    setIsDragging(true);

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const containerWidth = window.innerWidth;
      const newWidth = Math.max(
        MIN_RAIL_WIDTH,
        Math.min(MAX_RAIL_WIDTH, containerWidth - moveEvent.clientX)
      );
      setRailWidth(newWidth);
      try {
        localStorage.setItem('study-together-rail-width', String(newWidth));
      } catch {
        // Ignore
      }
    };

    const handlePointerUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('study-together-rail-collapsed', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLeaveRoom = async () => {
    try {
      await leaveMutation.mutateAsync(roomCode);
    } catch {
      // ignore
    } finally {
      router.push('/study-together');
    }
  };

  const handleEndRoom = async () => {
    setShowEndModal(false);
    try {
      await endMutation.mutateAsync(roomCode);
    } catch {
      // ignore
    } finally {
      router.push('/study-together');
    }
  };

  const handleSaveRoomEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRoomEdit(true);
    try {
      await studyRoomApi.updateRoom(roomCode, {
        topic: editRoomTopic.trim() || undefined,
        durationMinutes: editRoomDuration,
      });
      await qc.invalidateQueries({ queryKey: QK.studyRoom(roomCode) });
      await qc.invalidateQueries({ queryKey: QK.studyRooms });
      setShowEditRoomModal(false);
    } finally {
      setSavingRoomEdit(false);
    }
  };

  const handleDeleteRoom = async () => {
    setShowEndModal(false);
    try {
      await studyRoomApi.deleteRoom(roomCode);
      await qc.invalidateQueries({ queryKey: QK.studyRooms });
    } finally {
      router.push('/study-together');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    await studyRoomApi.deleteMessage(roomCode, messageId);
    await qc.invalidateQueries({ queryKey: QK.studyRoomMessages(roomCode) });
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || sendMessageMutation.isPending) return;

    const text = chatInput.trim();
    setChatInput('');

    try {
      await sendMessageMutation.mutateAsync({
        code: roomCode,
        message: text,
        isAi: text.startsWith('@ai') || text.toLowerCase().startsWith('ask ai') || text.toLowerCase().startsWith('/ai'),
      });
      if (messageListRef.current) {
        messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
      }
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleQuickPrompt = (promptText: string) => {
    setChatInput(promptText);
  };

  const formatTimer = (totalSec: number) => {
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const isOwner = room?.ownerId === currentUser?.id;
  const isTimerWarning = secondsRemaining > 0 && secondsRemaining < 300; // Under 5 mins

  if (loadingRoom) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.loadingBox}>
          <Clock size={36} className={styles.spinnerIcon} />
          <h3 className={styles.loadingTitle}>Connecting to Study Room</h3>
          <p className={styles.loadingSubtitle}>Synchronizing session state for {roomCode}...</p>
        </div>
      </div>
    );
  }

  if (closed || !room) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.errorBox}>
          {completed ? <div role="status" className={styles.finish}>✓ Focus session complete</div> : <AlertCircle size={40} className="text-red-400 mb-2" />}
          <h2 className={styles.errorTitle}>{needsJoin ? 'Join this study room?' : closed ? 'Study session ended' : 'Room unavailable'}</h2>
          <p className={styles.errorSubtitle}>
            {needsJoin ? acceptInvite.error?.message || roomCode + ' · Your microphone and camera will start off.' :
              closed ? 'Your camera and microphone are off.' : roomError?.message || 'Check the room code or join with a code first.'}
          </p>
          {needsJoin && <button type="button" className={styles.btnPrimary} disabled={acceptInvite.isPending}
            onClick={() => acceptInvite.mutate(roomCode)}>{acceptInvite.isPending ? 'Joining…' : 'Join room'}</button>}
          <button onClick={() => router.push('/study-together')} className={styles.btnPrimary}>
            Back to Study Together
          </button>
        </div>
      </div>
    );
  }

  // Filter peers excluding local user
  const peers = room.participants.flatMap(p => {
    const browsers = devices.filter(device => device.studentId === p.studentId);
    if (!browsers.length && p.studentId === currentUser?.id) return [];
    return (browsers.length ? browsers : [undefined]).map(remote => ({
      ...p, id: remote?.device ?? p.id, remote,
      studentName: p.studentId === currentUser?.id ? 'Your other device' : p.studentName,
      status: remote?.state === 'connected' ? (remote.screen ? 'Presenting' : 'Connected')
        : remote ? 'Connecting…' : 'Waiting for media',
    }));
  });
  const allMessages = messages || room.recentMessages || [];

  return (
    <div
      className={`${styles.roomContainer} ${isDragging ? styles.isResizing : ''}`}
      style={
        {
          '--rail-width': `${isCollapsed ? 0 : railWidth}px`,
        } as React.CSSProperties
      }
    >
      {/* ── TOP ROOM HEADER ── */}
      <header className={styles.topBar}>
        {roomError && <span role="status">Connection interrupted · retrying…</span>}
        <div className={styles.roomInfoLeft}>
          <button
            onClick={handleCopyCode}
            className={styles.codePill}
            title="Click to copy room code"
            aria-label="Copy room code"
          >
            <span>{room.roomCode}</span>
            {copied ? <Check size={13} color="#0284c7" /> : <Copy size={13} />}
          </button>

          <div className={styles.roomTextDetails}>
            <h2 className={styles.roomTitle}>{room.subjectName}</h2>
            <p className={styles.roomTopic}>{room.topic || 'Focus Study Session'}</p>
          </div>
        </div>

        {/* Synchronized Live Timer */}
        <div className={`${styles.timerDisplay} ${isTimerWarning ? styles.timerWarning : ''}`}>
          <svg width="27" height="27" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" opacity=".17" strokeWidth="4"/>
            <circle cx="18" cy="18" r="14" fill="none" stroke={isTimerWarning?'#edac58':'#32c499'} strokeWidth="4" strokeLinecap="round"
              pathLength="100" strokeDasharray="100" strokeDashoffset={100-Math.min(100,secondsRemaining*100/Math.max(1,room.durationMinutes*60))}
              transform="rotate(-90 18 18)"/>
          </svg>
          <span className={styles.timerDigits}>{formatTimer(secondsRemaining)}</span>
          <span className={styles.timerLabel}>{secondsRemaining === 0 && participated===roomCode ? 'Focus complete ✓' : 'Focus'}</span>
        </div>

        {/* Top Bar Actions */}
        <div className={styles.topBarActions}>
          <button
            onClick={() => setShowDiagnostics(true)}
            className={styles.btnSettings}
            title="Audio, Camera & Hardware Diagnostics"
            aria-label="Audio, Camera & Hardware Diagnostics"
            id="btn-room-settings"
          >
            <Settings size={14} />
            <span>Settings</span>
          </button>

          <button
            onClick={toggleCollapse}
            className={styles.railToggleBtn}
            title={isCollapsed ? 'Expand collaboration rail' : 'Collapse collaboration rail'}
            aria-label={isCollapsed ? 'Expand collaboration rail' : 'Collapse collaboration rail'}
          >
            {isCollapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
            <span className={styles.railToggleText}>{isCollapsed ? 'Show Rail' : 'Hide Rail'}</span>
          </button>

          <button onClick={handleLeaveRoom} className={styles.btnLeave} id="btn-leave-room">
            <PhoneOff size={14} />
            <span>Leave</span>
          </button>

          {isOwner && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditRoomTopic(room.topic || '');
                  setEditRoomDuration(room.durationMinutes || 50);
                  setShowEditRoomModal(true);
                }}
                className={styles.btnSettings}
                title="Edit room topic or timer"
                aria-label="Edit room"
                id="btn-edit-room"
              >
                <Pencil size={14} />
                <span>Edit</span>
              </button>
              <button onClick={() => setShowEndModal(true)} className={styles.btnEndSession} id="btn-end-room">
                <span>End Session</span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* ── MAIN WORKSPACE (STAGE + COLLABORATION RAIL) ── */}
      <div className={styles.mainLayout}>
        {/* Left Side: Video & Study / Presentation Stage */}
        <div className={styles.leftWorkspace}>
          <div className={styles.videoStage}>
            {/* Media Error Notice Banner */}
            {peers.map(peer => peer.remote && (
        <RemoteSound key={peer.id} peer={peer.remote} name={peer.studentName} />
      ))}
      {problem && <div role="status" className={styles.mediaErrorAlert}>{problem}</div>}
      {(mediaError || presentationError) && (
              <div className={styles.mediaErrorAlert} role="alert">
                <div className={styles.mediaErrorText}>
                  <AlertCircle size={14} />
                  <span>{mediaError || presentationError}</span>
                </div>
                <button
                  onClick={() => {
                    setMediaError(null);
                    setPresentationError(null);
                  }}
                  className={styles.mediaErrorDismiss}
                  aria-label="Dismiss alert"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* SCREEN SHARING PRESENTATION MODE */}
            {isScreenSharing ? (
              <div className={styles.presentationStage}>
                <div className={styles.presentationHeaderBar}>
                  <div className={styles.presentingBadge}>
                    <ScreenShare size={14} />
                    <span>PRESENTING · Local Screen / Window / Tab</span>
                  </div>

                  <div className={styles.presentationControls}>
                    <button
                      onClick={() =>
                        setPresentationMode((prev) => (prev === 'focus' ? 'sideBySide' : 'focus'))
                      }
                      className={styles.presentationModeToggle}
                      title="Switch Presentation View"
                    >
                      {presentationMode === 'focus' ? <Layout size={13} /> : <Maximize2 size={13} />}
                      <span>{presentationMode === 'focus' ? 'Side-by-side' : 'Focus Presentation'}</span>
                    </button>

                    <button
                      onClick={stopScreenShare}
                      className={styles.btnStopPresenting}
                      id="btn-stop-presenting"
                    >
                      <StopCircle size={13} />
                      <span>Stop Presenting</span>
                    </button>
                  </div>
                </div>

                {presentationMode === 'focus' ? (
                  /* Focus Mode: Presentation Dominates with floating PiP */
                  <div className={styles.presentationViewport}>
                    <video
                      ref={setScreenVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={styles.presentationVideo}
                    />

                    {/* Floating Participant PiP Bar */}
                    <div className={styles.focusPipStrip}>
                      <div className={`${styles.focusPipCard} ${isSpeaking ? styles.videoCardSpeaking : ''}`}>
                        {cameraEnabled ? (
                          <video ref={setLocalVideoRef} autoPlay playsInline muted />
                        ) : (
                          <div className={styles.avatarCircle} style={{ width: 34, height: 34, fontSize: '0.85rem' }}>
                            {(currentUser?.name || 'You').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span className={styles.focusPipTag}>You</span>
                      </div>

                      <AnimatePresence initial={false}>{peers.slice(0, 2).map((peer) => (
                        <motion.div key={peer.id} initial={reduceMotion?false:{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:reduceMotion?1:.96}} transition={{duration:reduceMotion?0:.2}} className={styles.focusPipCard}>
                          <div className={styles.avatarCirclePeer} style={{ width: 34, height: 34, fontSize: '0.85rem' }}>
                            {peer.studentName.charAt(0).toUpperCase()}
                          </div>
                          <RemoteVideo peer={peer.remote} />
                          <span className={styles.focusPipTag}>{peer.studentName}</span>
                        </motion.div>
                      ))}</AnimatePresence>
                    </div>
                  </div>
                ) : (
                  /* Side-by-Side Mode: Presentation + Participant Stack */
                  <div className={styles.sideBySideContainer}>
                    <div className={styles.sideBySideMain}>
                      <div className={styles.presentationViewport}>
                        <video
                          ref={setScreenVideoRef}
                          autoPlay
                          playsInline
                          muted
                          className={styles.presentationVideo}
                        />
                      </div>
                    </div>

                    <div className={styles.sideBySideParticipants}>
                      {/* Local User Tile */}
                      <div className={`${styles.videoCard} ${isSpeaking ? styles.videoCardSpeaking : ''}`} style={{ minHeight: 120 }}>
                        {cameraEnabled ? (
                          <video
                            ref={setLocalVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className={styles.videoElement}
                          />
                        ) : (
                          <div className={styles.avatarFallback}>
                            <div className={`${styles.avatarCircle} ${isSpeaking ? styles.avatarCircleSpeaking : ''}`}>
                              {(currentUser?.name || 'You').charAt(0).toUpperCase()}
                            </div>
                            <span className={styles.cameraOffText}>
                              {isCameraStarting ? 'Starting camera...' : 'Camera Off'}
                            </span>
                          </div>
                        )}
                        <div className={styles.participantNameTag}>
                          <span>You {isOwner && '(Host)'}</span>
                          {!micEnabled ? (
                            <MicOff size={12} className="text-red-400" />
                          ) : isSpeaking ? (
                            <div className={styles.audioWaveform}>
                              <span className={styles.waveBar} />
                              <span className={styles.waveBar} />
                              <span className={styles.waveBar} />
                            </div>
                          ) : null}
                        </div>
                      </div>

                      {/* Peer Tiles */}
                      <AnimatePresence initial={false}>{peers.map((peer) => (
                        <motion.div key={peer.id} initial={reduceMotion?false:{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:reduceMotion?1:.96}} transition={{duration:reduceMotion?0:.2}} className={styles.videoCard} style={{ minHeight: 120 }}>
                          <div className={styles.avatarFallback}>
                            <div className={styles.avatarCirclePeer}>
                              {peer.studentName.charAt(0).toUpperCase()}
                            </div>
                            <span className={styles.cameraOffText}>{peer.status}</span>
                          </div>
                          <RemoteVideo peer={peer.remote} />
                    <div className={styles.participantNameTag}>
                            <span>{peer.studentName}</span>
                            {peer.isOwner && <Crown size={12} color="#fbbf24" />}
                          </div>
                        </motion.div>
                      ))}</AnimatePresence>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* STANDARD STUDY ROOM VIDEO GRID */
              <div className={styles.videoGrid}>
                {/* Local User Video Tile */}
                <div className={`${styles.videoCard} ${isSpeaking ? styles.videoCardSpeaking : ''}`}>
                  {cameraEnabled ? (
                    <video
                      ref={setLocalVideoRef}
                      autoPlay
                      playsInline
                      muted
                      className={styles.videoElement}
                    />
                  ) : (
                    <div className={styles.avatarFallback}>
                      <div className={`${styles.avatarCircle} ${isSpeaking ? styles.avatarCircleSpeaking : ''}`}>
                        {(currentUser?.name || 'You').charAt(0).toUpperCase()}
                      </div>
                      <span className={styles.cameraOffText}>
                        {isCameraStarting ? 'Starting camera...' : 'Camera Off'}
                      </span>
                    </div>
                  )}
                  <div className={styles.participantNameTag}>
                    <span>You {isOwner && '(Host)'}</span>
                    {!micEnabled ? (
                      <MicOff size={12} className="text-red-400" />
                    ) : isSpeaking ? (
                      <div className={styles.audioWaveform} aria-label="Speaking">
                        <span className={styles.waveBar} />
                        <span className={styles.waveBar} />
                        <span className={styles.waveBar} />
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Peer Participants Tiles */}
                <AnimatePresence initial={false}>{peers.map((peer) => (
                  <motion.div key={peer.id} initial={reduceMotion?false:{opacity:0,scale:.96}} animate={{opacity:1,scale:1}} exit={{opacity:0,scale:reduceMotion?1:.96}} transition={{duration:reduceMotion?0:.2}} className={styles.videoCard}>
                    <div className={styles.avatarFallback}>
                      <div className={styles.avatarCirclePeer}>
                        {peer.studentName.charAt(0).toUpperCase()}
                      </div>
                      <span className={styles.cameraOffText}>{peer.status}</span>
                    </div>
                    <RemoteVideo peer={peer.remote} />
                    <div className={styles.participantNameTag}>
                      <span>{peer.studentName}</span>
                      {peer.isOwner && <Crown size={12} color="#fbbf24" />}
                    </div>
                  </motion.div>
                ))}</AnimatePresence>
              </div>
            )}

            {/* Stage Bottom Floating Controls Bar */}
            <div className={styles.mediaControlsBar}>
              <button
                onClick={toggleMic}
                disabled={isMicStarting}
                className={`${styles.mediaBtn} ${!micEnabled ? styles.mediaBtnActive : ''}`}
                title={micEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
                aria-label={micEnabled ? 'Mute Microphone' : 'Unmute Microphone'}
                id="btn-toggle-mic"
              >
                {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
                <span>{isMicStarting ? 'Connecting...' : micEnabled ? 'Mute' : 'Unmute'}</span>
              </button>

              <button
                onClick={toggleCamera}
                disabled={isCameraStarting}
                className={`${styles.mediaBtn} ${!cameraEnabled ? styles.mediaBtnActive : ''}`}
                title={cameraEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
                aria-label={cameraEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
                id="btn-toggle-cam"
              >
                {cameraEnabled ? <Video size={18} /> : <VideoOff size={18} />}
                <span>{isCameraStarting ? 'Starting...' : cameraEnabled ? 'Stop Video' : 'Start Video'}</span>
              </button>

              {/* Present / Screen Share Button */}
              <button
                onClick={isScreenSharing ? stopScreenShare : startScreenShare}
                className={`${styles.mediaBtn} ${isScreenSharing ? styles.mediaBtnPresenting : ''}`}
                title={isScreenSharing ? 'Stop Screen Sharing' : 'Share Screen / Material'}
                aria-label={isScreenSharing ? 'Stop Screen Sharing' : 'Share Screen / Material'}
                id="btn-present"
              >
                {isScreenSharing ? <StopCircle size={18} /> : <ScreenShare size={18} />}
                <span>{isScreenSharing ? 'Stop Presenting' : 'Present'}</span>
              </button>

              {/* Mobile Drawer Trigger */}
              <button
                onClick={() => setMobileDrawerOpen(true)}
                className={`${styles.mediaBtn} ${styles.mobileDrawerBtn}`}
                title="Open Collaboration Panel"
                aria-label="Open Collaboration Panel"
              >
                <MessageSquare size={18} />
                <span>Chat & AI</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── DRAGGABLE DIVIDER (DESKTOP) ── */}
        {!isCollapsed && (
          <div
            className={styles.dragHandle}
            onPointerDown={handleDragStart}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize collaboration panel"
            tabIndex={0}
          />
        )}

        {/* ── RIGHT COLLABORATION RAIL ── */}
        <aside
          className={`${styles.rightSidebar} ${isCollapsed ? styles.rightSidebarCollapsed : ''} ${
            mobileDrawerOpen ? styles.mobileDrawerActive : ''
          }`}
          aria-label="Collaboration Rail"
        >
          {/* Rail Header with Tabs & Close */}
          <div className={styles.tabHeader}>
            <div className={styles.tabButtonGroup} role="tablist" aria-label="Collaboration tabs">
              <button
                role="tab"
                onClick={() => setActiveTab('chat')}
                className={`${styles.tabBtn} ${activeTab === 'chat' ? styles.tabBtnActive : ''}`}
                aria-selected={activeTab === 'chat'}
              >
                <MessageSquare size={14} />
                <span>Chat & AI</span>
              </button>
              <button
                role="tab"
                onClick={() => setActiveTab('participants')}
                className={`${styles.tabBtn} ${activeTab === 'participants' ? styles.tabBtnActive : ''}`}
                aria-selected={activeTab === 'participants'}
              >
                <Users size={14} />
                <span>Participants ({room.participants.length})</span>
              </button>
              <button
                role="tab"
                onClick={() => setActiveTab('battle')}
                className={`${styles.tabBtn} ${activeTab === 'battle' ? styles.tabBtnActive : ''}`}
                aria-selected={activeTab === 'battle'}
              >
                <Swords size={14} />
                <span>Quiz Battle</span>
              </button>
            </div>

            {/* Mobile Close Button */}
            <button
              onClick={() => setMobileDrawerOpen(false)}
              className={styles.mobileDrawerCloseBtn}
              aria-label="Close panel"
            >
              <X size={18} />
            </button>
          </div>

          {/* TAB 1: CHAT & AI */}
          {activeTab === 'chat' ? (
            <div className={styles.chatContainer}>
              {/* Message List */}
              <div
                ref={messageListRef}
                onScroll={handleScroll}
                className={styles.chatMessageList}
                role="log"
                aria-live="polite"
              >
                {allMessages.length === 0 ? (
                  <div className={styles.aiEmptyState}>
                    <div className={styles.aiEmptyIconWrap}>
                      <Sparkles size={20} color="#0284c7" />
                    </div>
                    <h4 className={styles.aiEmptyTitle}>Room AI Tutor Ready</h4>
                    <p className={styles.aiEmptySubtitle}>
                      Ask questions, verify formulas, or request practice problems for {room.subjectName}.
                    </p>

                    <div className={styles.quickPromptGrid}>
                      <button
                        onClick={() => handleQuickPrompt(`@ai Explain the core concepts of ${room.topic || room.subjectName}`)}
                        className={styles.quickPromptBtn}
                      >
                        💡 Explain today&apos;s focus
                      </button>
                      <button
                        onClick={() => handleQuickPrompt(`@ai Give me a high-yield practice problem on ${room.topic || room.subjectName}`)}
                        className={styles.quickPromptBtn}
                      >
                        📝 Practice problem
                      </button>
                      <button
                        onClick={() => handleQuickPrompt(`@ai Summarize key formulas and takeaways for ${room.topic || room.subjectName}`)}
                        className={styles.quickPromptBtn}
                      >
                        📋 Summarize topic
                      </button>
                    </div>
                  </div>
                ) : (
                  allMessages.map((msg) => (
                    <StudyRoomMessageBubble
                      key={msg.id}
                      message={msg}
                      currentUserId={currentUser?.id}
                      canDelete={isOwner || (!msg.isAi && msg.senderId === currentUser?.id)}
                      onDelete={handleDeleteMessage}
                    />
                  ))
                )}
              </div>

              {/* Scroll To Bottom Jump Banner */}
              {showScrollBottom && (
                <button
                  onClick={scrollToBottom}
                  className={styles.scrollToBottomBtn}
                  aria-label="Scroll to latest messages"
                >
                  <ArrowDown size={14} />
                  <span>New messages</span>
                </button>
              )}

              {/* Chat Composer */}
              <div className={styles.chatInputBox}>
                <div className={styles.composerHeaderChips}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!chatInput.startsWith('@ai')) {
                        setChatInput(`@ai ${chatInput}`);
                      }
                    }}
                    className={styles.askAiChip}
                    title="Prefix question with @ai to ask Room AI Tutor"
                  >
                    <Sparkles size={11} />
                    <span>Ask AI Tutor</span>
                  </button>
                  <span className={styles.composerHint}>Shift+Enter for newline</span>
                </div>

                <form onSubmit={handleSendMessage} className={styles.chatInputForm}>
                  <textarea
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message or @ai question..."
                    className={styles.chatTextarea}
                    id="input-room-chat"
                    rows={1}
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || sendMessageMutation.isPending}
                    className={styles.btnSend}
                    title="Send message"
                    aria-label="Send message"
                  >
                    {sendMessageMutation.isPending ? (
                      <Clock size={15} className="animate-spin" />
                    ) : (
                      <Send size={15} />
                    )}
                  </button>
                </form>
              </div>
            </div>
          ) : activeTab === 'battle' ? (
            <RoomQuizBattlePanel roomCode={roomCode} defaultTopic={room.topic || room.subjectName} />
          ) : (
            /* TAB 2: PARTICIPANTS */
            <div className={styles.participantsList}>
              <div className={styles.participantsHeader}>
                <span className={styles.participantsCountLabel}>
                  {room.participants.length} Active in Room
                </span>
              </div>

              <div className={styles.participantsScroll}>
                {room.participants.map((p) => {
                  const isCurrent = p.studentId === currentUser?.id;
                  return (
                    <div key={p.id} className={styles.participantCard}>
                      <div className={styles.participantLeft}>
                        <div className={styles.participantAvatar}>
                          {p.studentName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className={styles.participantNameRow}>
                            <span className={styles.participantName}>
                              {p.studentName} {isCurrent ? '(You)' : ''}
                            </span>
                            {p.isOwner && (
                              <span className={styles.hostBadge}>
                                <Crown size={11} color="#fbbf24" /> Host
                              </span>
                            )}
                          </div>
                          <span className={styles.participantStatusText}>{isCurrent ? 'You' : peers.find(peer => peer.studentId === p.studentId)?.status}</span>
                        </div>
                      </div>

                      <div className={styles.participantStatusIcons}>
                        {isCurrent && !micEnabled && <MicOff size={13} color="#f87171" />}
                        {isCurrent && !cameraEnabled && <VideoOff size={13} color="#f87171" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ── END SESSION CONFIRMATION MODAL ── */}
      {showEndModal && (
        <div className={styles.modalOverlay} onClick={() => setShowEndModal(false)}>
          <div
            className={styles.modalBox}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="modal-end-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={20} color="#f59e0b" />
                <h3 id="modal-end-title" className={styles.modalTitle}>
                  End Study Session?
                </h3>
              </div>
              <button
                className={styles.closeModalBtn}
                onClick={() => setShowEndModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <p className={styles.modalText}>
              Ending this room will close the collaborative study session for all connected participants.
            </p>

            <div className={styles.modalActions}>
              <button
                type="button"
                onClick={() => setShowEndModal(false)}
                className={styles.btnSecondary}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteRoom}
                className={styles.btnSecondary}
                style={{ color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)' }}
              >
                <Trash2 size={13} style={{ display: 'inline', marginRight: 4 }} />
                Delete Room Permanently
              </button>
              <button
                type="button"
                onClick={handleEndRoom}
                className={styles.btnDanger}
                id="btn-confirm-end-session"
              >
                End Session for All
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditRoomModal && (
        <div className={styles.modalOverlay} onClick={() => setShowEditRoomModal(false)}>
          <div
            className={styles.modalBox}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-edit-room-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h3 id="modal-edit-room-title" className={styles.modalTitle}>
                Edit Study Room
              </h3>
              <button
                type="button"
                className={styles.closeModalBtn}
                onClick={() => setShowEditRoomModal(false)}
                aria-label="Close edit room modal"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRoomEdit} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">
                  Room Topic
                </label>
                <input
                  type="text"
                  value={editRoomTopic}
                  onChange={(e) => setEditRoomTopic(e.target.value)}
                  className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">
                  Focus Duration (minutes)
                </label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={editRoomDuration}
                  onChange={(e) => setEditRoomDuration(Number(e.target.value) || 50)}
                  className="w-full rounded-lg border border-[var(--glass-border)] bg-[var(--glass-bg)] px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div className={styles.modalActions}>
                <button
                  type="button"
                  onClick={() => setShowEditRoomModal(false)}
                  className={styles.btnSecondary}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRoomEdit}
                  className={styles.btnPrimary}
                >
                  {savingRoomEdit ? 'Saving...' : 'Save Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── SETTINGS & DIAGNOSTIC TELEMETRY MODAL ── */}
      {showDiagnostics && (
        <div className={styles.modalOverlay} onClick={() => setShowDiagnostics(false)}>
          <div
            className={styles.diagnosticsModalBox}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-diagnostics-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Activity size={20} color="#0284c7" />
                <h3 id="modal-diagnostics-title" className={styles.modalTitle}>
                  Hardware & Diagnostics
                </h3>
              </div>
              <button
                className={styles.closeModalBtn}
                onClick={() => setShowDiagnostics(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Sub-tab Navigation */}
            <div className={styles.diagTabNav}>
              <button
                type="button"
                onClick={() => setDiagTab('devices')}
                className={`${styles.diagTabBtn} ${diagTab === 'devices' ? styles.diagTabBtnActive : ''}`}
                id="btn-diag-tab-devices"
              >
                <Settings size={13} />
                <span>Devices & Input</span>
              </button>
              <button
                type="button"
                onClick={() => setDiagTab('telemetry')}
                className={`${styles.diagTabBtn} ${diagTab === 'telemetry' ? styles.diagTabBtnActive : ''}`}
                id="btn-diag-tab-telemetry"
              >
                <ShieldCheck size={13} />
                <span>Diagnostics Telemetry</span>
              </button>
            </div>

            {diagTab === 'devices' ? (
              <div>
                {/* Audio Input Device Field */}
                <div className={styles.deviceField}>
                  <label htmlFor="select-audio-input" className={styles.deviceLabel}>
                    <Mic size={14} color="#0284c7" />
                    <span>Microphone / Audio Input</span>
                  </label>
                  <select
                    id="select-audio-input"
                    value={selectedAudioId}
                    onChange={(e) => changeAudioDevice(e.target.value)}
                    className={styles.deviceSelect}
                  >
                    {audioDevices.length === 0 ? (
                      <option value="">Default Microphone (No devices enumerated)</option>
                    ) : (
                      audioDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Microphone ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Live Mic Volume Level Meter */}
                <div className={styles.deviceField}>
                  <div className={styles.deviceLabel}>
                    <Volume2 size={14} color="#10b981" />
                    <span>Live Input Level</span>
                  </div>
                  <div className={styles.meterContainer}>
                    <div className={styles.meterTrack}>
                      <div
                        className={styles.meterFill}
                        style={{ width: `${micEnabled ? micVolumeLevel : 0}%` }}
                      />
                    </div>
                    <span className={styles.meterPercent}>
                      {micEnabled ? `${micVolumeLevel}%` : 'Muted'}
                    </span>
                  </div>
                </div>

                {/* Video Input Device Field */}
                <div className={styles.deviceField}>
                  <label htmlFor="select-video-input" className={styles.deviceLabel}>
                    <Video size={14} color="#0284c7" />
                    <span>Camera / Video Input</span>
                  </label>
                  <select
                    id="select-video-input"
                    value={selectedVideoId}
                    onChange={(e) => changeVideoDevice(e.target.value)}
                    className={styles.deviceSelect}
                  >
                    {videoDevices.length === 0 ? (
                      <option value="">Default Camera (No devices enumerated)</option>
                    ) : activeTab === 'battle' ? (
            <RoomQuizBattlePanel roomCode={roomCode} defaultTopic={room.topic || room.subjectName} />
          ) : (
                      videoDevices.map((d, idx) => (
                        <option key={d.deviceId || idx} value={d.deviceId}>
                          {d.label || `Camera ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={refreshDevices}
                    className={styles.btnSecondary}
                    style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <RefreshCw size={12} />
                    <span>Refresh Hardware List</span>
                  </button>
                </div>
              </div>
            ) : activeTab === 'battle' ? (
            <RoomQuizBattlePanel roomCode={roomCode} defaultTopic={room.topic || room.subjectName} />
          ) : (
              <div>
                {/* Telemetry Matrix Grid */}
                <div className={styles.telemetryGrid}>
                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Secure Context</span>
                    <span className={typeof window !== 'undefined' && window.isSecureContext ? styles.telemetryValueOk : styles.telemetryValueWarn}>
                      {typeof window !== 'undefined' && window.isSecureContext ? 'HTTPS / Secure' : 'Insecure'}
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>MediaDevices API</span>
                    <span className={typeof navigator !== 'undefined' && navigator.mediaDevices ? styles.telemetryValueOk : styles.telemetryValueWarn}>
                      {typeof navigator !== 'undefined' && navigator.mediaDevices ? 'Supported' : 'Unavailable'}
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Microphone</span>
                    <span className={micEnabled ? styles.telemetryValueOk : styles.telemetryValueInfo}>
                      {micEnabled ? 'Active (Live)' : isMicStarting ? 'Connecting' : 'Muted / Off'}
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Camera</span>
                    <span className={cameraEnabled ? styles.telemetryValueOk : styles.telemetryValueInfo}>
                      {cameraEnabled ? 'Active (Streaming)' : isCameraStarting ? 'Starting' : 'Off'}
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Screen Share API</span>
                    <span className={typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia ? styles.telemetryValueOk : styles.telemetryValueWarn}>
                      {typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia ? 'Supported' : 'Unsupported'}
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Audio Inputs Count</span>
                    <span className={styles.telemetryValueInfo}>
                      {audioDevices.length} Detected
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Video Inputs Count</span>
                    <span className={styles.telemetryValueInfo}>
                      {videoDevices.length} Detected
                    </span>
                  </div>

                  <div className={styles.telemetryCard}>
                    <span className={styles.telemetryKey}>Speech Detection</span>
                    <span className={isSpeaking ? styles.telemetryValueOk : styles.telemetryValueInfo}>
                      {isSpeaking ? 'Speaking' : 'Quiet / Silence'}
                    </span>
                  </div>
                </div>

                <div style={{ marginTop: '0.85rem' }}>
                  <button
                    type="button"
                    onClick={copyDiagnosticReport}
                    className={styles.btnSecondary}
                    style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.4rem' }}
                    id="btn-copy-diagnostic-report"
                  >
                    {diagnosticCopied ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                    <span>{diagnosticCopied ? 'Report Copied to Clipboard!' : 'Copy Full Diagnostic Telemetry JSON'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className={styles.modalActions} style={{ marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setShowDiagnostics(false)}
                className={styles.btnPrimary}
                id="btn-close-diagnostics"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
