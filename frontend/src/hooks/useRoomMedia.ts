import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { apiClient } from '@/lib/apiClient';

type Signal = { to: string; negotiation: string; type: 'offer' | 'answer'; sdp: string };
type Presence = { device: string; studentId: string; microphone: boolean; camera: boolean; screen: boolean };
type Snapshot = { peers: (Presence & { signal?: Signal })[]; relay?: RTCIceServer };
export type Remote = Presence & { stream: MediaStream; state: RTCPeerConnectionState };
type Link = { pc: RTCPeerConnection; stream: MediaStream; id: string; born: number; unhealthySince: number | null; signal?: Signal };

// Exchange complete descriptions, including gathered candidates, via the authenticated BFF.
// Both directions are negotiated once so enabling a device only replaces a track.
function isPeerConnected(pc: RTCPeerConnection): boolean {
  return (
    pc.connectionState === 'connected' ||
    pc.iceConnectionState === 'connected' ||
    pc.iceConnectionState === 'completed'
  );
}

async function describe(pc: RTCPeerConnection, type: 'offer' | 'answer') {
  await pc.setLocalDescription(type === 'offer' ? await pc.createOffer() : await pc.createAnswer());
  if (pc.iceGatheringState !== 'complete') await new Promise<void>(resolve => {
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const done = () => {
      clearTimeout(timer);
      if (settleTimer) clearTimeout(settleTimer);
      pc.removeEventListener('icegatheringstatechange', check);
      pc.removeEventListener('icecandidate', onCandidate);
      resolve();
    };
    const timer = setTimeout(done, 3500);
    const check = () => { if (pc.iceGatheringState === 'complete') done(); };
    const onCandidate = (event: RTCPeerConnectionIceEvent) => {
      if (!event.candidate) {
        done();
        return;
      }
      const cand = event.candidate.candidate || '';
      const windowMs = cand.includes('srflx') || cand.includes('relay') ? 500 : 1200;
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(done, windowMs);
    };
    pc.addEventListener('icegatheringstatechange', check);
    pc.addEventListener('icecandidate', onCandidate);
    check();
  });
  return pc.localDescription!.sdp;
}

