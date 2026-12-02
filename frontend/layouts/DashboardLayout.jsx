import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, BarChart3, Briefcase, Flame, Home, LogOut, Mail, Menu, Mic, Settings, Swords, TrendingUp, Trophy, User, UserPlus, Users, X } from 'lucide-react';
import Logo from '../components/ui/Logo';
import ThemeToggle from '../components/ui/ThemeToggle';
import { Avatar } from '../components/ui/Misc';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useRealtime } from '../context/RealtimeContext';
import { authApi } from '../services';
import { assetUrl, errorMessage } from '../services/api';

const links = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/practice', label: 'Practice Studio', icon: Mic },
  { to: '/app/rooms', label: 'Group Rooms', icon: Users },
  { to: '/app/debate', label: 'Debate Arena', icon: Swords },
  { to: '/app/interview', label: 'AI Interview', icon: Briefcase },
  { to: '/app/analysis', label: 'AI Analysis', icon: BarChart3 },
  { to: '/app/progress', label: 'My Progress', icon: TrendingUp },
  { to: '/app/leaderboard', label: 'Leaderboard', icon: Trophy },
  { to: '/app/friends', label: 'Friends', icon: UserPlus },
  { to: '/app/profile', label: 'Profile', icon: User },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

export default function DashboardLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const toast = useToast();
  const { notifications, unread, markRead, markAllRead } = useRealtime();
  const [bellOpen, setBellOpen] = useState(false);
  const [resending, setResending] = useState(false);
  const streak = user?.streak || 0;

  useEffect(() => { setOpen(false); setBellOpen(false); }, [location.pathname]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = async () => {
    await logout();
    toast.info('You have been logged out.');
    navigate('/');
  };

  const resend = async () => {
    setResending(true);
    try {
      const r = await authApi.resend();
      if (r.dev?.verifyUrl) console.info('[dev] Email verification link:', r.dev.verifyUrl);
      toast.info(r.message || 'Verification email requested.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const onNotificationClick = (n) => {
    if (!n.read) markRead(n.id);
    setBellOpen(false);
    if (n.type === 'friend_request' || n.type === 'friend_accepted') navigate('/app/friends');
    else if (n.type === 'room_invite' && n.data?.code) navigate(`/app/rooms?code=${n.data.code}`);
    else if (n.type === 'room_invite' && n.data?.debateId) navigate(`/app/debate?join=${n.data.debateId}`);
    else if (n.type === 'achievement') navigate('/app/progress');
  };

  return (
    <div className="shell">
      {open && <div className="scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="row between">
          <Logo to="/app" />
          <button type="button" className="btn btn-icon btn-sm menu-btn" onClick={() => setOpen(false)} aria-label="Close menu"><X size={16} /></button>
        </div>
        <nav className="nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <l.icon size={19} />
              <span>{l.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-card">
          <div className="row gap-s"><Flame size={18} color="#ff8a3c" /><span className="bold">{streak}-day streak</span></div>
          <p className="xs muted" style={{ margin: '.4rem 0 .7rem' }}>Speak for one minute today to keep it alive.</p>
          <button type="button" className="btn btn-primary btn-sm btn-block" onClick={() => navigate('/app/practice')}>Practise now</button>
        </div>
        <button type="button" className="btn btn-sm" onClick={handleLogout}><LogOut size={15} /> Log out</button>
      </aside>

      <div className="main">
        <header className="topbar">
          <button type="button" className="btn btn-icon menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="grow" />
          <span className="badge hide-sm"><Flame size={14} /> {streak} day streak</span>
          <div style={{ position: 'relative' }}>
            <button type="button" className="btn btn-icon" onClick={() => setBellOpen((o) => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={bellOpen} style={{ position: 'relative' }}>
              <Bell size={18} />
              {unread > 0 && <span style={{ position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, background: 'var(--danger)', color: '#fff', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center', padding: '0 4px' }}>{unread > 9 ? '9+' : unread}</span>}
            </button>
            {bellOpen && (
              <div className="glass" style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 'min(340px, 88vw)', maxHeight: 380, overflowY: 'auto', zIndex: 80, background: 'var(--glass-strong)', padding: '.8rem' }}>
                <div className="row between" style={{ marginBottom: '.5rem' }}>
                  <b>Notifications</b>
                  {unread > 0 && <button type="button" className="btn btn-sm" onClick={markAllRead}>Mark all read</button>}
                </div>
                {notifications.length === 0 ? <p className="muted small center" style={{ padding: '1rem' }}>You are all caught up.</p> : notifications.map((n) => (
                  <button key={n.id} type="button" className="list-item" onClick={() => onNotificationClick(n)} style={{ width: '100%', textAlign: 'left', background: n.read ? 'none' : 'var(--chip)', border: 'none', cursor: 'pointer', font: 'inherit', color: 'inherit' }}>
                    <div className="grow"><div className="bold small">{n.title}</div><div className="xs muted">{n.message}</div></div>
                    {!n.read && <span className="dot online" style={{ position: 'static' }} />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <ThemeToggle />
          <button type="button" onClick={() => navigate('/app/profile')} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }} aria-label="Open profile">
            <Avatar name={user?.name || 'User'} src={assetUrl(user?.profileImage)} />
          </button>
        </header>
        {user && !user.emailVerified && (
          <div className="demo-note" style={{ margin: '1rem clamp(1rem, 3vw, 2rem) 0' }} role="status">
            <Mail size={16} />
            <div className="row wrap" style={{ gap: '.6rem' }}>
              <span>Please verify your email address to secure your account.</span>
              <button type="button" className="btn btn-sm" onClick={resend} disabled={resending}>{resending ? 'Sending...' : 'Resend email'}</button>
            </div>
          </div>
        )}
        <main className="content">
          <AnimatePresence mode="wait">
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
