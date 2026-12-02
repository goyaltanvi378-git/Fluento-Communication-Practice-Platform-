import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Gavel, History, Loader2, Play, Scale, Send, Shuffle, Swords, Timer, Trophy, UserPlus } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import InviteModal from '../components/InviteModal';
import { Avatar, EmptyState, PageHeader } from '../components/ui/Misc';
import { ErrorState, LoadingBlock, Notice } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import { debateApi } from '../services';
import { assetUrl, errorMessage } from '../services/api';
import { connectSocket, emitAck, getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { debateCategories } from '../data/constants';
import { formatTime } from '../utils/helpers';

const criteria = [['relevance', 'Relevance'], ['clarity', 'Clarity'], ['grammar', 'Grammar'], ['reasoning', 'Reasoning']];
const PREP_SECONDS = 45;

function Evaluation({ debate, meId }) {
  const ev = debate.evaluation;
  const mine = debate.participants.find((p) => p.id === meId)?.side;
  if (!ev) return <Notice>No AI evaluation was produced for this debate (the AI service is not configured on the server).</Notice>;
  const winnerLabel = ev.winner === 'draw' ? 'It was a draw' : ev.winner === mine ? 'You won this debate!' : 'The other side took this one';
  return (
    <div className="col" style={{ gap: '1.25rem' }}>
      {ev.meta?.isDemo && <Notice tone="danger"><b>DEMO MODE</b> - this verdict is placeholder data, not a real evaluation.</Notice>}
      <GlassCard className="center">
        <div className="icon-bubble" style={{ margin: '0 auto 1rem', width: 64, height: 64 }}><Gavel size={30} /></div>
        <span className="badge">AI Judge verdict</span>
        <h2 style={{ margin: '.8rem 0', fontSize: 'clamp(1.5rem, 4vw, 2.3rem)' }}><span className="grad-text">{winnerLabel}</span></h2>
        <p className="muted">{ev.summary}</p>
      </GlassCard>
      <div className="grid g-2">
        {['for', 'against'].map((side) => ev[side] && (
          <GlassCard key={side}>
            <div className="card-title"><Scale size={18} /> {side.toUpperCase()} {mine === side && '(you)'}</div>
            <div className="col">{criteria.map(([k, label]) => (
              <div key={k}><div className="row between small"><span className="bold">{label}</span><span className="muted">{ev[side][k]}</span></div><div className="progress" style={{ marginTop: '.3rem' }}><div style={{ width: `${ev[side][k]}%` }} /></div></div>
            ))}</div>
            {ev[side].feedback && <p className="small muted mt-2">{ev[side].feedback}</p>}
          </GlassCard>
        ))}
      </div>
      {ev.tips?.length > 0 && <GlassCard><div className="card-title"><Trophy size={18} /> Tips to improve</div><ul className="price-list" style={{ margin: 0 }}>{ev.tips.map((t) => <li key={t}>{t}</li>)}</ul></GlassCard>}
    </div>
  );
}

function ArenaView({ initial, onExit }) {
  const { user } = useAuth();
  const toast = useToast();
  const [debate, setDebate] = useState(initial);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [now, setNow] = useState(Date.now());
  const turnStart = useRef(Date.now());
  const me = debate.participants.find((p) => p.id === user.id);
  const opp = debate.participants.find((p) => p.id !== user.id);

  // real-time updates over Socket.IO
  useEffect(() => {
    const s = connectSocket();
    const join = () => emitAck('debate:join', { id: debate.id }).catch(() => {});
    if (s.connected) join(); else s.once('connect', join);
    const onUpdate = ({ debate: d }) => setDebate(d);
    const onArg = ({ argument }) => setDebate((d) => (d.arguments.some((a) => a.id === argument.id) ? d : { ...d, arguments: [...d.arguments, argument] }));
    const onStarted = ({ debate: d }) => { setDebate(d); toast.info('The debate has started!'); };
    const onEnded = ({ debate: d }) => { setDebate(d); toast.info('The debate has ended.'); };
    s.on('debate:updated', onUpdate); s.on('debate:argument', onArg); s.on('debate:started', onStarted); s.on('debate:ended', onEnded);
    s.on('connect', join);
    return () => { s.off('debate:updated', onUpdate); s.off('debate:argument', onArg); s.off('debate:started', onStarted); s.off('debate:ended', onEnded); s.off('connect', join); s.emit('debate:leave', { id: debate.id }); };
  }, [debate.id, toast]);

  useEffect(() => {
    if (debate.status !== 'live') return undefined;
    turnStart.current = Date.now();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [debate.status]);

  const act = async (key, fn, okMsg) => {
    setBusy(key);
    try { const r = await fn(); if (r?.debate) setDebate(r.debate); if (okMsg) toast.success(okMsg); return r; } catch (e) { toast.error(errorMessage(e)); return null; } finally { setBusy(''); }
  };

  const send = async () => {
    const elapsed = Math.round((Date.now() - turnStart.current) / 1000);
    const r = await act('arg', () => debateApi.argue(debate.id, { text: text.trim(), durationSeconds: Math.min(900, elapsed) }), 'Argument submitted.');
    if (r) { setText(''); turnStart.current = Date.now(); }
  };

  const startedAgo = debate.status === 'live' && debate.createdAt ? Math.max(0, Math.floor((now - turnStart.current) / 1000)) : 0;
  const myArgs = debate.arguments.filter((a) => a.userId === user.id).length;

  if (debate.status === 'ended') {
    return (
      <div className="col" style={{ gap: '1.25rem' }}>
        <PageHeader badge="Debate Arena" title={debate.topic} subtitle="Debate finished" />
        <Evaluation debate={debate} meId={user.id} />
        <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={onExit}>Back to arena</button>
      </div>
    );
  }

  return (
    <div className="col" style={{ gap: '1.25rem' }}>
      <PageHeader badge="Debate Arena" title={debate.topic} subtitle={debate.status === 'waiting' ? 'Waiting for the debate to start' : 'Debate in progress'}>
        <button type="button" className="btn btn-sm" onClick={() => setInviteOpen(true)}><UserPlus size={15} /> Invite friends</button>
        <button type="button" className="btn btn-sm" onClick={onExit}>Leave view</button>
      </PageHeader>

      <div className="grid g-2">
        {[me, opp].map((p, i) => (
          <GlassCard key={p?.id || `empty${i}`} style={{ ['--side']: p?.side === 'for' ? '#22c55e' : '#f0525b' }}>
            {p ? (
              <div className="row"><Avatar name={p.name} src={assetUrl(p.profileImage)} size="lg" /><div className="grow"><div className="bold">{p.name}{p.id === user.id && ' (You)'}</div><span className={`badge ${p.side === 'for' ? 'success' : 'danger'}`}>{p.side.toUpperCase()}</span></div><span className="xs muted">{formatTime(p.speakingSeconds)}</span></div>
            ) : <div className="center muted small" style={{ padding: '1rem' }}>Waiting for an opponent to join...<br />Share an invite or start solo - the AI judge will evaluate your arguments.</div>}
          </GlassCard>
        ))}
      </div>

      {debate.status === 'waiting' && (
        <GlassCard className="center col" style={{ alignItems: 'center' }}>
          <Timer size={26} color="var(--primary)" />
          <p className="muted small" style={{ maxWidth: 460 }}>Use this time to prepare your key points. {debate.isHost ? 'Start whenever you and your opponent are ready.' : 'The host will start the debate.'}</p>
          {debate.isHost && <button type="button" className="btn btn-primary btn-lg" onClick={() => act('start', () => debateApi.start(debate.id))} disabled={busy === 'start'}>{busy === 'start' ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Play size={18} />} Start debate</button>}
        </GlassCard>
      )}

      {debate.status === 'live' && (
        <GlassCard>
          <div className="row between wrap"><div className="card-title" style={{ margin: 0 }}><Swords size={18} /> Your argument ({me?.side?.toUpperCase()})</div><span className="badge"><Timer size={12} /> {formatTime(startedAgo)} on this argument</span></div>
          <textarea className="textarea mt-2" placeholder="Type (or dictate) your argument. State your claim, give a reason and an example..." value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} aria-label="Your argument" />
          <div className="row between wrap mt-1">
            <span className="xs muted">{text.length}/4000</span>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={send} disabled={text.trim().length < 5 || busy === 'arg'}>{busy === 'arg' ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />} Submit argument</button>
              <button type="button" className="btn btn-danger" onClick={() => act('end', () => debateApi.end(debate.id), 'Debate ended.')} disabled={debate.arguments.length === 0 || busy === 'end'}>{busy === 'end' ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Gavel size={16} />} {busy === 'end' ? 'AI judging...' : 'End & get verdict'}</button>
            </div>
          </div>
          {debate.arguments.length > 0 && myArgs === 0 && <p className="xs muted mt-1">Your opponent has spoken - it is your turn.</p>}
        </GlassCard>
      )}

      {debate.arguments.length > 0 && (
        <GlassCard>
          <div className="card-title"><Scale size={18} /> Arguments</div>
          <div className="col">
            {debate.arguments.map((a) => (
              <motion.div key={a.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="list-item" style={{ alignItems: 'flex-start' }}>
                <span className={`badge ${a.side === 'for' ? 'success' : 'danger'}`}>{a.side.toUpperCase()}</span>
                <div className="grow"><div className="xs muted">{a.userId === user.id ? 'You' : opp?.name || 'Opponent'} &middot; {new Date(a.createdAt).toLocaleTimeString()}</div><div className="small" style={{ whiteSpace: 'pre-wrap' }}>{a.text}</div></div>
              </motion.div>
            ))}
          </div>
        </GlassCard>
      )}
      <InviteModal open={inviteOpen} onClose={() => setInviteOpen(false)} link={`${window.location.origin}/app/debate?join=${debate.id}`} title="Invite friends to debate" onInvite={(ids) => debateApi.invite(debate.id, ids)} />
    </div>
  );
}

export default function Debate() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const history = useAsync(() => debateApi.history(), []);
  const open = useAsync(() => debateApi.open(), []);
  const [category, setCategory] = useState('All');
  const [topic, setTopic] = useState(null);
  const [topicError, setTopicError] = useState('');
  const [side, setSide] = useState('for');
  const [busy, setBusy] = useState('');
  const [active, setActive] = useState(null);

  const loadTopic = useCallback(async (cat) => {
    setTopicError('');
    try { const { topic: t } = await debateApi.randomTopic(cat && cat !== 'All' ? cat : undefined); setTopic(t); } catch (e) { setTopicError(errorMessage(e)); }
  }, []);

  useEffect(() => { loadTopic('All'); }, [loadTopic]);

  const joinId = params.get('join');
  useEffect(() => {
    if (!joinId) return;
    debateApi.join(joinId).then(({ debate }) => { setActive(debate); setParams({}, { replace: true }); toast.success('Joined the debate!'); }).catch((e) => { toast.error(errorMessage(e)); setParams({}, { replace: true }); });
  }, [joinId]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async () => {
    if (!topic) return;
    setBusy('create');
    try { const { debate } = await debateApi.create({ topic: topic.text, category: topic.category, side }); setActive(debate); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  };

  const joinOpen = async (d) => {
    setBusy(d.id);
    try { const { debate } = await debateApi.join(d.id); setActive(debate); } catch (e) { toast.error(errorMessage(e)); open.reload(); } finally { setBusy(''); }
  };

  if (active) return <ArenaView initial={active} onExit={() => { setActive(null); history.reload(); open.reload(); }} />;

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="Debate Arena" title="Argue. Persuade. Win." subtitle="Choose a motion, pick your side and face the AI judge." />

      <GlassCard>
        <div className="row between wrap">
          <div className="chips">{['All', ...debateCategories].map((c) => <button key={c} type="button" className={`chip ${category === c ? 'active' : ''}`} onClick={() => { setCategory(c); loadTopic(c); }}>{c}</button>)}</div>
          <button type="button" className="btn btn-sm" onClick={() => loadTopic(category)}><Shuffle size={15} /> Random topic</button>
        </div>
        {topicError && <div style={{ marginTop: '1rem' }}><Notice tone="danger">{topicError}</Notice></div>}
        <AnimatePresence mode="wait">
          <motion.div key={topic?.text || 'none'} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ marginTop: '1.4rem' }}>
            <div className="xs muted bold" style={{ textTransform: 'uppercase', letterSpacing: '.08em' }}>Motion &middot; {topic?.category}</div>
            <h2 style={{ fontSize: 'clamp(1.3rem, 3vw, 2rem)', marginTop: '.4rem' }}>{topic?.text || 'Loading motion...'}</h2>
          </motion.div>
        </AnimatePresence>
      </GlassCard>

      <div className="grid g-2">
        {['for', 'against'].map((s) => (
          <GlassCard key={s} className={`side-card side-${s} ${side === s ? 'selected' : ''}`} onClick={() => setSide(s)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSide(s); }} aria-pressed={side === s}>
            <div className="xs muted bold">YOUR SIDE</div>
            <div className="vs" style={{ color: 'var(--side)' }}>{s.toUpperCase()}</div>
            <p className="small muted" style={{ marginTop: '.4rem' }}>{s === 'for' ? 'Defend the motion.' : 'Oppose the motion.'}</p>
          </GlassCard>
        ))}
      </div>

      <GlassCard className="row between wrap">
        <div className="small muted">You argue <b style={{ color: side === 'for' ? 'var(--success)' : 'var(--danger)' }}>{side.toUpperCase()}</b>. Invite a friend or debate solo and let the AI judge your arguments.</div>
        <button type="button" className="btn btn-primary btn-lg" onClick={create} disabled={!topic || busy === 'create'}>{busy === 'create' ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : <Swords size={18} />} Enter the arena</button>
      </GlassCard>

      {open.data?.debates?.length > 0 && (
        <GlassCard>
          <div className="card-title"><Swords size={18} /> Open debates you can join</div>
          <div className="col gap-s">{open.data.debates.map((d) => (
            <div key={d.id} className="list-item"><div className="grow"><div className="bold small">{d.topic}</div><div className="xs muted">Host: {d.host.name} - arguing {d.participants[0]?.side?.toUpperCase()}</div></div><button type="button" className="btn btn-sm" onClick={() => joinOpen(d)} disabled={busy === d.id}>Join</button></div>
          ))}</div>
        </GlassCard>
      )}

      <GlassCard>
        <div className="card-title"><History size={18} /> Debate history</div>
        {history.loading && !history.data ? <p className="muted small">Loading...</p> : history.error && !history.data ? <ErrorState message={history.error} onRetry={history.reload} /> : history.data.debates.length === 0 ? <EmptyState icon={Gavel} title="No debates yet" text="Finish your first debate to see it here." /> : (
          <div className="col gap-s">{history.data.debates.map((d) => (
            <button key={d.id} type="button" className="list-item" onClick={() => setActive(d)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', font: 'inherit', color: 'inherit' }}>
              <div className="icon-bubble"><Trophy size={18} /></div>
              <div className="grow"><div className="bold small">{d.topic}</div><div className="xs muted">{new Date(d.createdAt).toLocaleDateString()} &middot; {d.status}</div></div>
              {d.status === 'ended' && d.result?.winner && <span className="badge">{d.result.winner === 'draw' ? 'Draw' : `${d.result.winner.toUpperCase()} won`}</span>}
            </button>
          ))}</div>
        )}
      </GlassCard>
    </div>
  );
}
