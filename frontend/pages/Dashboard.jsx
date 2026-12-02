import { Link, useNavigate } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'framer-motion';
import { Briefcase, Calendar, Clock, Crown, Flame, Gauge, Lightbulb, Mic, Swords, TrendingUp, Users, BarChart3, Sparkles } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import { Avatar, EmptyState, PageHeader } from '../components/ui/Misc';
import Skeleton, { CardSkeleton } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/StateViews';
import { useAuth } from '../context/AuthContext';
import useAsync from '../hooks/useAsync';
import { dashboardApi } from '../services';
import { assetUrl } from '../services/api';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const CHALLENGES = [
  ['Daily Life', 'Describe your perfect morning routine.'], ['Technology', 'How has your smartphone changed the way you live?'],
  ['Education', 'What makes a great teacher?'], ['Career', 'Describe your dream job and why you want it.'],
  ['Travel', 'Describe the best trip you ever took.'], ['Entertainment', 'Describe a movie or series that inspired you.'],
];
const dailyChallenge = () => CHALLENGES[Math.floor(Date.now() / 86400000) % CHALLENGES.length];

const quick = [
  { to: '/app/practice', icon: Mic, title: 'One-Minute Spotlight', text: 'Speak for 60 seconds' },
  { to: '/app/rooms', icon: Users, title: 'Group Rooms', text: 'Practise with others' },
  { to: '/app/debate', icon: Swords, title: 'Debate Arena', text: 'Argue your side' },
  { to: '/app/interview', icon: Briefcase, title: 'AI Interview', text: 'Mock interviews' },
  { to: '/app/analysis', icon: BarChart3, title: 'AI Analysis', text: 'See your scores' },
  { to: '/app/progress', icon: TrendingUp, title: 'My Progress', text: 'Track growth' },
];

