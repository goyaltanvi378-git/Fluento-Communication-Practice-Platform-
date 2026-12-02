import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, BarChart3, Loader2, Mic, Pause, Play, RotateCcw, Send, Shuffle, Square, Trash2, Volume2 } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import MicStage from '../components/ui/MicStage';
import Waveform from '../components/ui/Waveform';
import { EmptyState, PageHeader } from '../components/ui/Misc';
import { Notice } from '../components/ui/StateViews';
import useRecorder from '../hooks/useRecorder';
import useAsync from '../hooks/useAsync';
import { practiceApi, topicApi } from '../services';
import { errorMessage } from '../services/api';
import { topicCategories } from '../data/constants';
import { formatTime } from '../utils/helpers';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

const MAX = 60;

function MyRecordings({ refreshKey, onAnalyzed }) {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => practiceApi.history({ page: 1, limit: 8 }), [refreshKey]);
  const [playing, setPlaying] = useState({ id: null, url: null, loading: false });
  const [busyId, setBusyId] = useState(null);
  const urlRef = useRef(null);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const play = async (id) => {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; }
    setPlaying({ id, url: null, loading: true });
    try {
      const url = await practiceApi.audioUrl(id);
      urlRef.current = url;
      setPlaying({ id, url, loading: false });
    } catch (err) {
      setPlaying({ id: null, url: null, loading: false });
      toast.error(errorMessage(err, 'Could not load this recording.'));
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this recording and its analysis? This cannot be undone.')) return;
    setBusyId(id);
    try {
      await practiceApi.remove(id);
      toast.success('Recording deleted.');
      if (playing.id === id) setPlaying({ id: null, url: null, loading: false });
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const analyze = async (id) => {
    setBusyId(id);
    try {
      await practiceApi.analyze(id);
      toast.success('Analysis complete!');
      onAnalyzed(id);
    } catch (err) {
      toast.error(errorMessage(err));
      reload();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <GlassCard>
      <div className="card-title"><Volume2 size={18} /> My recordings</div>
      {loading && !data ? <p className="muted small">Loading your recordings...</p> : error && !data ? <Notice tone="danger">{error} <button type="button" className="btn btn-sm" onClick={reload}>Retry</button></Notice> : data.sessions.length === 0 ? (
        <EmptyState icon={Mic} title="No recordings yet" text="Record your first one-minute speech above." />
      ) : (
        <div className="col gap-s">
          {data.sessions.map((s) => (
            <div key={s.id}>
              <div className="list-item">
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="bold small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.topic}</div>
                  <div className="xs muted">{new Date(s.createdAt).toLocaleString()} &middot; {formatTime(s.durationSeconds)} &middot; {s.status}{s.isDemo ? ' · demo' : ''}</div>
                </div>
                {s.scores?.overall != null && <span className="badge">{s.scores.overall}</span>}
                <div className="row gap-s">
                  {s.hasAudio && <button type="button" className="btn btn-sm btn-icon" onClick={() => play(s.id)} aria-label="Play recording" disabled={playing.loading && playing.id === s.id}><Play size={14} /></button>}
                  {s.status === 'analyzed' ? <Link to={`/app/analysis?session=${s.id}`} className="btn btn-sm btn-icon" aria-label="View analysis"><BarChart3 size={14} /></Link>
                    : <button type="button" className="btn btn-sm" onClick={() => analyze(s.id)} disabled={busyId === s.id}>{busyId === s.id ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : null} Analyse</button>}
                  <button type="button" className="btn btn-sm btn-icon" onClick={() => remove(s.id)} disabled={busyId === s.id} aria-label="Delete recording"><Trash2 size={14} /></button>
                </div>
              </div>
              {playing.id === s.id && (playing.url ? <audio controls autoPlay src={playing.url} style={{ width: '100%', marginTop: '.3rem' }} /> : <p className="xs muted">Loading audio...</p>)}
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}

export default function Spotlight() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const startCat = topicCategories.includes(params.get('cat')) ? params.get('cat') : 'Daily Life';
  const [category, setCategory] = useState(startCat);
  const [topic, setTopic] = useState(params.get('topic') || '');
  const [topicError, setTopicError] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | uploading | analyzing
  const [saved, setSaved] = useState(null); // { id } when uploaded but analysis failed
  const [submitError, setSubmitError] = useState(null);
  const [listKey, setListKey] = useState(0);
  const rec = useRecorder({ maxSeconds: MAX });
  const { status, seconds, audioUrl, error, analyser, audioBlob } = rec;
  const prevStatus = useRef(status);

  const locked = status === 'recording' || status === 'paused' || status === 'requesting';
  const busy = phase !== 'idle';
  const left = MAX - seconds;

  const loadTopic = useCallback(async (cat) => {
    setTopicError('');
    try {
      const { topic: t } = await topicApi.random({ kind: 'speaking', category: cat });
      setTopic(t.text);
      return t;
    } catch (err) {
      setTopicError(errorMessage(err, 'Could not load a topic.'));
      return null;
    }
  }, []);

  useEffect(() => { if (!params.get('topic')) loadTopic(startCat); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (prevStatus.current !== 'stopped' && status === 'stopped' && seconds >= MAX) toast.info('Time is up! Your 60 seconds are complete.');
    prevStatus.current = status;
  }, [status, seconds, toast]);

  const changeCategory = async (c) => {
    if (locked || busy) return;
    setCategory(c);
    setSaved(null); setSubmitError(null);
    rec.reset();
    await loadTopic(c);
  };

  const randomTopic = async () => {
    if (locked || busy) return;
    setSaved(null); setSubmitError(null);
    rec.reset();
    const t = await loadTopic(undefined);
    if (t) setCategory(t.category);
  };

  const onMicClick = () => {
    if (status === 'recording' || status === 'paused') rec.stop();
    else if (status === 'idle') rec.start();
  };

  const runAnalysis = async (sessionId) => {
    setSubmitError(null);
    setPhase('analyzing');
    try {
      await practiceApi.analyze(sessionId);
      toast.success('Your speech has been analysed!');
      refreshUser();
      navigate(`/app/analysis?session=${sessionId}`);
    } catch (err) {
      setSaved({ id: sessionId });
      setSubmitError({ message: errorMessage(err), code: err.apiCode });
      setListKey((k) => k + 1);
      setPhase('idle');
    }
  };

  const submit = async () => {
    if (!audioBlob || !topic) return;
    setSubmitError(null);
    setPhase('uploading');
    try {
      const { session } = await practiceApi.upload({ blob: audioBlob, topic, category, durationSeconds: seconds });
      await runAnalysis(session.id);
    } catch (err) {
      setSubmitError({ message: errorMessage(err), code: err.apiCode });
      setPhase('idle');
    }
  };

  const statusLabel = { idle: 'Ready to record', requesting: 'Waiting for microphone permission...', recording: 'Recording', paused: 'Paused', stopped: 'Recording complete' }[status];

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="One-Minute Spotlight" title="Practice Studio" subtitle="Pick a topic, take a breath and speak for 60 seconds." />

      <GlassCard>
        <div className="row between wrap" style={{ gap: '1rem' }}>
          <div className="chips" role="group" aria-label="Topic categories">
            {topicCategories.map((c) => <button key={c} type="button" className={`chip ${category === c ? 'active' : ''}`} onClick={() => changeCategory(c)} disabled={locked || busy}>{c}</button>)}
          </div>
          <button type="button" className="btn btn-sm" onClick={randomTopic} disabled={locked || busy}><Shuffle size={15} /> Random topic</button>
        </div>
        {topicError && <div style={{ marginTop: '1rem' }}><Notice tone="danger">{topicError} <button type="button" className="btn btn-sm" onClick={() => loadTopic(category)}>Retry</button></Notice></div>}
        <AnimatePresence mode="wait">
          <motion.div key={topic} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.25 }} style={{ marginTop: '1.4rem' }}>
            <div className="xs muted bold" style={{ letterSpacing: '.08em', textTransform: 'uppercase' }}>Your topic &middot; {category}</div>
            <h2 style={{ fontSize: 'clamp(1.3rem, 3vw, 2rem)', marginTop: '.4rem' }}>{topic || 'Loading topic...'}</h2>
          </motion.div>
        </AnimatePresence>
      </GlassCard>

      <GlassCard className="center" style={{ padding: 'clamp(1.2rem, 4vw, 2.4rem)' }}>
        <div className="row" style={{ justifyContent: 'center', marginBottom: '.5rem' }}>
          {(status === 'recording' || status === 'paused') && <span className={`rec-dot ${status === 'paused' ? 'paused' : ''}`} />}
          <span className="small bold" aria-live="polite">{statusLabel}</span>
        </div>
        <div className="timer-big" aria-label={`${left} seconds left`} style={{ color: left <= 10 && locked ? 'var(--danger)' : undefined }}>{formatTime(status === 'stopped' ? seconds : left)}</div>
        <div className="xs muted">{status === 'stopped' ? 'Recorded duration' : 'Time remaining'} &middot; Recorded {formatTime(seconds)}</div>
        <div className="progress" style={{ margin: '1rem auto', maxWidth: 420 }}><div style={{ width: `${Math.min(100, (seconds / MAX) * 100)}%`, transition: 'width 1s linear' }} /></div>

        <MicStage state={status} onClick={onMicClick} disabled={status === 'stopped' || busy || !topic} />
        <div style={{ maxWidth: 560, margin: '.5rem auto 1rem' }}><Waveform analyser={analyser} active={status === 'recording'} /></div>

        {error && <div role="alert" className="demo-note" style={{ maxWidth: 560, margin: '0 auto 1rem', textAlign: 'left', borderColor: 'var(--danger)', background: 'rgba(240,82,91,.1)' }}><AlertCircle size={16} color="var(--danger)" /> <div>{error}</div></div>}

        <div className="row wrap" style={{ justifyContent: 'center' }}>
          {status === 'idle' && <button type="button" className="btn btn-primary btn-lg" onClick={rec.start} disabled={!topic || busy}><Play size={18} /> Start recording</button>}
          {status === 'requesting' && <button type="button" className="btn btn-lg" disabled><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Allow microphone...</button>}
          {status === 'recording' && <button type="button" className="btn btn-lg" onClick={rec.pause}><Pause size={18} /> Pause</button>}
          {status === 'paused' && <button type="button" className="btn btn-primary btn-lg" onClick={rec.resume}><Play size={18} /> Resume</button>}
          {(status === 'recording' || status === 'paused') && <button type="button" className="btn btn-danger btn-lg" onClick={rec.stop}><Square size={16} /> Stop</button>}
        </div>

        {status === 'stopped' && audioUrl && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="col" style={{ maxWidth: 540, margin: '1.2rem auto 0', alignItems: 'center' }}>
            <div className="small bold">Playback your recording</div>
            <audio controls src={audioUrl} style={{ width: '100%' }} />

            {phase !== 'idle' && (
              <div className="demo-note" role="status" style={{ width: '100%', textAlign: 'left' }}>
                <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                <div>{phase === 'uploading' ? 'Uploading your recording securely...' : 'AI is analysing your speech. This can take up to a minute...'}</div>
              </div>
            )}
            {submitError && (
              <div style={{ width: '100%', textAlign: 'left' }}>
                <Notice tone="danger">
                  <b>{saved ? 'Your recording was saved, but analysis did not complete.' : 'Upload failed.'}</b><br />{submitError.message}
                  {submitError.code === 'AI_NOT_CONFIGURED' && <><br /><span className="xs">Ask the server owner to set GEMINI_API_KEY. You can analyse this recording later from "My recordings".</span></>}
                </Notice>
              </div>
            )}

            <div className="row wrap" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn" onClick={() => { rec.reset(); setSaved(null); setSubmitError(null); }} disabled={busy}><RotateCcw size={16} /> Retake</button>
              {saved ? (
                <button type="button" className="btn btn-primary" onClick={() => runAnalysis(saved.id)} disabled={busy}>{busy ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />} Retry analysis</button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />} {busy ? 'Working...' : 'Submit for AI Analysis'}</button>
              )}
            </div>
          </motion.div>
        )}
      </GlassCard>

      <MyRecordings refreshKey={listKey} onAnalyzed={(id) => { refreshUser(); navigate(`/app/analysis?session=${id}`); }} />
    </div>
  );
}
