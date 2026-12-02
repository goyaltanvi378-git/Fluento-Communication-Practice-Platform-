import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Clock, DoorOpen, Globe, Hand, Link2, Loader2, Lock, LogIn, Mic, MicOff, Play, Plus, RefreshCw, Search, SkipForward, UserPlus, UserX, Users, VolumeX, Wifi, WifiOff } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import Tabs from '../components/ui/Tabs';
import InviteModal from '../components/InviteModal';
import { Avatar, EmptyState, Modal, PageHeader } from '../components/ui/Misc';
import { ErrorState, LoadingBlock, Notice } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import useRoomCall from '../hooks/useRoomCall';
import { roomApi } from '../services';
import { assetUrl, errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { copyText, formatTime, inviteLink } from '../utils/helpers';

const TOPICS = [
  'Describe your perfect weekend.', 'Which technology will change the world in five years?', 'What is the hardest part of student life?',
  'Practise answering: "Tell me about yourself".', 'Talk about a book or movie you loved.', 'How do you stay motivated to learn English?',
];

const connLabel = { new: 'connecting', connecting: 'connecting', connected: 'voice connected', disconnected: 'unstable', failed: 'connection failed', closed: 'closed' };

function LiveRoom({ initialRoom, onLeave }) {
  const { user } = useAuth();
  const toast = useToast();
  const [room, setRoom] = useState(initialRoom);
  const [now, setNow] = useState(Date.now());
  const [inviteOpen, setInviteOpen] = useState(false);
  const [summary, setSummary] = useState(null);
  const leftRef = useRef(false);

  const refreshRoom = useCallback(async () => {
    try { const { room: r } = await roomApi.get(initialRoom.code); setRoom(r); } catch { /* ignore */ }
  }, [initialRoom.code]);

  const onEvent = useCallback((type, p) => {
    if (type === 'user-joined') { toast.info(`${p.name} ${p.reconnect ? 'reconnected' : 'joined the room'}`); refreshRoom(); }
    else if (type === 'user-left') toast.info(`${p.name || 'A participant'} ${p.reason === 'removed' ? 'was removed' : 'left'}`);
    else if (type === 'started') toast.success('The host started the session.');
    else if (type === 'turn' && p.speakerId === user.id) toast.info("It's your turn to speak!");
    else if (type === 'hand') toast.info(`${p.name} raised a hand`);
    else if (type === 'force-muted') toast.info('The host muted your microphone.');
    else if (type === 'kicked') { toast.error(`You were removed from "${p.roomName}".`); onLeave(); }
    else if (type === 'ended') setSummary(p);
    else if (type === 'reconnected') toast.success('Reconnected to the room.');
    else if (type === 'disconnected') toast.error('Connection lost. Trying to reconnect...');
    else if (type === 'peer-failed') toast.error('Voice connection to a participant failed. They may be behind a strict firewall (a TURN server may be required).');
    else if (type === 'autoplay-blocked') toast.info('Click anywhere on the page to enable room audio.');
    else if (type === 'members-changed') refreshRoom();
  }, [toast, user.id, onLeave, refreshRoom]);

  const call = useRoomCall({ code: room.code, onEvent });
  const { status, error, micState, muted, peers, live, isHost, hostId } = call;

  useEffect(() => {
    if (!live.live) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [live.live]);

  const people = room.participants.map((p) => ({ ...p, isMe: p.id === user.id }));
  if (!people.some((p) => p.isMe)) people.unshift({ id: user.id, name: user.name, profileImage: user.profileImage, isMe: true });
  const elapsed = live.live && live.startedAt ? Math.max(0, Math.floor((now - live.startedAt) / 1000)) : 0;
  const spoken = (id) => (live.speakingSeconds[id] || 0) + (live.speakerId === id && live.turnStartedAt ? Math.max(0, Math.floor((now - live.turnStartedAt) / 1000)) : 0);
  const speaker = people.find((p) => p.id === live.speakerId);
  const link = inviteLink(room.code);

  const doLeave = async () => {
    if (leftRef.current) return;
    leftRef.current = true;
    call.leave();
    try { await roomApi.leave(room.code); } catch { /* already left */ }
    onLeave();
  };

  const run = async (fn, okMsg) => {
    try { await fn(); if (okMsg) toast.success(okMsg); } catch (e) { toast.error(errorMessage(e)); }
  };

  if (summary) {
    return (
      <GlassCard className="center col" style={{ alignItems: 'center', maxWidth: 560, margin: '0 auto' }}>
        <div className="icon-bubble"><Users size={24} /></div>
        <h2>Session finished</h2>
        <p className="muted small">Duration {formatTime(summary.durationSeconds)}{summary.rewarded ? ' - XP awarded to everyone who took part.' : ' - sessions under one minute do not earn XP.'}</p>
        <div className="col gap-s" style={{ width: '100%' }}>{people.map((p) => <div key={p.id} className="list-item"><Avatar name={p.name} src={assetUrl(p.profileImage)} size="sm" /><div className="grow bold small">{p.name}</div><span className="badge">{formatTime(summary.speakingSeconds?.[p.id] || 0)} spoken</span></div>)}</div>
        <button type="button" className="btn btn-primary" onClick={onLeave}>Back to rooms</button>
      </GlassCard>
    );
  }

  return (
    <div className="col" style={{ gap: '1.25rem' }}>
      <PageHeader badge="Speak Together" title={room.name} subtitle={`Room code ${room.code}`}>
        <span className={`badge ${room.type === 'private' ? 'warn' : 'success'}`}>{room.type === 'private' ? <Lock size={12} /> : <Globe size={12} />} {room.type}</span>
        <button type="button" className="btn btn-sm" onClick={async () => { const ok = await copyText(link); if (ok) toast.success('Invitation link copied!'); else toast.error('Could not copy the link.'); }}><Link2 size={15} /> Copy invite link</button>
        <button type="button" className="btn btn-sm" onClick={() => setInviteOpen(true)}><UserPlus size={15} /> Invite friends</button>
      </PageHeader>

      {status === 'idle' && (
        <GlassCard className="center col" style={{ alignItems: 'center' }}>
          <div className="icon-bubble"><Mic size={22} /></div>
          <h3>Join the voice room</h3>
          <p className="muted small" style={{ maxWidth: 480 }}>Fluento will ask for microphone permission and connect you directly to the other participants (peer-to-peer WebRTC). If you deny the microphone you can still listen.</p>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary btn-lg" onClick={call.join}><Mic size={18} /> Enable mic &amp; join</button>
            <button type="button" className="btn btn-lg" onClick={doLeave}><DoorOpen size={18} /> Leave room</button>
          </div>
        </GlassCard>
      )}
      {status === 'connecting' && <LoadingBlock text="Connecting to the room..." />}
      {status === 'error' && <ErrorState message={error} onRetry={call.join} />}
      {status === 'reconnecting' && <Notice><WifiOff size={14} /> Connection lost - reconnecting automatically...</Notice>}
      {(status === 'connected' || status === 'reconnecting') && micState === 'denied' && <Notice>Microphone permission was denied, so you are in <b>listen-only</b> mode. Allow the microphone in your browser address bar, then <button type="button" className="btn btn-sm" onClick={() => call.retryMic().then((r) => r === 'granted' && toast.success('Microphone enabled!'))}>Try again</button></Notice>}
      {(status === 'connected' || status === 'reconnecting') && micState === 'unavailable' && <Notice>No microphone is available, so you are in listen-only mode.</Notice>}

      {(status === 'connected' || status === 'reconnecting') && (
        <>
          <div className="grid g-main">
            <GlassCard>
              <div className="xs muted bold" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}>Discussion topic</div>
              <h2 style={{ fontSize: 'clamp(1.2rem, 2.6vw, 1.7rem)', margin: '.5rem 0 1.2rem' }}>{room.topic}</h2>
              <div className="row wrap">
                <div className="stat-value" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatTime(elapsed)}</div>
                <span className="muted small">conversation time</span>
                <div className="grow" />
                <button type="button" className={`btn ${muted ? 'btn-danger' : ''}`} onClick={call.toggleMute} disabled={micState !== 'granted'} aria-pressed={muted}>{muted ? <MicOff size={16} /> : <Mic size={16} />} {muted ? 'Unmute' : 'Mute'}</button>
                {!isHost && <button type="button" className="btn" onClick={() => { call.raiseHand(); toast.info('You raised your hand.'); }}><Hand size={16} /> Raise hand</button>}
                {isHost && !live.live && <button type="button" className="btn btn-primary" onClick={() => run(call.host.start)}><Play size={16} /> Start session</button>}
                {isHost && live.live && <button type="button" className="btn btn-danger" onClick={() => { if (window.confirm('End the session for everyone?')) run(call.host.end); }}>End session</button>}
                <button type="button" className="btn" onClick={doLeave}><DoorOpen size={16} /> Leave</button>
              </div>
            </GlassCard>

            <GlassCard>
              <div className="card-title"><Mic size={18} /> Speaking turn</div>
              {speaker ? (
                <div className="col" style={{ alignItems: 'flex-start' }}>
                  <div className="row"><Avatar name={speaker.name} src={assetUrl(speaker.profileImage)} size="lg" /><div><div className="bold">{speaker.isMe ? "It's your turn!" : speaker.name}</div><div className="xs muted">is speaking &middot; {formatTime(live.turnStartedAt ? (now - live.turnStartedAt) / 1000 : 0)}</div></div></div>
                </div>
              ) : <p className="muted small">{live.live ? (isHost ? 'Pick who speaks next with "Give turn" or "Next speaker".' : 'Waiting for the host to give someone the turn.') : isHost ? 'Press "Start session" when everyone has joined.' : 'Waiting for the host to start the session.'}</p>}
              {isHost && live.live && <button type="button" className="btn btn-sm mt-2" onClick={() => run(() => call.host.nextTurn())}><SkipForward size={14} /> Next speaker</button>}
            </GlassCard>
          </div>

          <GlassCard>
            <div className="card-title"><Users size={18} /> Participants ({people.length}/{room.maxParticipants})</div>
            <div className="grid g-auto">
              {people.map((p) => {
                const peer = peers[p.id];
                const online = p.isMe || Boolean(peer);
                const speaking = live.speakerId === p.id;
                const pMuted = p.isMe ? muted : peer?.muted;
                return (
                  <motion.div key={p.id} layout className={`glass tight ${speaking ? 'speaker-ring' : ''}`}>
                    <div className="row">
                      <Avatar name={p.name} src={assetUrl(p.profileImage)} online={online} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <div className="bold small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}{p.isMe && ' (You)'}{p.id === hostId && ' 👑'}</div>
                        <div className="xs muted">{online ? (p.isMe ? 'Connected' : (connLabel[peer?.conn] || 'connecting')) : 'Offline'} &middot; {formatTime(spoken(p.id))} spoken</div>
                      </div>
                      {speaking && <span className="bars"><i /><i /><i /><i /></span>}
                      {online && pMuted && <MicOff size={15} color="var(--muted)" aria-label="Muted" />}
                      {online && !pMuted && !p.isMe && peer?.conn === 'connected' && <Wifi size={15} color="var(--success)" aria-label="Connected" />}
                    </div>
                    {isHost && !p.isMe && online && (
                      <div className="row gap-s mt-1">
                        <button type="button" className="btn btn-sm grow" onClick={() => run(() => call.host.nextTurn(p.id))} disabled={!live.live}>Give turn</button>
                        <button type="button" className="btn btn-sm btn-icon" onClick={() => run(() => call.host.mutePeer(p.id), `${p.name} muted`)} aria-label={`Mute ${p.name}`}><VolumeX size={14} /></button>
                        <button type="button" className="btn btn-sm btn-icon" onClick={() => { if (window.confirm(`Remove ${p.name} from the room?`)) run(() => call.host.kick(p.id), `${p.name} removed`); }} aria-label={`Remove ${p.name}`}><UserX size={14} /></button>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
            <p className="xs muted mt-2">Audio is peer-to-peer (WebRTC mesh): ideal for small groups of up to about 6-8 people. On strict networks a TURN server may be needed.</p>
          </GlassCard>
        </>
      )}

      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} link={link} title="Invite friends to this room" onInvite={(ids) => roomApi.invite(room.code, ids)} />
    </div>
  );
}

export default function Rooms() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => roomApi.list(), []);
  const [tab, setTab] = useState(params.get('code') ? 'join' : 'discover');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [active, setActive] = useState(null);
  const [code, setCode] = useState((params.get('code') || '').toUpperCase());
  const [form, setForm] = useState({ name: '', topic: TOPICS[0], type: 'public', maxParticipants: 6 });
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const autoJoined = useRef(false);

  const enter = (room) => { setActive(room); setParams({}, { replace: true }); };

  const joinByCode = useCallback(async (c) => {
    setBusy(true);
    try {
      const { room } = await roomApi.join(c.trim().toUpperCase());
      toast.success(`Joined "${room.name}"`);
      enter(room);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = params.get('code');
    if (c && !autoJoined.current) { autoJoined.current = true; joinByCode(c); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 3) { setFormError('Room name must be at least 3 characters.'); return; }
    setFormError('');
    setBusy(true);
    try {
      const { room } = await roomApi.create({ ...form, name: form.name.trim() });
      toast.success(`Room created! Code: ${room.code}`);
      setForm({ name: '', topic: TOPICS[0], type: 'public', maxParticipants: 6 });
      enter(room);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (active) return <LiveRoom initialRoom={active} onLeave={() => { setActive(null); reload(); }} />;

  const rooms = (data?.rooms || []).filter((r) => (filter === 'all' || r.type === filter) && `${r.name} ${r.topic}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="Speak Together" title="Group Rooms" subtitle="Practise real conversations with other learners - live voice, powered by WebRTC.">
        <Tabs id="rooms" value={tab} onChange={setTab} tabs={[{ value: 'discover', label: 'Discover' }, { value: 'create', label: 'Create room' }, { value: 'join', label: 'Join with code' }]} />
      </PageHeader>

      {tab === 'discover' && (
        <>
          <div className="row wrap">
            <div className="input-wrap grow" style={{ minWidth: 220 }}>
              <input className="input" placeholder="Search rooms or topics..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search rooms" />
              <span className="eye" style={{ pointerEvents: 'none' }}><Search size={18} /></span>
            </div>
            <div className="chips">{['all', 'public', 'private'].map((f) => <button key={f} type="button" className={`chip ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)} style={{ textTransform: 'capitalize' }}>{f}</button>)}</div>
            <button type="button" className="btn btn-sm" onClick={reload}><RefreshCw size={14} /> Refresh</button>
          </div>
          {loading && !data ? <LoadingBlock text="Loading rooms..." /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : rooms.length === 0 ? (
            <GlassCard><EmptyState icon={Users} title="No rooms found" text="Be the first - create a room and invite your friends." /></GlassCard>
          ) : (
            <div className="grid g-auto-lg">
              {rooms.map((r, i) => (
                <GlassCard key={r.id} hover delay={i * 0.04}>
                  <div className="row between">
                    <span className={`badge ${r.status === 'live' ? 'success' : ''}`}>{r.status === 'live' ? 'Live now' : 'Waiting'}</span>
                    <span className={`badge ${r.type === 'private' ? 'warn' : 'success'}`}>{r.type === 'private' ? <Lock size={11} /> : <Globe size={11} />} {r.type}</span>
                  </div>
                  <h3 style={{ fontSize: '1.15rem', margin: '.9rem 0 .4rem' }}>{r.name}</h3>
                  <p className="muted small" style={{ minHeight: 42 }}>{r.topic}</p>
                  <div className="row between mt-2">
                    <div className="row gap-s">
                      <div style={{ display: 'flex' }}>{r.participants.slice(0, 4).map((p, k) => <span key={p.id} style={{ marginLeft: k ? -10 : 0 }}><Avatar name={p.name || '?'} src={assetUrl(p.profileImage)} size="sm" /></span>)}</div>
                      <span className="xs muted">{r.participants.length}/{r.maxParticipants}</span>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => joinByCode(r.code)}><LogIn size={14} /> {r.isMember ? 'Enter' : 'Join'}</button>
                  </div>
                </GlassCard>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'create' && (
        <GlassCard style={{ maxWidth: 620 }}>
          <form className="col" onSubmit={create} noValidate>
            <div className="field"><label htmlFor="rn">Room name</label><input id="rn" className={`input ${formError ? 'error' : ''}`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Weekend Chit-Chat" />{formError && <span className="err">{formError}</span>}</div>
            <div className="field"><label htmlFor="rt">Discussion topic</label><select id="rt" className="select" value={TOPICS.includes(form.topic) ? form.topic : '__custom'} onChange={(e) => setForm({ ...form, topic: e.target.value === '__custom' ? '' : e.target.value })}>{TOPICS.map((t) => <option key={t}>{t}</option>)}<option value="__custom">Write my own...</option></select>
              {!TOPICS.includes(form.topic) && <input className="input" placeholder="Type your topic" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />}</div>
            <div className="grid g-2">
              <div className="field"><label>Privacy</label><div className="chips">{['public', 'private'].map((p) => <button key={p} type="button" className={`chip ${form.type === p ? 'active' : ''}`} onClick={() => setForm({ ...form, type: p })} style={{ textTransform: 'capitalize' }}>{p}</button>)}</div></div>
              <div className="field"><label htmlFor="rm">Max participants</label><select id="rm" className="select" value={form.maxParticipants} onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })}>{[2, 3, 4, 6, 8].map((n) => <option key={n}>{n}</option>)}</select></div>
            </div>
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={18} />} Create room</button>
          </form>
        </GlassCard>
      )}

      {tab === 'join' && (
        <GlassCard style={{ maxWidth: 520 }}>
          <form className="col" onSubmit={(e) => { e.preventDefault(); joinByCode(code); }}>
            <div className="field"><label htmlFor="rc">Room code</label><input id="rc" className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. K7M2QX" maxLength={12} style={{ letterSpacing: '.2em', fontWeight: 700 }} /></div>
            <button type="submit" className="btn btn-primary btn-lg" disabled={!code.trim() || busy}>{busy ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <LogIn size={18} />} Join room</button>
            <p className="xs muted"><Clock size={12} /> Ask the host for the 6-character code or open their invite link.</p>
          </form>
        </GlassCard>
      )}
    </div>
  );
}