function StatCard({ icon: Icon, label, value, suffix, color, delay }) {
  return (
    <GlassCard hover delay={delay}>
      <div className="row between">
        <div>
          <div className="small muted">{label}</div>
          <div className="stat-value" style={{ marginTop: '.5rem' }}>{value}<span className="small muted" style={{ fontWeight: 600 }}>{suffix}</span></div>
        </div>
        <div className="icon-bubble" style={{ color }}><Icon size={22} /></div>
      </div>
    </GlassCard>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(() => dashboardApi.summary(), []);
  const [cat, topic] = dailyChallenge();
  const first = (user?.name || 'there').split(' ')[0];

  if (loading && !data) {
    return (
      <div className="col gap-l" aria-busy="true">
        <Skeleton height={44} width="45%" />
        <div className="grid g-auto">{[0, 1, 2, 3].map((i) => <CardSkeleton key={i} lines={2} height={110} />)}</div>
        <div className="grid g-main"><CardSkeleton height={300} /><CardSkeleton height={300} /></div>
      </div>
    );
  }
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  const { stats, weekly, suggestions, recent, upcomingRooms, friendsLeaderboard } = data;
  const hasWeekData = weekly.some((d) => d.score !== null);

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader title={`${greeting()}, ${first} 👋`} subtitle="Ready to speak? A little practice every day goes a long way." />

      <GlassCard style={{ overflow: 'hidden' }}>
        <div className="row between wrap" style={{ gap: '1.2rem' }}>
          <div className="grow" style={{ minWidth: 240 }}>
            <span className="badge"><Sparkles size={13} /> Daily speaking challenge &middot; {cat}</span>
            <h2 style={{ fontSize: 'clamp(1.2rem, 2.6vw, 1.7rem)', margin: '.8rem 0' }}>{topic}</h2>
            <p className="muted small">{stats.practicedToday ? 'You have already practised today - great job! Keep the momentum going.' : 'Speak for one minute, keep your streak alive and earn XP.'}</p>
          </div>
          <motion.button type="button" whileTap={{ scale: 0.95 }} className="btn btn-primary btn-lg" onClick={() => navigate(`/app/practice?cat=${encodeURIComponent(cat)}&topic=${encodeURIComponent(topic)}`)}>
            <Mic size={18} /> Accept challenge
          </motion.button>
        </div>
      </GlassCard>

      <div className="grid g-auto">
        <StatCard icon={Gauge} label="Fluency score" value={stats.fluencyScore || '--'} suffix={stats.fluencyScore ? '/100' : ''} color="var(--primary)" delay={0} />
        <StatCard icon={Flame} label="Speaking streak" value={stats.streak} suffix=" days" color="#ff8a3c" delay={0.05} />
        <StatCard icon={Mic} label="Practice sessions" value={stats.totalSessions} color="var(--secondary)" delay={0.1} />
        <StatCard icon={Clock} label="Speaking minutes" value={stats.totalSpeakingMinutes} suffix=" min" color="var(--success)" delay={0.15} />
      </div>

      <div className="grid g-main">
        <GlassCard>
          <div className="card-title"><TrendingUp size={18} /> Weekly performance</div>
          {!hasWeekData ? <EmptyState icon={Mic} title="No scored sessions this week" text="Record a One-Minute Spotlight to see your weekly fluency chart." /> : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <AreaChart data={weekly} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="wk" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="day" stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: 'var(--glass-strong)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)' }} />
                  <Area type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={3} fill="url(#wk)" name="Avg score" connectNulls />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Lightbulb size={18} /> AI improvement suggestions</div>
          {suggestions.length === 0 ? <EmptyState icon={Lightbulb} title="No suggestions yet" text="Complete an AI-analysed session and your personal tips will appear here." /> : (
            <div className="col">{suggestions.map((s) => (
              <div key={s} className="list-item" style={{ alignItems: 'flex-start' }}><div className="icon-bubble"><Lightbulb size={20} /></div><div className="small">{s}</div></div>
            ))}</div>
          )}
        </GlassCard>
      </div>

      <div>
        <h3 style={{ marginBottom: '1rem' }}>Quick access</h3>
        <div className="grid g-auto">
          {quick.map((q, i) => (
            <Link key={q.to} to={q.to}>
              <GlassCard hover delay={i * 0.04} tight>
                <div className="row"><div className="icon-bubble"><q.icon size={22} /></div><div><div className="bold small">{q.title}</div><div className="xs muted">{q.text}</div></div></div>
              </GlassCard>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid g-auto-lg">
        <GlassCard>
          <div className="card-title"><Clock size={18} /> Recent practice</div>
          {recent.length === 0 ? <EmptyState icon={Mic} title="No practice yet" text="Your finished sessions will show up here." /> : (
            <div className="col gap-s">{recent.slice(0, 5).map((h) => (
              <div className="list-item" key={h.id}>
                <div className="icon-bubble"><Mic size={18} /></div>
                <div className="grow"><div className="bold small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.title}</div><div className="xs muted">{h.type} &middot; {new Date(h.createdAt).toLocaleDateString()}{h.isDemo ? ' · demo' : ''}</div></div>
                {h.score !== null && <span className="badge">{h.score}</span>}
              </div>
            ))}</div>
          )}
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Calendar size={18} /> Open group rooms</div>
          {upcomingRooms.length === 0 ? <EmptyState icon={Users} title="No open rooms right now" text="Create a room and invite friends to start a discussion." /> : (
            <div className="col gap-s">{upcomingRooms.map((r) => (
              <div className="list-item" key={r.code}>
                <div className="grow"><div className="bold small">{r.name}</div><div className="xs muted">{r.participants}/{r.max} in room &middot; {r.status === 'live' ? 'Live now' : 'Waiting'}</div></div>
                <button type="button" className="btn btn-sm" onClick={() => navigate(`/app/rooms?code=${r.code}`)}>Join</button>
              </div>
            ))}</div>
          )}
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Crown size={18} /> Friends leaderboard</div>
          <div className="col gap-s">{friendsLeaderboard.map((f) => (
            <div className={`list-item ${f.isMe ? 'me-row' : ''}`} key={f.id}>
              <span className={`rank ${f.rank <= 3 ? `r${f.rank}` : ''}`}>{f.rank}</span>
              <Avatar name={f.name} src={assetUrl(f.profileImage)} size="sm" />
              <div className="grow bold small">{f.name}{f.isMe && ' (You)'}</div>
              <span className="xs muted">{f.xp.toLocaleString()} XP</span>
            </div>
          ))}</div>
          {friendsLeaderboard.length < 2 && <p className="xs muted mt-1">Add friends to compete on your own leaderboard.</p>}
        </GlassCard>
      </div>
    </div>
  );
}
