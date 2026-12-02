import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Briefcase, CheckCircle2, Keyboard, Loader2, Mic as MicIcon, Pause, Play, RotateCcw, Send, Square, ArrowRight } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import CircularProgress from '../components/ui/CircularProgress';
import MicStage from '../components/ui/MicStage';
import Tabs from '../components/ui/Tabs';
import Waveform from '../components/ui/Waveform';
import { PageHeader } from '../components/ui/Misc';
import { Notice } from '../components/ui/StateViews';
import useRecorder from '../hooks/useRecorder';
import useAsync from '../hooks/useAsync';
import { interviewApi } from '../services';
import { errorMessage } from '../services/api';
import { difficulties, interviewTypes } from '../data/constants';
import { formatTime } from '../utils/helpers';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

function AnswerInput({ limit, busy, onSubmit }) {
  const [mode, setMode] = useState('voice');
  const [text, setText] = useState('');
  const rec = useRecorder({ maxSeconds: limit });
  const { status, seconds, audioUrl, error, analyser, audioBlob } = rec;
  const locked = status === 'recording' || status === 'paused' || status === 'requesting';
  const left = Math.max(0, limit - seconds);

  return (
    <div className="center">
      <div className="row" style={{ justifyContent: 'center', marginBottom: '1rem' }}>
        <Tabs id="amode" value={mode} onChange={setMode} tabs={[{ value: 'voice', label: 'Voice answer' }, { value: 'text', label: 'Type answer' }]} />
      </div>
      {mode === 'voice' ? (
        <>
          <div className="timer-big" style={{ fontSize: '2.6rem', color: left <= 10 && locked ? 'var(--danger)' : undefined }}>{formatTime(status === 'stopped' ? seconds : left)}</div>
          <div className="xs muted">{status === 'stopped' ? 'Answer length' : 'Time left to answer'}</div>
          <MicStage state={status} onClick={() => { if (status === 'idle') rec.start(); else if (locked) rec.stop(); }} disabled={status === 'stopped' || busy} />
          <div style={{ maxWidth: 520, margin: '0 auto' }}><Waveform analyser={analyser} active={status === 'recording'} height={80} /></div>
          {error && <div role="alert" className="demo-note" style={{ maxWidth: 520, margin: '.8rem auto', textAlign: 'left', borderColor: 'var(--danger)' }}><AlertCircle size={16} color="var(--danger)" /><div>{error}</div></div>}
          <div className="row wrap mt-1" style={{ justifyContent: 'center' }}>
            {status === 'idle' && <button type="button" className="btn btn-primary" onClick={rec.start}><Play size={16} /> Record answer</button>}
            {status === 'recording' && <button type="button" className="btn" onClick={rec.pause}><Pause size={16} /> Pause</button>}
            {status === 'paused' && <button type="button" className="btn btn-primary" onClick={rec.resume}><Play size={16} /> Resume</button>}
            {locked && status !== 'requesting' && <button type="button" className="btn btn-danger" onClick={rec.stop}><Square size={15} /> Stop</button>}
            {status === 'stopped' && <button type="button" className="btn" onClick={rec.reset} disabled={busy}><RotateCcw size={15} /> Retake</button>}
            {status === 'stopped' && <button type="button" className="btn btn-primary" onClick={() => onSubmit({ blob: audioBlob, durationSeconds: seconds })} disabled={busy}>{busy ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={15} />} Submit answer</button>}
          </div>
          {status === 'stopped' && audioUrl && <audio controls src={audioUrl} style={{ width: '100%', maxWidth: 420, marginTop: '1rem' }} />}
        </>
      ) : (
        <div className="col" style={{ maxWidth: 640, margin: '0 auto', textAlign: 'left' }}>
          <textarea className="textarea" rows={6} placeholder="Type your answer here..." value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} aria-label="Your answer" />
          <div className="row between"><span className="xs muted">{text.length}/4000</span>
            <button type="button" className="btn btn-primary" disabled={text.trim().length < 5 || busy} onClick={() => onSubmit({ text: text.trim(), durationSeconds: 0 })}>{busy ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={15} />} Submit answer</button></div>
        </div>
      )}
    </div>
  );
}

