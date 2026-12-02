import { useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Flame, Trophy } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import Tabs from '../components/ui/Tabs';
import { Avatar, EmptyState, PageHeader } from '../components/ui/Misc';
import { ErrorState, LoadingBlock } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import { leaderboardApi } from '../services';
import { assetUrl } from '../services/api';

export default function Leaderboard() {
  const [tab, setTab] = useState('global');
  const { data, loading, error, reload } = useAsync(() => leaderboardApi.get(tab), [tab]);
  const entries = data?.entries || [];
  const top3 = entries.slice(0, 3);

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="Leaderboard" title="Climb the ranks" subtitle="Earn XP with every speaking session.">
        <Tabs id="lb" value={tab} onChange={setTab} tabs={[{ value: 'global', label: 'Global' }, { value: 'weekly', label: 'Weekly' }, { value: 'friends', label: 'Friends' }]} />
      </PageHeader>

      {loading && !data ? <LoadingBlock text="Loading leaderboard..." /> : error && !data ? <ErrorState message={error} onRetry={reload} /> : (
        <>
          <GlassCard className="row between wrap">
            <div className="row"><div className="icon-bubble"><Trophy size={22} /></div><div><div className="xs muted">Your rank</div><div className="stat-value">#{data.me.rank}</div></div></div>
            <div><div className="xs muted">{tab === 'weekly' ? 'XP this week' : 'XP'}</div><div className="bold">{data.me.xp.toLocaleString()}</div></div>
            <div><div className="xs muted">Streak</div><div className="bold row gap-s"><Flame size={16} color="#ff8a3c" />{data.me.streak} days</div></div>
          </GlassCard>

          {entries.length === 0 ? <GlassCard><EmptyState icon={Trophy} title="Nobody here yet" text={tab === 'friends' ? 'Add friends to compete with them.' : 'Practise this week to appear on the board!'} /></GlassCard> : (
            <>
              <div className="grid g-auto">
                {top3.map((r, i) => (
                  <GlassCard key={r.user.id} hover delay={i * 0.06} className="center">
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                      <Avatar name={r.user.name} src={assetUrl(r.user.profileImage)} size="xl" />
                      <span className={`rank r${i + 1}`} style={{ position: 'absolute', top: -6, right: -10 }}>{i === 0 ? <Crown size={16} /> : r.rank}</span>
                    </div>
                    <div className="bold" style={{ marginTop: '.8rem' }}>{r.user.name}{r.isMe && ' (You)'}</div>
                    <div className="xs muted">@{r.user.username}</div>
                    <div className="row" style={{ justifyContent: 'center', marginTop: '.6rem' }}><span className="badge">{r.xp.toLocaleString()} XP</span><span className="badge warn"><Flame size={12} /> {r.user.streak}</span></div>
                  </GlassCard>
                ))}
              </div>
              <GlassCard>
                <div className="col gap-s">
                  {entries.map((r, i) => (
                    <motion.div key={r.user.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }} className={`list-item ${r.isMe ? 'me-row' : ''}`}>
                      <span className={`rank ${r.rank <= 3 ? `r${r.rank}` : ''}`}>{r.rank}</span>
                      <Avatar name={r.user.name} src={assetUrl(r.user.profileImage)} size="sm" />
                      <div className="grow"><div className="bold small">{r.user.name}{r.isMe && ' (You)'}</div><div className="xs muted">@{r.user.username}</div></div>
                      <span className="badge warn hide-sm"><Flame size={12} /> {r.user.streak}</span>
                      <span className="bold small">{r.xp.toLocaleString()} XP</span>
                    </motion.div>
                  ))}
                </div>
              </GlassCard>
            </>
          )}
        </>
      )}
    </div>
  );
}
