import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { AlertTriangle, ArrowDown, ArrowRight, ArrowUp, BookOpen, Gauge, Mic, Repeat, Sparkles, Target, ThumbsUp } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import CircularProgress from '../components/ui/CircularProgress';
import { EmptyState, PageHeader } from '../components/ui/Misc';
import { ErrorState, LoadingBlock, Notice } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import { practiceApi } from '../services';

const labels = { fluency: 'Fluency', grammar: 'Grammar', pronunciation: 'Pronunciation', vocabulary: 'Vocabulary', confidence: 'Confidence' };
const tip = { background: 'var(--glass-strong)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)' };

export default function Analysis() {
  const [params, setParams] = useSearchParams();
  const sessionId = params.get('session');
  const { data, loading, error, reload } = useAsync(async () => {
    if (sessionId) return practiceApi.get(sessionId);
    return practiceApi.latestAnalysis();
  }, [sessionId]);
  const history = useAsync(() => practiceApi.history({ page: 1, limit: 10 }), []);
  const [audioSrc, setAudioSrc] = useState(null);
  const urlRef = useRef(null);

  const session = data?.session || null;
  const previous = data?.previous || null;

  useEffect(() => {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = null; }
    setAudioSrc(null);
  }, [session?.id]);
  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const loadAudio = async () => {
    try {
      const url = await practiceApi.audioUrl(session.id);
      urlRef.current = url;
      setAudioSrc(url);
    } catch { /* audio may have been removed */ }
  };

  if (loading && !data) return <LoadingBlock text="Loading your analysis..." />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  const analyzedSessions = (history.data?.sessions || []).filter((s) => s.status === 'analyzed');

  if (!session || session.status !== 'analyzed' || !session.analysis) {
    return (
      <div className="col" style={{ gap: '1.5rem' }}>
        <PageHeader badge="AI Speaking Analysis" title="Your speaking report" />
        <GlassCard>
          <EmptyState icon={Mic} title={session && session.status === 'failed' ? 'This analysis did not complete' : 'No analysis yet'} text={session?.analysisError || 'Record a One-Minute Spotlight and submit it for AI analysis to see your report.'} />
          <div className="center"><Link to="/app/practice" className="btn btn-primary"><Mic size={16} /> Go to Practice Studio</Link></div>
        </GlassCard>
      </div>
    );
  }

  const a = session.analysis;
  const m = a.measured || {};
  const radar = previous?.scores ? Object.keys(labels).map((k) => ({ skill: labels[k], Current: a[k], Previous: previous.scores[k] })) : null;
  const wpm = a.speakingSpeed?.wordsPerMinute;

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="AI Speaking Analysis" title="Your speaking report" subtitle={`${session.topic} · ${new Date(session.createdAt).toLocaleString()}`}>
        {analyzedSessions.length > 1 && (
          <select className="select" style={{ width: 'auto', maxWidth: 260 }} value={session.id} onChange={(e) => setParams({ session: e.target.value })} aria-label="Choose a session">
            {analyzedSessions.map((s) => <option key={s.id} value={s.id}>{new Date(s.createdAt).toLocaleDateString()} - {s.topic.slice(0, 32)}</option>)}
          </select>
        )}
        <Link to="/app/practice" className="btn btn-primary btn-sm"><Mic size={15} /> New recording</Link>
      </PageHeader>

      {a.meta?.isDemo ? (
        <Notice tone="danger"><b>DEMO DATA.</b> The server is running in AI demo mode without a Gemini API key, so these numbers are not a real analysis of your speech.</Notice>
      ) : (
        <Notice><b>How to read these numbers:</b> {a.scoreBasis?.note || 'Scores are AI estimates.'} Speaking pace, filler words and repeated words are <b>measured</b> from the transcript.</Notice>
      )}

      <GlassCard>
        <div className="grid g-auto center" style={{ alignItems: 'center' }}>
          <CircularProgress value={a.overallScore} size={160} stroke={13} label="Overall (est.)" sub="/100" />
          {Object.keys(labels).map((k) => <CircularProgress key={k} value={a[k]} size={108} stroke={9} label={`${labels[k]}${k === 'pronunciation' ? ' (est.)' : ''}`} />)}
        </div>
        {a.pronunciationNotes && <p className="small muted mt-2"><b>Pronunciation note:</b> {a.pronunciationNotes}</p>}
      </GlassCard>

      <div className="grid g-auto-lg">
        <GlassCard hover>
          <div className="card-title"><Gauge size={18} /> Speaking pace <span className="badge success">measured</span></div>
          <div className="stat-value">{wpm ?? '--'}<span className="small muted"> wpm</span></div>
          <div className="progress" style={{ margin: '.8rem 0 .4rem' }}><div style={{ width: `${Math.min(100, ((wpm || 0) / 200) * 100)}%` }} /></div>
          <div className="xs muted">Ideal range: {a.speakingSpeed?.ideal || '120 - 150 wpm'} &middot; {m.wordCount ?? 0} words in {m.durationSeconds ?? 0}s</div>
        </GlassCard>
        <GlassCard hover>
          <div className="card-title"><AlertTriangle size={18} /> Filler words <span className="badge success">measured</span></div>
          <div className="stat-value">{m.fillerWordCount ?? 0}</div>
          <div className="chips mt-1">{(a.fillerWords || []).length ? a.fillerWords.map((f) => <span key={f.word} className="badge warn">&ldquo;{f.word}&rdquo; &times; {f.count}</span>) : <span className="xs muted">None detected</span>}</div>
        </GlassCard>
        <GlassCard hover>
          <div className="card-title"><Repeat size={18} /> Repeated words <span className="badge success">measured</span></div>
          <div className="chips">{(a.repeatedWords || []).length ? a.repeatedWords.map((w) => <span key={w.word} className="badge">&ldquo;{w.word}&rdquo; &times; {w.count}</span>) : <span className="xs muted">No overused words found</span>}</div>
        </GlassCard>
      </div>

      {radar && (
        <div className="grid g-2">
          <GlassCard>
            <div className="card-title"><Target size={18} /> Previous vs current session</div>
            <div style={{ width: '100%', height: 270 }}>
              <ResponsiveContainer>
                <RadarChart data={radar} outerRadius="72%">
                  <PolarGrid stroke="var(--border)" />
                  <PolarAngleAxis dataKey="skill" tick={{ fill: 'var(--muted)', fontSize: 11 }} />
                  <Radar name="Previous" dataKey="Previous" stroke="var(--secondary)" fill="var(--secondary)" fillOpacity={0.2} />
                  <Radar name="Current" dataKey="Current" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.4} />
                  <Tooltip contentStyle={tip} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
          <GlassCard>
            <div className="card-title"><ArrowUp size={18} /> Change since last session</div>
            <div className="col">
              {Object.keys(labels).map((k) => {
                const d = a[k] - previous.scores[k];
                return (
                  <div key={k} className="compare-row">
                    <span className="bold">{labels[k]}</span>
                    <div className="progress"><div style={{ width: `${a[k]}%` }} /></div>
                    <span className="bold" style={{ color: d >= 0 ? 'var(--success)' : 'var(--danger)', display: 'inline-flex', alignItems: 'center' }}>{d >= 0 ? <ArrowUp size={13} /> : <ArrowDown size={13} />}{Math.abs(d)}</span>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        </div>
      )}

      {(a.mistakes?.length > 0 || a.sentenceAlternatives?.length > 0) && (
        <GlassCard>
          <div className="card-title"><Sparkles size={18} /> Mistakes &amp; better sentences</div>
          <div className="col">
            {(a.mistakes || []).map((s, i) => (
              <div key={`m${i}`} className="list-item" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="grow" style={{ minWidth: 200 }}><div className="xs muted">You said</div><div className="small diff-before">{s.original}</div></div>
                <ArrowRight size={16} className="hide-sm" style={{ marginTop: 22, color: 'var(--primary)' }} />
                <div className="grow" style={{ minWidth: 200 }}><div className="xs muted">Try this</div><div className="small diff-after">{s.correction}</div>{s.explanation && <div className="xs muted">{s.explanation}</div>}</div>
              </div>
            ))}
            {(a.sentenceAlternatives || []).map((s, i) => (
              <div key={`a${i}`} className="list-item" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div className="grow" style={{ minWidth: 200 }}><div className="xs muted">Original</div><div className="small">{s.original}</div></div>
                <ArrowRight size={16} className="hide-sm" style={{ marginTop: 22, color: 'var(--primary)' }} />
                <div className="grow" style={{ minWidth: 200 }}><div className="xs muted">Stronger version</div><div className="small diff-after">{s.improved}</div></div>
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      {(a.vocabularyImprovements?.length > 0 || a.sentenceStructureNotes) && (
        <GlassCard>
          <div className="card-title"><BookOpen size={18} /> Vocabulary &amp; sentence structure</div>
          {a.sentenceStructureNotes && <p className="small" style={{ marginBottom: '.8rem' }}>{a.sentenceStructureNotes}</p>}
          <div className="col gap-s">{(a.vocabularyImprovements || []).map((v) => <div key={v.word} className="small"><b>{v.word}</b> <span className="muted">&rarr; {v.alternatives.join(', ')}</span></div>)}</div>
        </GlassCard>
      )}

      <div className="grid g-2">
        <GlassCard><div className="card-title"><ThumbsUp size={18} /> Strengths</div><ul className="price-list" style={{ margin: 0 }}>{(a.strengths || []).map((s) => <li key={s}><ThumbsUp size={16} /> {s}</li>)}</ul></GlassCard>
        <GlassCard><div className="card-title"><Target size={18} /> Areas to improve</div><ul className="price-list" style={{ margin: 0 }}>{(a.improvements || []).map((s) => <li key={s}><Target size={16} style={{ color: 'var(--warn)' }} /> {s}</li>)}</ul></GlassCard>
      </div>

      {(a.suggestions || []).length > 0 && (
        <GlassCard><div className="card-title"><Sparkles size={18} /> Personalised suggestions</div><ul className="price-list" style={{ margin: 0 }}>{a.suggestions.map((s) => <li key={s}><Sparkles size={16} style={{ color: 'var(--primary)' }} /> {s}</li>)}</ul></GlassCard>
      )}

      <GlassCard>
        <div className="card-title"><Mic size={18} /> Transcript &amp; recording</div>
        <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{session.transcript || 'No transcript available.'}</p>
        {audioSrc ? <audio controls src={audioSrc} style={{ width: '100%', marginTop: '1rem' }} /> : <button type="button" className="btn btn-sm mt-2" onClick={loadAudio}>Load my recording</button>}
      </GlassCard>
    </div>
  );
}