export function useRoomMedia(code: string, local: RefObject<MediaStream | null>,
  share: RefObject<MediaStream | null>, mic: boolean, camera: boolean, screen: boolean) {
  const [peers, setPeers] = useState<Remote[]>([]);
  const [problem, setProblem] = useState('');
  const tracks = useRef({ mic, camera, screen });
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    tracks.current = { mic, camera, screen };
    refresh.current();
  }, [mic, camera, screen]);

  useEffect(() => {
    if (!code || typeof RTCPeerConnection === 'undefined' || !crypto.randomUUID) return;
    const device = crypto.randomUUID();
    const links = new Map<string, Link>();
    let roster: Presence[] = [];
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let lastSuccess = Date.now();
    const abort = new AbortController();
    function publish() {
      if (disposed) return;
      for (const link of links.values()) {
        if (isPeerConnected(link.pc)) link.unhealthySince = null;
        else if (link.unhealthySince === null) link.unhealthySince = Date.now();
      }
      setPeers(roster.flatMap(p => {
        const link = links.get(p.device);
        if (!link) return [];
        const effectiveState: RTCPeerConnectionState = isPeerConnected(link.pc)
          ? 'connected'
          : link.pc.connectionState;
        return [{ ...p, stream: link.stream, state: effectiveState }];
      }));
    }
    function attach(pc: RTCPeerConnection) {
      const {mic, camera, screen} = tracks.current;
      const audio = mic ? local.current?.getAudioTracks()[0] : null;
      const video = screen ? share.current?.getVideoTracks()[0] : camera ? local.current?.getVideoTracks()[0] : null;
      for (const t of pc.getTransceivers()) {
        const kind = t.receiver?.track?.kind || t.sender?.track?.kind;
        const next = (kind === 'audio' ? audio : video) ?? null;
        if (next !== t.sender.track) void t.sender.replaceTrack(next).catch(() => {
          if (!disposed && pc.connectionState !== 'closed') setProblem('Device switch failed. Try turning the device off and on.');
        });
      }
    }
    refresh.current = () => links.forEach(l => attach(l.pc));

    async function syncPeer(p: Snapshot['peers'][number], relay?: RTCIceServer) {
      const initiator = device < p.device;
      const incoming = p.signal;
      let link = links.get(p.device);
      const connectedNow = link ? isPeerConnected(link.pc) : false;
      const unhealthyMs = link
        ? (connectedNow
          ? 0
          : Date.now() - (link.unhealthySince ?? link.born))
        : 0;
      if (link && !initiator && link.pc.connectionState === 'failed') {
        link.pc.close();
        links.delete(p.device);
        link = undefined;
      }
      if (link && initiator && (link.pc.connectionState === 'failed' ||
        (!connectedNow && unhealthyMs > 18000))) {
        link.pc.close();
        links.delete(p.device);
        link = undefined;
      }
      if (!initiator && incoming?.type === 'offer' && link?.id !== incoming.negotiation) {
        link?.pc.close();
        links.delete(p.device);
        link = undefined;
      }
      if (!link) {
        if (!initiator && incoming?.type !== 'offer') return;
        const pc = new RTCPeerConnection({ iceServers: [
          { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
          ...(relay ? [relay] : []),
        ] });
        const stream = new MediaStream();
        link = { pc, stream, id: initiator ? crypto.randomUUID() : incoming!.negotiation, born: Date.now(), unhealthySince: Date.now() };
        links.set(p.device, link);
        publish();
        pc.ontrack = ({ track }) => {
          stream.getTracks()
            .filter(t => t.kind === track.kind && t.readyState === 'ended')
            .forEach(t => stream.removeTrack(t));
          if (!stream.getTracks().some(t => t.id === track.id)) stream.addTrack(track);
          track.addEventListener?.('unmute', publish);
          publish();
        };
        pc.onconnectionstatechange = publish;
        pc.oniceconnectionstatechange = publish;
        if (initiator) {
          pc.addTransceiver('audio', { direction: 'sendrecv' });
          pc.addTransceiver('video', { direction: 'sendrecv' });
        } else {
          await pc.setRemoteDescription({type:'offer', sdp:incoming!.sdp});
          for (const t of pc.getTransceivers()) t.direction = 'sendrecv';
        }
        attach(pc);
        const type = initiator ? 'offer' : 'answer';
        const sdp = await describe(pc, type);
        link.signal = { to: p.device, negotiation: link.id, type, sdp };
      } else if (initiator && incoming?.type === 'answer' && incoming.negotiation === link.id &&
                 link.pc.signalingState === 'have-local-offer') {
        await link.pc.setRemoteDescription({type:'answer',sdp:incoming.sdp});
      }
      attach(link.pc);
    }
    async function poll() {
      try {
        const state = tracks.current;
        const signals = Array.from(links.values()).flatMap(l =>
          l.signal && !isPeerConnected(l.pc) ? [l.signal] : []);
        const res = await apiClient.post<Snapshot>('/api/study-rooms/' + encodeURIComponent(code) + '/media',
          {device, microphone:state.mic, camera:state.camera, screen:state.screen, signals},
          {signal:abort.signal, timeout:10000});
        if (disposed) return;
        roster = res?.data?.peers ?? [];
        for (const [key, link] of links) {
          if (!roster.some(p => p.device === key)) {
            link.pc.close();
            links.delete(key);
          }
        }
        await Promise.all(roster.map(p => syncPeer(p, res?.data?.relay).catch((err) => {
          console.warn('Room media peer sync error:', err);
          links.get(p.device)?.pc.close();
          links.delete(p.device);
        })));
        if (disposed) return;
        lastSuccess = Date.now();
        const waiting = Array.from(links.values()).some(l => !isPeerConnected(l.pc) && Date.now()-(l.unhealthySince ?? l.born) > 14000);
        setProblem(waiting ? 'Reconnecting media. This network may require a TURN relay. Chat is still available.' : '');
        publish();
      } catch {
        if (disposed) return;
        if (Date.now()-lastSuccess > 15000) {
          links.forEach(l=>l.pc.close());
          links.clear();
          publish();
        }
        setProblem('Media connection interrupted. Retrying automatically…');
      } finally {
        if (!disposed) {
          const hasPendingSignal = Array.from(links.values()).some(l => l.signal && !isPeerConnected(l.pc));
          const delay = hasPendingSignal
            ? 80
            : Array.from(links.values()).some(l => !isPeerConnected(l.pc))
              ? 700
              : roster.length > links.size
                ? 500
                : 2400;
          timer = setTimeout(poll, delay);
        }
      }
    }
    let notifiedLeave = false;
    const notifyLeave = () => {
      if (notifiedLeave || typeof fetch !== 'function') return;
      notifiedLeave = true;
      void fetch(`/api/study-rooms/${encodeURIComponent(code)}/media?device=${encodeURIComponent(device)}`, {
        method: 'DELETE',
        credentials: 'include',
        keepalive: true,
      }).catch(() => {});
    };
    window.addEventListener('pagehide', notifyLeave);
    void poll();
    return () => {
      disposed = true;
      window.removeEventListener('pagehide', notifyLeave);
      notifyLeave();
      abort.abort();
      clearTimeout(timer);
      refresh.current = () => {};
      links.forEach(l=>l.pc.close());
    };
  }, [code, local, share]);
  const syncMedia = useCallback(() => { refresh.current(); }, []);
  return { peers, problem, syncMedia };
}
