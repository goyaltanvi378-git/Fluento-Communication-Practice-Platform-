import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, Calendar, Clock, Flame, Medal, Mic, Star, Swords, Trophy, TrendingUp, Users, Zap, Lock } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import Tabs from '../components/ui/Tabs';
import { EmptyState, PageHeader } from '../components/ui/Misc';
import { ErrorState, LoadingBlock } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import { dashboardApi } from '../services';

const badgeIcons = { mic: Mic, flame: Flame, swords: Swords, zap: Zap, users: Users, trophy: Trophy, star: Star };
const tip = { background: 'var(--glass-strong)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)' };
const signed = (v) => (v === null || v === undefined ? '--' : `${v >= 0 ? '+' : ''}${v}`);

export default function Progress() {
  const [range, setRange] = useState('weekly');
  const { data, loading, error, reload } = useAsync(() => dashboardApi.progress(), []);

  if (loading && !data) return <LoadingBlock text="Loading your analytics..." />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  const { cards, weeklyActivity, monthlyActivity, trend, calendar, history, achievements } = data;
  const activity = range === 'weekly' ? weeklyActivity : monthlyActivity;
  const stat = [
    { icon: Clock, label: 'Total speaking hours', value: cards.totalHours, suffix: ' h' },
    { icon: Star, label: 'Average score', value: cards.averageScore || '--' },
    { icon: Medal, label: 'Personal best', value: cards.personalBest || '--' },
    { icon: TrendingUp, label: 'Grammar improvement', value: signed(cards.grammarImprovement), suffix: cards.grammarImprovement == null ? '' : ' pts' },
    { icon: Award, label: 'Vocabulary growth', value: signed(cards.vocabularyGrowth), suffix: cards.vocabularyGrowth == null ? '' : ' pts' },
    { icon: Flame, label: 'Current streak', value: cards.streak, suffix: ' days' },
  ];

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="My Progress" title="Your learning analytics" subtitle="Everything below is calculated from your saved sessions.">
        <Tabs id="range" value={range} onChange={setRange} tabs={[{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} />
      </PageHeader>

      <div className="grid g-auto">
        {stat.map((c, i) => (
          <GlassCard key={c.label} hover delay={i * 0.04} tight>
            <div className="row"><div className="icon-bubble"><c.icon size={20} /></div><div><div className="xs muted">{c.label}</div><div className="stat-value" style={{ fontSize: '1.5rem' }}>{c.value}<span className="small muted">{c.suffix}</span></div></div></div>
          </GlassCard>
        ))}
      </div>

      <div className="grid g-2">
        <GlassCard>
          <div className="card-title"><Clock size={18} /> {range === 'weekly' ? 'Weekly' : 'Monthly'} speaking activity (minutes)</div>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={activity} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="label" stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tip} cursor={{ fill: 'var(--chip)' }} />
                <Bar dataKey="minutes" fill="var(--primary)" radius={[8, 8, 0, 0]} name="Minutes" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>
        <GlassCard>
          <div className="card-title"><TrendingUp size={18} /> Fluency, grammar &amp; vocabulary</div>
          {trend.length === 0 ? <EmptyState icon={TrendingUp} title="Not enough data yet" text="Complete AI-analysed sessions to see your improvement over time." /> : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted)" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={tip} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="fluency" stroke="var(--primary)" strokeWidth={3} dot={trend.length < 3} />
                  <Line type="monotone" dataKey="grammar" stroke="var(--secondary)" strokeWidth={2} dot={trend.length < 3} />
                  <Line type="monotone" dataKey="vocabulary" stroke="#22c55e" strokeWidth={2} dot={trend.length < 3} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </GlassCard>
      </div>

      <div className="grid g-2">
        <GlassCard>
          <div className="card-title"><Calendar size={18} /> Daily streak calendar</div>
          <div className="cal">{calendar.map((c) => <div key={c.date} className={`cal-cell ${c.level ? `l${c.level}` : ''}`} title={`${c.date}: ${c.level ? 'Practised' : 'Rest day'}`}>{c.day}</div>)}</div>
          <div className="row xs muted mt-2"><span>Less</span>{[0, 1, 2, 3].map((l) => <span key={l} className={`cal-cell ${l ? `l${l}` : ''}`} style={{ width: 18, aspectRatio: 'auto', height: 18 }} />)}<span>More</span></div>
        </GlassCard>
        <GlassCard>
          <div className="card-title"><Mic size={18} /> Practice session history</div>
          {history.length === 0 ? <EmptyState icon={Mic} title="No sessions yet" text="Your practice history will appear here." /> : (
            <div className="col gap-s" style={{ maxHeight: 300, overflowY: 'auto' }}>
              {history.map((h) => (
                <div key={h.id} className="list-item"><div className="grow"><div className="bold small">{h.title}</div><div className="xs muted">{h.type} &middot; {new Date(h.createdAt).toLocaleDateString()} &middot; {h.minutes} min</div></div>{h.score !== null && <span className="badge">{h.score}</span>}</div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      <GlassCard>
        <div className="card-title"><Award size={18} /> Achievement badges</div>
        <div className="grid g-auto">
          {achievements.map((b) => {
            const I = badgeIcons[b.icon] || Award;
            return (
              <div key={b.badge} className="list-item" style={{ opacity: b.earned ? 1 : 0.55 }}>
                <div className="icon-bubble" style={b.earned ? { background: 'var(--grad)', color: '#fff' } : undefined}>{b.earned ? <I size={22} /> : <Lock size={20} />}</div>
                <div><div className="bold small">{b.name}</div><div className="xs muted">{b.description}</div></div>
              </div>
            );
          })}
        </div>
      </GlassCard>
    </div>
  );
}
