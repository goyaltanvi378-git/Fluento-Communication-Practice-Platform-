import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Globe, KeyRound, Loader2, LogOut, Mail, Moon, Sun, User, Volume2 } from 'lucide-react';
import GlassCard from '../components/ui/GlassCard';
import { PageHeader, Switch } from '../components/ui/Misc';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { authApi, userApi } from '../services';
import { errorMessage, tokenStore } from '../services/api';
import { validateEmail } from '../utils/helpers';

const defaults = {
  notifications: { reminder: true, friends: true, rooms: true, weekly: true },
  sound: { effects: true, volume: 70 },
  language: { ui: 'English', native: 'Hindi', accent: 'American' },
};

function Row({ title, text, children }) {
  return <div className="row between" style={{ padding: '.6rem 0', gap: '1rem' }}><div><div className="bold small">{title}</div>{text && <div className="xs muted">{text}</div>}</div>{children}</div>;
}

export default function Settings() {
  const { user, replaceUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState(user.email);
  const [emailErr, setEmailErr] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErr, setPwErr] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const cur = {
    notifications: { ...defaults.notifications, ...(user.settings?.notifications || {}) },
    sound: { ...defaults.sound, ...(user.settings?.sound || {}) },
    language: { ...defaults.language, ...(user.settings?.language || {}) },
  };

  // optimistic update, rolled back if the server rejects it
  const save = async (group, key, value, message) => {
    const previous = user.settings;
    replaceUser({ ...user, settings: { ...cur, [group]: { ...cur[group], [key]: value } } });
    try {
      const { user: u } = await userApi.settings({ [group]: { [key]: value } });
      replaceUser(u);
      if (message) toast.success(message);
    } catch (err) {
      replaceUser({ ...user, settings: previous });
      toast.error(errorMessage(err, 'Could not save that setting.'));
    }
  };

  const saveEmail = async (e) => {
    e.preventDefault();
    if (!validateEmail(email)) { setEmailErr('Enter a valid email address.'); return; }
    if (email.trim().toLowerCase() === user.email) { setEmailErr('That is already your email.'); return; }
    setEmailErr('');
    setEmailBusy(true);
    try { const { user: u } = await userApi.update({ email: email.trim() }); replaceUser(u); toast.success('Email updated. Please verify your new address.'); } catch (err) { setEmailErr(errorMessage(err)); } finally { setEmailBusy(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.next.length < 8 || !/[A-Za-z]/.test(pw.next) || !/\d/.test(pw.next)) { setPwErr('New password needs 8+ characters with a letter and a number.'); return; }
    if (pw.next !== pw.confirm) { setPwErr('New passwords do not match.'); return; }
    setPwErr('');
    setPwBusy(true);
    try {
      const res = await authApi.changePassword({ currentPassword: user.hasPassword ? pw.current : undefined, newPassword: pw.next });
      tokenStore.set(res.token); // old token was revoked by the server
      setPw({ current: '', next: '', confirm: '' });
      toast.success('Password changed. Other devices were signed out.');
    } catch (err) { setPwErr(errorMessage(err)); } finally { setPwBusy(false); }
  };

  const resend = async () => {
    try { const r = await authApi.resend(); if (r.dev?.verifyUrl) console.info('[dev] Email verification link:', r.dev.verifyUrl); toast.info(r.message || 'Verification email requested.'); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <div className="col" style={{ gap: '1.5rem' }}>
      <PageHeader badge="Settings" title="Settings" subtitle="Tune Fluento to the way you like to learn." />
      <div className="grid g-2">
        <GlassCard>
          <div className="card-title"><Sun size={18} /> Appearance</div>
          <div className="chips">
            <button type="button" className={`chip ${theme === 'light' ? 'active' : ''}`} onClick={() => setTheme('light')}><Sun size={13} style={{ verticalAlign: '-2px' }} /> Light</button>
            <button type="button" className={`chip ${theme === 'dark' ? 'active' : ''}`} onClick={() => setTheme('dark')}><Moon size={13} style={{ verticalAlign: '-2px' }} /> Dark</button>
          </div>
          <p className="xs muted mt-1">Saved on this device.</p>
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Bell size={18} /> Notifications</div>
          <Row title="Daily practice reminder"><Switch label="Daily reminder" checked={cur.notifications.reminder} onChange={(v) => save('notifications', 'reminder', v)} /></Row>
          <Row title="Friend requests" text="In-app alerts for requests and acceptances"><Switch label="Friend requests" checked={cur.notifications.friends} onChange={(v) => save('notifications', 'friends', v)} /></Row>
          <Row title="Room invitations" text="Alerts when someone joins or invites you"><Switch label="Room invitations" checked={cur.notifications.rooms} onChange={(v) => save('notifications', 'rooms', v)} /></Row>
          <Row title="Weekly progress report"><Switch label="Weekly report" checked={cur.notifications.weekly} onChange={(v) => save('notifications', 'weekly', v)} /></Row>
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Volume2 size={18} /> Sound</div>
          <Row title="Sound effects"><Switch label="Sound effects" checked={cur.sound.effects} onChange={(v) => save('sound', 'effects', v)} /></Row>
          <div className="field"><label htmlFor="vol">Volume: {cur.sound.volume}%</label><input id="vol" type="range" min="0" max="100" value={cur.sound.volume} onChange={(e) => replaceUser({ ...user, settings: { ...cur, sound: { ...cur.sound, volume: Number(e.target.value) } } })} onMouseUp={(e) => save('sound', 'volume', Number(e.target.value))} onTouchEnd={(e) => save('sound', 'volume', Number(e.target.value))} onKeyUp={(e) => save('sound', 'volume', Number(e.target.value))} disabled={!cur.sound.effects} style={{ accentColor: 'var(--primary)' }} /></div>
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Globe size={18} /> Language</div>
          <div className="col">
            {[['ui', 'Interface language', ['English', 'Hindi', 'Spanish', 'French']], ['native', 'Native language', ['Hindi', 'Spanish', 'French', 'Arabic', 'Mandarin', 'Other']], ['accent', 'Target accent', ['American', 'British', 'Australian', 'Indian']]].map(([key, label, opts]) => (
              <div className="field" key={key}><label htmlFor={`l-${key}`}>{label}</label><select id={`l-${key}`} className="select" value={cur.language[key]} onChange={(e) => save('language', key, e.target.value, `${label} set to ${e.target.value}.`)}>{opts.map((o) => <option key={o}>{o}</option>)}</select></div>
            ))}
          </div>
        </GlassCard>

        <GlassCard>
          <div className="card-title"><Mail size={18} /> Account email</div>
          <form className="col" onSubmit={saveEmail} noValidate>
            <div className="field"><label htmlFor="ae">Email</label><input id="ae" className={`input ${emailErr ? 'error' : ''}`} value={email} onChange={(e) => setEmail(e.target.value)} />{emailErr && <span className="err">{emailErr}</span>}</div>
            <div className="row wrap"><button type="submit" className="btn btn-primary" disabled={emailBusy}>{emailBusy && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />} Update email</button>
              {!user.emailVerified && <button type="button" className="btn" onClick={resend}>Resend verification</button>}</div>
            <p className="xs muted">{user.emailVerified ? 'Your email is verified.' : 'Your email is not verified yet.'}</p>
          </form>
        </GlassCard>

        <GlassCard>
          <div className="card-title"><KeyRound size={18} /> {user.hasPassword ? 'Change password' : 'Set a password'}</div>
          <form className="col" onSubmit={changePassword} noValidate>
            {user.hasPassword && <div className="field"><label htmlFor="cp">Current password</label><input id="cp" type="password" autoComplete="current-password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>}
            <div className="field"><label htmlFor="np">New password</label><input id="np" type="password" autoComplete="new-password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} placeholder="8+ characters, letter and number" /></div>
            <div className="field"><label htmlFor="ncp">Confirm new password</label><input id="ncp" type="password" autoComplete="new-password" className={`input ${pwErr ? 'error' : ''}`} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />{pwErr && <span className="err">{pwErr}</span>}</div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={pwBusy}>{pwBusy && <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />} Update password</button>
          </form>
        </GlassCard>

        <GlassCard style={{ gridColumn: '1 / -1' }}>
          <div className="card-title"><User size={18} /> Session</div>
          <div className="row wrap">
            <button type="button" className="btn" onClick={async () => { await logout(); navigate('/'); }}><LogOut size={16} /> Log out</button>
          </div>
          <p className="xs muted mt-1">Logging out signs you out on every device.</p>
        </GlassCard>
      </div>
    </div>
  );
}
