import { useRef, useState } from 'react';
import { Camera, Check, Clock, Flame, Loader2, Lock, Medal, Mic, Save, Star, Swords, Trash2, Trophy, Users, Zap } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import { Avatar, PageHeader } from '../components/ui/Misc';
import { LoadingBlock } from '../components/ui/StateViews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useAsync from '../hooks/useAsync';
import { dashboardApi, userApi } from '../services';
import { assetUrl, errorMessage } from '../services/api';

const levels = ['Beginner', 'Intermediate', 'Advanced'];
const badgeIcons = { mic: Mic, flame: Flame, swords: Swords, zap: Zap, users: Users, trophy: Trophy, star: Star };
const MAX_IMAGE = 2 * 1024 * 1024;

export default function Profile() {
  const { user, replaceUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef(null);
  const dash = useAsync(() => dashboardApi.summary(), []);
  const [form, setForm] = useState({ name: user.name, username: user.username, bio: user.bio || '', level: user.level });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const onFile = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Please choose a JPG, PNG or WebP image.'); return; }
    if (file.size > MAX_IMAGE) { toast.error('Image is too large. Please choose one under 2 MB.'); return; }
    setUploading(true);
    try { const { user: u } = await userApi.avatar(file); replaceUser(u); toast.success('Profile picture updated!'); } catch (err) { toast.error(errorMessage(err)); } finally { setUploading(false); }
  };

  const removePhoto = async () => {
    setUploading(true);
    try { const { user: u } = await userApi.removeAvatar(); replaceUser(u); toast.success('Profile picture removed.'); } catch (err) { toast.error(errorMessage(err)); } finally { setUploading(false); }
  };

  const save = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Name must be at least 2 characters.';
    if (!/^[a-zA-Z0-9_.]{3,20}$/.test(form.username)) next.username = '3-20 letters, numbers, dots or underscores.';
    if (form.bio.length > 160) next.bio = 'Bio must be 160 characters or fewer.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const { user: u } = await userApi.update({ name: form.name.trim(), username: form.username.toLowerCase(), bio: form.bio.trim(), level: form.level });
      replaceUser(u);
      toast.success('Profile saved!');
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const s = dash.data?.stats;
  const personal = [
    { icon: Mic, label: 'Total sessions', value: s?.totalSessions ?? user.totalSessions },
    { icon: Clock, label: 'Speaking minutes', value: s?.totalSpeakingMinutes ?? Math.round(user.totalSpeakingMinutes) },
    { icon: Flame, label: 'Day streak', value: s?.streak ?? user.streak },
    { icon: Star, label: 'XP points', value: (s?.xp ?? user.xp).toLocaleString() },
  ];

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="Profile" title="Your profile" subtitle="Make it yours - this is how friends see you." />
      <div className="grid g-main">
        <GlassCard>
          <div className="row wrap" style={{ gap: '1.4rem', marginBottom: '1.4rem' }}>
            <div style={{ position: 'relative' }}>
              <Avatar name={user.name} src={assetUrl(user.profileImage)} size="xl" />
              <button type="button" className="btn btn-icon btn-sm btn-primary" style={{ position: 'absolute', right: -6, bottom: -4 }} onClick={() => fileRef.current && fileRef.current.click()} disabled={uploading} aria-label="Change profile picture">{uploading ? <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> : <Camera size={15} />}</button>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={onFile} />
            </div>
            <div><h2>{user.name}</h2><div className="muted small">@{user.username}</div><div className="row gap-s mt-1"><span className="badge">{user.level}</span>{user.emailVerified ? <span className="badge success"><Check size={12} /> Email verified</span> : <span className="badge warn">Email not verified</span>}</div>
              {user.profileImage && <button type="button" className="btn btn-sm mt-1" onClick={removePhoto} disabled={uploading}><Trash2 size={13} /> Remove photo</button>}</div>
          </div>
          <form className="col" onSubmit={save} noValidate>
            {errors.form && <div role="alert" className="demo-note" style={{ borderColor: 'var(--danger)' }}>{errors.form}</div>}
            <div className="grid g-2">
              <div className="field"><label htmlFor="pn">Full name</label><input id="pn" className={`input ${errors.name ? 'error' : ''}`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />{errors.name && <span className="err">{errors.name}</span>}</div>
              <div className="field"><label htmlFor="pu">Username</label><input id="pu" className={`input ${errors.username ? 'error' : ''}`} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />{errors.username && <span className="err">{errors.username}</span>}</div>
            </div>
            <div className="field"><label htmlFor="pb">Bio <span className="muted xs">({form.bio.length}/160)</span></label><textarea id="pb" className={`textarea ${errors.bio ? 'error' : ''}`} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />{errors.bio && <span className="err">{errors.bio}</span>}</div>
            <div className="field"><label>Speaking level</label><div className="chips">{levels.map((l) => <button key={l} type="button" className={`chip ${form.level === l ? 'active' : ''}`} onClick={() => setForm({ ...form, level: l })}>{l}</button>)}</div></div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={saving}>{saving ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={16} />} Save changes</button>
          </form>
        </GlassCard>

        <div className="col" style={{ gap: '1.25rem' }}>
          <GlassCard>
            <div className="card-title"><Medal size={18} /> Personal statistics</div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '.8rem' }}>
              {personal.map((p) => <div key={p.label} className="glass tight"><p.icon size={18} color="var(--primary)" /><div className="stat-value" style={{ fontSize: '1.5rem', marginTop: '.4rem' }}>{p.value}</div><div className="xs muted">{p.label}</div></div>)}
            </div>
          </GlassCard>
          <GlassCard>
            <div className="card-title"><Trophy size={18} /> Achievements</div>
            {!dash.data ? <LoadingBlock text="Loading..." /> : (
              <div className="col gap-s">{dash.data.achievements.map((b) => { const I = badgeIcons[b.icon] || Medal; return (
                <div key={b.badge} className="list-item" style={{ opacity: b.earned ? 1 : 0.5 }}><div className="icon-bubble">{b.earned ? <I size={20} /> : <Lock size={18} />}</div><div className="grow"><div className="bold small">{b.name}</div><div className="xs muted">{b.description}</div></div>{b.earned && <Check size={16} color="var(--success)" />}</div>
              ); })}</div>
            )}
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
