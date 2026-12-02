import { useEffect, useState } from 'react';
import { Copy, Link2, Loader2, Search, UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import Tabs from '../components/ui/Tabs';
import { Avatar, EmptyState, PageHeader } from '../components/ui/Misc';
import { ErrorState, LoadingBlock } from '../components/ui/StateViews';
import useAsync from '../hooks/useAsync';
import { friendApi } from '../services';
import { assetUrl, errorMessage } from '../services/api';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { copyText } from '../utils/helpers';

export default function Friends() {
  const toast = useToast();
  const { notifications } = useRealtime();
  const { refreshUser } = useAuth();
  const friends = useAsync(() => friendApi.list(), []);
  const reqs = useAsync(() => friendApi.requests(), []);
  const invite = useAsync(() => friendApi.inviteLink(), []);
  const [tab, setTab] = useState('friends');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState('');

  // live refresh when a friend-related notification arrives over Socket.IO
  const latest = notifications[0]?.id;
  useEffect(() => {
    const n = notifications[0];
    if (n && (n.type === 'friend_request' || n.type === 'friend_accepted')) { friends.reload(); reqs.reload(); }
  }, [latest]); // eslint-disable-line react-hooks/exhaustive-deps

  const incoming = reqs.data?.incoming || [];
  const outgoing = reqs.data?.outgoing || [];
  const list = (friends.data?.friends || []).filter((f) => `${f.name} ${f.username}`.toLowerCase().includes(query.toLowerCase()));

  const act = async (key, fn, okMsg, after) => {
    setBusy(key);
    try { const r = await fn(); toast.success(okMsg || r?.message || 'Done'); if (after) await after(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  };
  const refreshAll = async () => { await Promise.all([friends.reload(), reqs.reload(), refreshUser()]); };

  const doSearch = async (e) => {
    e.preventDefault();
    if (search.trim().length < 2) { toast.error('Type at least 2 characters to search.'); return; }
    setSearching(true);
    try { setResults((await friendApi.search(search.trim())).users); } catch (err) { toast.error(errorMessage(err)); } finally { setSearching(false); }
  };

  const sendRequest = (u) => act(`req-${u.id}`, () => friendApi.request({ userId: u.id }), undefined, async () => {
    setResults((l) => l.map((x) => (x.id === u.id ? { ...x, relation: 'pending_sent' } : x)));
    await refreshAll();
  });

  const copy = async () => { const ok = await copyText(invite.data.link); if (ok) toast.success('Invite link copied!'); else toast.error('Could not copy the link.'); };

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="Friends" title="Practise with friends" subtitle="Friends keep you motivated and consistent.">
        <Tabs id="fr" value={tab} onChange={setTab} tabs={[{ value: 'friends', label: `Friends (${friends.data?.friends.length ?? 0})` }, { value: 'requests', label: `Requests (${incoming.length})` }, { value: 'add', label: 'Add friend' }]} />
      </PageHeader>

      {tab === 'friends' && (
        friends.loading && !friends.data ? <LoadingBlock text="Loading friends..." /> : friends.error && !friends.data ? <ErrorState message={friends.error} onRetry={friends.reload} /> : (
          <>
            <div className="input-wrap"><input className="input" placeholder="Search your friends..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search friends" /><span className="eye" style={{ pointerEvents: 'none' }}><Search size={18} /></span></div>
            {list.length === 0 ? <GlassCard><EmptyState icon={Users} title={query ? 'No friends match your search' : 'No friends yet'} text="Use the Add friend tab to find people and send requests." /></GlassCard> : (
              <div className="grid g-auto-lg">
                {list.map((f, i) => (
                  <GlassCard key={f.id} hover delay={i * 0.04}>
                    <div className="row"><Avatar name={f.name} src={assetUrl(f.profileImage)} online={f.online} size="lg" /><div className="grow"><div className="bold">{f.name}</div><div className="xs muted">@{f.username} &middot; {f.online ? 'Online' : 'Offline'}</div><div className="xs muted">{f.level} &middot; {f.xp.toLocaleString()} XP &middot; {f.streak}d streak</div></div></div>
                    <div className="row mt-2"><button type="button" className="btn btn-sm grow" disabled={busy === `rm-${f.id}`} onClick={() => { if (window.confirm(`Remove ${f.name} from your friends?`)) act(`rm-${f.id}`, () => friendApi.remove(f.id), `${f.name} removed.`, refreshAll); }}><UserX size={14} /> Remove</button></div>
                  </GlassCard>
                ))}
              </div>
            )}
          </>
        )
      )}

      {tab === 'requests' && (
        <GlassCard>
          <div className="card-title"><UserCheck size={18} /> Incoming requests</div>
          {incoming.length === 0 ? <EmptyState icon={UserCheck} title="No pending requests" text="New friend requests will show up here in real time." /> : (
            <div className="col gap-s">{incoming.map((r) => (
              <div key={r.id} className="list-item"><Avatar name={r.user.name} src={assetUrl(r.user.profileImage)} /><div className="grow"><div className="bold small">{r.user.name}</div><div className="xs muted">@{r.user.username} &middot; {r.user.level}</div></div>
                <button type="button" className="btn btn-primary btn-sm" disabled={busy === r.id} onClick={() => act(r.id, () => friendApi.accept(r.id), 'Friend request accepted!', refreshAll)}><UserCheck size={14} /> Accept</button>
                <button type="button" className="btn btn-sm" disabled={busy === r.id} onClick={() => act(r.id, () => friendApi.reject(r.id), 'Request declined.', refreshAll)}>Decline</button></div>
            ))}</div>
          )}
          {outgoing.length > 0 && <><div className="card-title mt-3">Sent requests</div><div className="col gap-s">{outgoing.map((r) => (
            <div key={r.id} className="list-item"><Avatar name={r.user.name} src={assetUrl(r.user.profileImage)} size="sm" /><div className="grow bold small">@{r.user.username}</div><span className="badge">pending</span><button type="button" className="btn btn-sm" onClick={() => act(r.id, () => friendApi.cancel(r.id), 'Request cancelled.', refreshAll)}>Cancel</button></div>
          ))}</div></>}
        </GlassCard>
      )}

      {tab === 'add' && (
        <div className="grid g-2">
          <GlassCard>
            <div className="card-title"><UserPlus size={18} /> Find people</div>
            <form className="row" onSubmit={doSearch}>
              <input className="input" placeholder="Search by name or username" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" />
              <button type="submit" className="btn btn-primary" disabled={searching}>{searching ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Search size={16} />}</button>
            </form>
            <div className="col gap-s mt-2">
              {results === null ? <p className="muted small">Search for a friend by their name or @username.</p> : results.length === 0 ? <EmptyState icon={Search} title="No users found" text="Check the spelling or try a different name." /> : results.map((u) => (
                <div key={u.id} className="list-item"><Avatar name={u.name} src={assetUrl(u.profileImage)} size="sm" /><div className="grow"><div className="bold small">{u.name}</div><div className="xs muted">@{u.username} &middot; {u.level}</div></div>
                  {u.relation === 'none' && <button type="button" className="btn btn-sm" disabled={busy === `req-${u.id}`} onClick={() => sendRequest(u)}><UserPlus size={13} /> Add</button>}
                  {u.relation === 'friend' && <span className="badge success">Friends</span>}
                  {u.relation === 'pending_sent' && <span className="badge">Request sent</span>}
                  {u.relation === 'pending_received' && <button type="button" className="btn btn-sm btn-primary" onClick={() => setTab('requests')}>Respond</button>}
                </div>
              ))}
            </div>
          </GlassCard>
          <GlassCard>
            <div className="card-title"><Link2 size={18} /> Invite through a link</div>
            <p className="muted small" style={{ marginBottom: '1rem' }}>Share your personal link so friends can join Fluento and find you.</p>
            {invite.data ? <div className="row"><input className="input" readOnly value={invite.data.link} aria-label="Invite link" onFocus={(e) => e.target.select()} /><button type="button" className="btn btn-primary btn-icon" onClick={copy} aria-label="Copy invite link"><Copy size={16} /></button></div> : <p className="muted small">{invite.error || 'Loading your link...'}</p>}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
