import { useEffect, useRef, useState } from 'react';
import type { Remote } from '@/hooks/useRoomMedia';

export function RemoteVideo({ peer }: { peer?: Remote }) {
  const ref = useRef<HTMLVideoElement>(null);
  const stream = peer?.stream;
  const active = peer?.state === 'connected' && (peer.camera || peer.screen);
  useEffect(() => {
    const el = ref.current;
    if (!el || !stream || !active) return;
    el.srcObject = stream;
    const ensurePlay = () => { void el.play().catch(() => {}); };
    ensurePlay();
    stream.addEventListener?.('addtrack', ensurePlay);
    stream.getVideoTracks().forEach((t) => t.addEventListener?.('unmute', ensurePlay));
    return () => {
      stream.removeEventListener?.('addtrack', ensurePlay);
      stream.getVideoTracks().forEach((t) => t.removeEventListener?.('unmute', ensurePlay));
      el.srcObject = null;
    };
  }, [stream, active]);
  if (!active) return null;
  return <video ref={ref} autoPlay muted playsInline data-testid="remote-video"
    style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:peer?.screen?'contain':'cover',background:'#102328',transform:'none'}} />;
}

// Keep remote sound mounted even when a presentation replaces the video grid.
export function RemoteSound({ peer, name }: { peer: Remote; name: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [blocked, setBlocked] = useState(false);
  const stream = peer.stream;
  useEffect(() => {
    const audio = ref.current;
    if (!audio || !peer.microphone || peer.state !== 'connected') return;
    audio.srcObject = stream;
    audio.muted = false;
    const ensurePlay = () => {
      void audio.play().then(() => setBlocked(false)).catch(() => setBlocked(true));
    };
    ensurePlay();
    stream.addEventListener?.('addtrack', ensurePlay);
    stream.getAudioTracks().forEach((t) => t.addEventListener?.('unmute', ensurePlay));
    return () => {
      stream.removeEventListener?.('addtrack', ensurePlay);
      stream.getAudioTracks().forEach((t) => t.removeEventListener?.('unmute', ensurePlay));
      audio.srcObject = null;
    };
  }, [stream, peer.microphone, peer.state]);
  return <>
    <audio ref={ref} autoPlay playsInline onPlaying={() => setBlocked(false)} />
    {blocked && peer.microphone && (
      <button
        type="button"
        className="relative z-30 mb-2 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white shadow-md cursor-pointer"
        onClick={() => void ref.current?.play().then(() => setBlocked(false)).catch(() => setBlocked(true))}
      >
        Enable audio from {name}
      </button>
    )}
  </>;
}