const partLabels = { clarity: 'Clarity', grammar: 'Grammar', relevance: 'Relevance', structure: 'Structure', communication: 'Communication' };

export default function Interview() {
  const toast = useToast();
  const { refreshUser } = useAuth();
  const history = useAsync(() => interviewApi.history(), []);
  const [type, setType] = useState('hr');
  const [level, setLevel] = useState('medium');
  const [step, setStep] = useState('setup'); // setup | live | feedback | report
  const [session, setSession] = useState(null);
  const [qi, setQi] = useState(0);
  const [lastResult, setLastResult] = useState(null);
  const [busy, setBusy] = useState('');
  const [report, setReport] = useState(null);

  const seconds = difficulties.find((d) => d.value === level).seconds;

  const start = async () => {
    setBusy('start');
    try {
      const q = await interviewApi.questions({ type, difficulty: level, count: 4 });
      const { interview } = await interviewApi.start({ type, difficulty: level, questions: q.questions, questionSource: q.source });
      setSession(interview); setQi(0); setReport(null); setLastResult(null); setStep('live');
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  };

  const finish = async (id) => {
    setBusy('finish');
    try {
      const r = await interviewApi.finish(id);
      setReport(r.interview.report); setSession(r.interview); setStep('report'); refreshUser(); history.reload();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  };

  const submit = async ({ blob, text, durationSeconds }) => {
    setBusy('answer');
    try {
      const r = await interviewApi.answer({ id: session.id, questionIndex: qi, text, durationSeconds, blob });
      setLastResult(r);
      setSession(r.interview);
      setStep('feedback');
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  };

  const next = async () => {
    if (qi >= session.questions.length - 1) { await finish(session.id); return; }
    setQi(qi + 1); setLastResult(null); setStep('live');
  };

  const ev = lastResult?.evaluation;

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="AI Interview Arena" title="Mock Interview Studio" subtitle="Rehearse realistic questions in a calm, professional environment." />
      <AnimatePresence mode="wait">
        {step === 'setup' && (
          <motion.div key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col" style={{ gap: '1.25rem' }}>
            <GlassCard>
              <div className="card-title"><Briefcase size={18} /> Interview type</div>
              <Tabs id="itype" value={type} onChange={setType} tabs={interviewTypes} />
              <div className="card-title mt-3">Difficulty</div>
              <div className="chips">{difficulties.map((d) => <button key={d.value} type="button" className={`chip ${level === d.value ? 'active' : ''}`} onClick={() => setLevel(d.value)}>{d.label} &middot; {d.seconds}s per answer</button>)}</div>
              <div className="row between wrap mt-3"><span className="small muted">4 questions &middot; voice or typed answers &middot; AI feedback after each answer</span>
                <button type="button" className="btn btn-primary btn-lg" onClick={start} disabled={busy === 'start'}>{busy === 'start' ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> : null} {busy === 'start' ? 'Preparing...' : 'Start interview'}</button></div>
            </GlassCard>
            <GlassCard>
              <div className="card-title"><CheckCircle2 size={18} /> Interview history</div>
              {!history.data ? <p className="muted small">{history.error || 'Loading...'}</p> : history.data.interviews.length === 0 ? <p className="muted small">No interviews yet.</p> : (
                <div className="col gap-s">{history.data.interviews.map((i) => (
                  <div key={i.id} className="list-item"><div className="grow"><div className="bold small">{interviewTypes.find((t) => t.value === i.type)?.label} &middot; {i.difficulty}</div><div className="xs muted">{new Date(i.createdAt).toLocaleString()} &middot; {i.status === 'completed' ? `${i.answers.length}/${i.questions.length} answered` : 'unfinished'}</div></div>{i.report?.overallScore != null && <span className="badge">{i.report.overallScore}</span>}</div>
                ))}</div>
              )}
            </GlassCard>
          </motion.div>
        )}

        {(step === 'live' || step === 'feedback') && session && (
          <motion.div key="l" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="col" style={{ gap: '1.25rem' }}>
            <GlassCard>
              <div className="row between"><span className="badge">{interviewTypes.find((t) => t.value === session.type)?.label} &middot; {session.difficulty}{session.questionSource === 'ai' ? ' · AI questions' : ''}</span><span className="small muted">Question {qi + 1} of {session.questions.length}</span></div>
              <div className="progress" style={{ margin: '.8rem 0 1.2rem' }}><div style={{ width: `${((qi + (step === 'feedback' ? 1 : 0)) / session.questions.length) * 100}%`, transition: 'width .4s' }} /></div>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="avatar lg" aria-hidden="true">AI</div>
                <AnimatePresence mode="wait"><motion.h2 key={qi} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} style={{ fontSize: 'clamp(1.15rem, 2.6vw, 1.6rem)' }}>{session.questions[qi]}</motion.h2></AnimatePresence>
              </div>
            </GlassCard>

            {step === 'live' && (
              <GlassCard>
                {busy === 'answer' && <div className="demo-note" style={{ marginBottom: '1rem' }} role="status"><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /><div>Uploading and evaluating your answer...</div></div>}
                <AnswerInput key={qi} limit={seconds} busy={busy === 'answer'} onSubmit={submit} />
              </GlassCard>
            )}

            {step === 'feedback' && lastResult && (
              <GlassCard>
                <div className="card-title"><CheckCircle2 size={18} /> Your answer was saved</div>
                {!lastResult.aiAvailable && <Notice>AI evaluation is not configured on the server, so this answer was saved without a score.</Notice>}
                {lastResult.evaluationError && <Notice tone="danger">The AI could not evaluate this answer: {lastResult.evaluationError}</Notice>}
                {ev && (
                  <div className="col">
                    {ev.meta?.isDemo && <Notice tone="danger"><b>DEMO MODE</b> - placeholder scores, not a real evaluation.</Notice>}
                    <div className="grid g-auto center">{Object.keys(partLabels).map((k) => <CircularProgress key={k} value={ev[k]} size={90} stroke={8} label={partLabels[k]} />)}</div>
                    {ev.transcript && <p className="small muted"><b>Transcript:</b> {ev.transcript}</p>}
                    <p className="small">{ev.feedback}</p>
                    {ev.betterAnswer && <div className="demo-note" style={{ background: 'var(--chip)', borderColor: 'var(--primary)' }}><MicIcon size={16} color="var(--primary)" /><div><b>Sample stronger answer:</b> {ev.betterAnswer}</div></div>}
                  </div>
                )}
                <div className="row mt-2" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-primary" onClick={next} disabled={busy === 'finish'}>{busy === 'finish' ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <ArrowRight size={16} />} {qi >= session.questions.length - 1 ? 'Finish & see report' : 'Next question'}</button></div>
              </GlassCard>
            )}
            {step === 'live' && <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => { if (window.confirm('Quit this interview? Your answers so far are saved.')) { if (session.answers.length) finish(session.id); else setStep('setup'); } }}>Quit interview</button>}
          </motion.div>
        )}

        {step === 'report' && report && (
          <motion.div key="r" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="col" style={{ gap: '1.25rem' }}>
            {report.overallScore == null ? (
              <Notice>{report.note} You answered {report.answered} of {report.totalQuestions} questions.</Notice>
            ) : (
              <GlassCard>
                <div className="grid g-auto center" style={{ alignItems: 'center' }}>
                  <CircularProgress value={report.overallScore} size={150} stroke={12} label="Overall (AI est.)" sub="/100" />
                  {Object.keys(partLabels).map((k) => report.parts[k] != null && <CircularProgress key={k} value={report.parts[k]} size={100} stroke={9} label={partLabels[k]} />)}
                </div>
                <p className="xs muted center mt-2">{report.note}</p>
              </GlassCard>
            )}
            <div className="grid g-2">
              <GlassCard><div className="card-title">Strengths</div>{report.strengths.length ? <ul className="price-list" style={{ margin: 0 }}>{report.strengths.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="muted small">No data.</p>}</GlassCard>
              <GlassCard><div className="card-title">To improve</div>{report.improvements.length ? <ul className="price-list" style={{ margin: 0 }}>{report.improvements.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="muted small">No data.</p>}</GlassCard>
            </div>
            <div className="row wrap"><button type="button" className="btn btn-primary" onClick={start}>Try again</button><button type="button" className="btn" onClick={() => setStep('setup')}>Change settings</button></div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
