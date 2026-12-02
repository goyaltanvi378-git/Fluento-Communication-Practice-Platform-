import { useCallback, useEffect, useRef, useState } from 'react';
import { roomApi } from '../services';
import { emitAck, getSocket } from '../services/socket';

/**
 * Group-room real-time layer: Socket.IO (presence, turns, host controls) + WebRTC mesh audio.
 * Mesh = every participant keeps one RTCPeerConnection to every other participant (fine for ~2-8 people;
 * bandwidth grows with N*(N-1)). The new joiner always creates the offers, which avoids offer "glare".
 */
export default function useRoomCall({ code, onEvent }) {
  const [status, setStatus] = useState('idle'); // idle | connecting | connected | reconnecting | error | ended
  const [error, setError] = useState(null);
  const [micState, setMicState] = useState('unknown'); // unknown | granted | denied | unavailable
  const [muted, setMuted] = useState(false);
  const [peers, setPeers] = useState({}); // userId -> { name, username, profileImage, muted, conn }
  const [live, setLive] = useState({ live: false, startedAt: null, speakerId: null, turnStartedAt: null, speakingSeconds: {} });
  const [isHost, setIsHost] = useState(false);
  const [hostId, setHostId] = useState(null);
  const [turnTick, setTurnTick] = useState(0);

  const pcs = useRef(new Map()); // userId -> RTCPeerConnection
  const audios = useRef(new Map()); // userId -> HTMLAudioElement
  const pendingIce = useRef(new Map());
  const localStream = useRef(null);
  const iceServers = useRef([{ urls: 'stun:stun.l.google.com:19302' }]);
  const joined = useRef(false);
  const mutedRef = useRef(false);
  const eventRef = useRef(onEvent);
  eventRef.current = onEvent;
  const emit = (type, payload) => eventRef.current && eventRef.current(type, payload);

  const setPeerConn = (id, conn) => setPeers((p) => (p[id] ? { ...p, [id]: { ...p[id], conn } } : p));

  const closePeer = useCallback((id) => {
    const pc = pcs.current.get(id);
    if (pc) { pc.onicecandidate = null; pc.ontrack = null; pc.onconnectionstatechange = null; try { pc.close(); } catch { /* noop */ } }
    pcs.current.delete(id);
    pendingIce.current.delete(id);
    const a = audios.current.get(id);
    if (a) { a.pause(); a.srcObject = null; }
    audios.current.delete(id);
  }, []);

  const createPeer = useCallback((id) => {
    closePeer(id);
    const pc = new RTCPeerConnection({ iceServers: iceServers.current });
    pcs.current.set(id, pc);
    if (localStream.current) localStream.current.getTracks().forEach((t) => pc.addTrack(t, localStream.current));
    else pc.addTransceiver('audio', { direction: 'recvonly' }); // listen-only when there is no microphone
    pc.onicecandidate = (e) => { if (e.candidate) getSocket().emit('webrtc:ice', { to: id, candidate: e.candidate }); };
    pc.ontrack = (e) => {
      let a = audios.current.get(id);
      if (!a) { a = new Audio(); a.autoplay = true; audios.current.set(id, a); }
      a.srcObject = e.streams[0] || new MediaStream([e.track]);
      a.play().catch(() => emit('autoplay-blocked', { id }));
    };
    pc.onconnectionstatechange = () => {
      setPeerConn(id, pc.connectionState);
      if (pc.connectionState === 'failed') emit('peer-failed', { id });
    };
    return pc;
  }, [closePeer]);

  const flushIce = useCallback(async (id) => {
    const pc = pcs.current.get(id);
    const list = pendingIce.current.get(id) || [];
    pendingIce.current.delete(id);
    for (const c of list) { try { await pc.addIceCandidate(c); } catch { /* stale candidate */ } }
  }, []);

  const callPeer = useCallback(async (id, iceRestart = false) => {
    const pc = pcs.current.get(id) || createPeer(id);
    const offer = await pc.createOffer({ iceRestart });
    await pc.setLocalDescription(offer);
    getSocket().emit('webrtc:offer', { to: id, sdp: pc.localDescription });
  }, [createPeer]);

  const attachLocalMic = useCallback(async () => {
    if (localStream.current) return 'granted';
    if (!navigator.mediaDevices?.getUserMedia) { setMicState('unavailable'); return 'unavailable'; }
    try {
      localStream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      localStream.current.getAudioTracks().forEach((t) => { t.enabled = !mutedRef.current; });
      setMicState('granted');
      return 'granted';
    } catch (err) {
      setMicState(err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied' : 'unavailable');
      return 'denied';
    }
  }, []);

  const doJoin = useCallback(async (isRejoin = false) => {
    const res = await emitAck('room:join', { code });
    setIsHost(res.isHost);
    setHostId(res.room.hostId);
    setLive(res.state);
    const map = {};
    res.peers.forEach((p) => { map[p.userId] = { ...p, conn: 'new' }; });
    setPeers(map);
    // clean any stale connections (important after a reconnect), then call everyone already in the room
    [...pcs.current.keys()].forEach((id) => { if (!map[id]) closePeer(id); });
    for (const p of res.peers) {
      // eslint-disable-next-line no-await-in-loop
      createPeer(p.userId);
      await callPeer(p.userId).catch(() => emit('peer-failed', { id: p.userId }));
    }
    setStatus('connected');
    if (isRejoin) emit('reconnected', {});
    return res;
  }, [code, callPeer, closePeer, createPeer]);

  const join = useCallback(async () => {
    setStatus('connecting');
    setError(null);
    try {
      const [cfg] = await Promise.all([roomApi.iceConfig().catch(() => null), attachLocalMic()]);
      if (cfg?.iceServers) iceServers.current = cfg.iceServers;
      joined.current = true;
      await doJoin(false);
    } catch (err) {
      joined.current = false;
      setStatus('error');
      setError(err.message || 'Could not connect to the room');
    }
  }, [attachLocalMic, doJoin]);

  // ----- socket listeners -----
  useEffect(() => {
    if (!code) return undefined;
    const s = getSocket();
    const on = (ev, fn) => { s.on(ev, fn); return () => s.off(ev, fn); };
    const offs = [
      on('room:user-joined', (p) => {
        if (p.reconnect) closePeer(p.userId);
        setPeers((prev) => ({ ...prev, [p.userId]: { userId: p.userId, name: p.name, username: p.username, profileImage: p.profileImage, muted: p.muted, conn: 'new' } }));
        emit('user-joined', p);
      }),
      on('room:user-left', (p) => {
        closePeer(p.userId);
        setPeers((prev) => { const n = { ...prev }; delete n[p.userId]; return n; });
        emit('user-left', p);
      }),
      on('webrtc:offer', async ({ from, sdp }) => {
        try {
          const pc = createPeer(from);
          await pc.setRemoteDescription(sdp);
          await flushIce(from);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          s.emit('webrtc:answer', { to: from, sdp: pc.localDescription });
        } catch { emit('peer-failed', { id: from }); }
      }),
      on('webrtc:answer', async ({ from, sdp }) => {
        const pc = pcs.current.get(from);
        if (!pc) return;
        try { await pc.setRemoteDescription(sdp); await flushIce(from); } catch { emit('peer-failed', { id: from }); }
      }),
      on('webrtc:ice', async ({ from, candidate }) => {
        const pc = pcs.current.get(from);
        if (pc && pc.remoteDescription) { try { await pc.addIceCandidate(candidate); } catch { /* ignore */ } }
        else { const l = pendingIce.current.get(from) || []; l.push(candidate); pendingIce.current.set(from, l); }
      }),
      on('room:peer-muted', ({ userId, muted: m }) => setPeers((p) => (p[userId] ? { ...p, [userId]: { ...p[userId], muted: m } } : p))),
      on('room:started', (st) => { setLive(st); emit('started', st); }),
      on('room:turn', (t) => { setLive((l) => ({ ...l, speakerId: t.speakerId, turnStartedAt: t.turnStartedAt || null, speakingSeconds: t.speakingSeconds || l.speakingSeconds })); emit('turn', t); }),
      on('room:hand', (h) => emit('hand', h)),
      on('room:force-mute', () => { setMute(true); emit('force-muted', {}); }),
      on('room:kicked', (k) => { cleanup(); setStatus('ended'); emit('kicked', k); }),
      on('room:ended', (summary) => { cleanup(); setStatus('ended'); emit('ended', summary); }),
      on('room:members-changed', (d) => { if (d.hostId) setHostId(d.hostId); emit('members-changed', d); }),
      on('disconnect', () => { if (joined.current) { setStatus('reconnecting'); emit('disconnected', {}); } }),
      on('connect', () => { if (joined.current) doJoin(true).catch((e) => { setStatus('error'); setError(e.message); }); }),
    ];
    return () => offs.forEach((off) => off());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, closePeer, createPeer, flushIce, doJoin]);

  // re-render once per second while a turn is running so the speaker's timer ticks
  useEffect(() => {
    if (!live.speakerId) return undefined;
    const id = setInterval(() => setTurnTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [live.speakerId]);

  const cleanup = useCallback(() => {
    joined.current = false;
    [...pcs.current.keys()].forEach(closePeer);
    if (localStream.current) { localStream.current.getTracks().forEach((t) => t.stop()); localStream.current = null; }
  }, [closePeer]);

  const leave = useCallback(() => {
    try { getSocket().emit('room:leave'); } catch { /* noop */ }
    cleanup();
    setStatus('idle');
    setPeers({});
  }, [cleanup]);

  useEffect(() => () => { try { getSocket().emit('room:leave'); } catch { /* noop */ } cleanup(); }, [cleanup]);

  function setMute(next) {
    mutedRef.current = next;
    setMuted(next);
    if (localStream.current) localStream.current.getAudioTracks().forEach((t) => { t.enabled = !next; });
    try { getSocket().emit('room:mute', { muted: next }); } catch { /* noop */ }
  }
  const toggleMute = useCallback(() => setMute(!mutedRef.current), []); // eslint-disable-line react-hooks/exhaustive-deps

  const retryMic = useCallback(async () => {
    localStream.current = null;
    const r = await attachLocalMic();
    if (r === 'granted') {
      // renegotiate so peers receive our new audio track
      for (const id of [...pcs.current.keys()]) { closePeer(id); createPeer(id); await callPeer(id).catch(() => {}); } // eslint-disable-line no-await-in-loop
    }
    return r;
  }, [attachLocalMic, closePeer, createPeer, callPeer]);

  const host = {
    start: () => emitAck('room:start', {}),
    nextTurn: (userId) => emitAck('room:next-turn', { userId }),
    mutePeer: (userId) => emitAck('room:mute-peer', { userId }),
    kick: (userId) => emitAck('room:kick', { userId }),
    end: () => emitAck('room:end', {}),
  };

  return { status, error, micState, muted, peers, live, isHost, hostId, join, leave, toggleMute, retryMic, raiseHand: () => getSocket().emit('room:raise-hand'), host, turnTick };
}
