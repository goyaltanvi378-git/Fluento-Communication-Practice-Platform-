import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, MailCheck, User as UserIcon, XCircle } from 'lucide-react';
import Logo from '../components/ui/Logo';
import ThemeToggle from '../components/ui/ThemeToggle';
import { Notice } from '../components/ui/StateViews';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../services';
import { errorMessage } from '../services/api';
import { validateEmail } from '../utils/helpers';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-wrap">
      <div style={{ position: 'fixed', top: 16, right: 16 }}><ThemeToggle /></div>
      <motion.div className="glass auth-card col gap-l" initial={{ opacity: 0, y: 30, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5 }}>
        <div className="center"><Logo /></div>
        <div className="center">
          <h1 style={{ fontSize: '1.8rem' }}>{title}</h1>
          <p className="muted small" style={{ marginTop: '.4rem' }}>{subtitle}</p>
        </div>
        {children}
        {footer && <div className="center small muted">{footer}</div>}
      </motion.div>
    </div>
  );
}

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
  </svg>
);

/** Real Google sign-in (Google Identity Services) when VITE_GOOGLE_CLIENT_ID is set; otherwise an honest "not configured" button. */
function GoogleButton({ onDone }) {
  const { googleLogin } = useAuth();
  const toast = useToast();
  const holder = useRef(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return undefined;
    let cancelled = false;
    const init = () => {
      if (cancelled || !window.google?.accounts?.id || !holder.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (resp) => {
          try {
            await googleLogin(resp.credential);
            toast.success('Signed in with Google!');
            onDone();
          } catch (err) {
            toast.error(errorMessage(err, 'Google sign-in failed'));
          }
        },
      });
      window.google.accounts.id.renderButton(holder.current, { theme: 'outline', size: 'large', width: holder.current.clientWidth || 340, text: 'continue_with' });
    };
    if (window.google?.accounts?.id) init();
    else {
      let script = document.getElementById('gsi-client');
      if (!script) {
        script = document.createElement('script');
        script.id = 'gsi-client';
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', init);
    }
    return () => { cancelled = true; };
  }, [googleLogin, toast, onDone]);

  return (
    <>
      {GOOGLE_CLIENT_ID ? <div ref={holder} style={{ minHeight: 44, display: 'flex', justifyContent: 'center' }} /> : (
        <button type="button" className="btn btn-block" onClick={() => toast.info('Google sign-in is not configured. Add VITE_GOOGLE_CLIENT_ID (frontend) and GOOGLE_CLIENT_ID (backend).')}>
          <GoogleIcon /> Continue with Google
        </button>
      )}
      <div className="divider">or with email</div>
    </>
  );
}

function PasswordField({ id, label, value, onChange, error, autoComplete, placeholder = 'At least 8 characters, with a number' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <input id={id} className={`input ${error ? 'error' : ''}`} type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} aria-invalid={Boolean(error)} />
        <button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

function TextField({ id, label, icon: Icon, error, ...rest }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <input id={id} className={`input ${error ? 'error' : ''}`} aria-invalid={Boolean(error)} {...rest} />
        {Icon && <span className="eye" style={{ pointerEvents: 'none' }}><Icon size={18} /></span>}
      </div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

const passwordError = (p) => {
  if (p.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Password must include a letter and a number.';
  return '';
};

const Spinner = () => <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />;

export function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const goNext = () => navigate((location.state && location.state.from) || '/app', { replace: true });

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!validateEmail(form.email)) next.email = 'Enter a valid email address.';
    if (!form.password) next.password = 'Password is required.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await login(form.email.trim(), form.password);
      toast.success('Welcome back to Fluento!');
      goNext();
    } catch (err) {
      setErrors({ form: errorMessage(err, 'Could not log in.') });
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue your speaking streak." footer={<>New to Fluento? <Link to="/signup" className="grad-text bold">Create an account</Link></>}>
      <GoogleButton onDone={goNext} />
      <form className="col" onSubmit={submit} noValidate>
        {errors.form && <Notice tone="danger">{errors.form}</Notice>}
        <TextField id="email" label="Email" icon={Mail} type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        <PasswordField id="password" label="Password" autoComplete="current-password" placeholder="Your password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
        <div style={{ textAlign: 'right' }}><Link to="/forgot-password" className="small grad-text bold">Forgot password?</Link></div>
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading ? <Spinner /> : <Lock size={18} />} {loading ? 'Logging in...' : 'Log in'}</button>
      </form>
    </AuthShell>
  );
}

export function Signup() {
  const { signup } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const goNext = () => navigate('/app', { replace: true });

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Please enter your name.';
    if (!validateEmail(form.email)) next.email = 'Enter a valid email address.';
    const pe = passwordError(form.password);
    if (pe) next.password = pe;
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const res = await signup({ name: form.name.trim(), email: form.email.trim(), password: form.password, ref: params.get('ref') || undefined });
      toast.success(res.verificationEmailSent ? 'Account created! Check your email to verify it.' : 'Account created! Let\'s start speaking.');
      if (res.dev?.verifyUrl) console.info('[dev] Email verification link:', res.dev.verifyUrl);
      goNext();
    } catch (err) {
      setErrors({ form: errorMessage(err, 'Could not sign up.') });
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Speak More. Fear Less. Grow Together." footer={<>Already have an account? <Link to="/login" className="grad-text bold">Log in</Link></>}>
      <GoogleButton onDone={goNext} />
      <form className="col" onSubmit={submit} noValidate>
        {errors.form && <Notice tone="danger">{errors.form}</Notice>}
        <TextField id="name" label="Full name" icon={UserIcon} autoComplete="name" placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name} />
        <TextField id="email" label="Email" icon={Mail} type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email} />
        <PasswordField id="password" label="Password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
        <PasswordField id="confirm" label="Confirm password" autoComplete="new-password" placeholder="Repeat your password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading && <Spinner />} {loading ? 'Creating account...' : 'Create account'}</button>
      </form>
    </AuthShell>
  );
}

export function Forgot() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!validateEmail(email)) { setError('Enter a valid email address.'); return; }
    setError('');
    setLoading(true);
    try {
      const res = await authApi.forgot(email.trim());
      if (res.dev?.resetUrl) console.info('[dev] Password reset link:', res.dev.resetUrl);
      setSent(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Forgot password?" subtitle="Enter your email and we'll send reset instructions." footer={<Link to="/login" className="row" style={{ justifyContent: 'center' }}><ArrowLeft size={14} /> Back to log in</Link>}>
      {sent ? (
        <div className="center col" style={{ alignItems: 'center' }}>
          <div className="icon-bubble"><MailCheck size={22} /></div>
          <p className="small">If an account exists for <b>{email}</b>, a reset link is on its way. It expires in 1 hour.</p>
        </div>
      ) : (
        <form className="col" onSubmit={submit} noValidate>
          <TextField id="fp-email" label="Email" icon={Mail} type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} error={error} />
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading && <Spinner />} {loading ? 'Sending...' : 'Send reset link'}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    const pe = passwordError(form.password);
    if (pe) next.password = pe;
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await authApi.reset(token, form.password);
      toast.success('Password updated. Please log in.');
      navigate('/login', { replace: true });
    } catch (err) {
      setErrors({ form: errorMessage(err) });
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="Pick something strong you have not used before." footer={<Link to="/login">Back to log in</Link>}>
      {!token ? <Notice tone="danger">This reset link is missing its token. Request a new one from the Forgot password page.</Notice> : (
        <form className="col" onSubmit={submit} noValidate>
          {errors.form && <Notice tone="danger">{errors.form}</Notice>}
          <PasswordField id="np" label="New password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errors.password} />
          <PasswordField id="npc" label="Confirm new password" autoComplete="new-password" placeholder="Repeat your password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} error={errors.confirm} />
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>{loading && <Spinner />} {loading ? 'Saving...' : 'Update password'}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmail() {
  const [params] = useSearchParams();
  const { refreshUser, isAuthenticated } = useAuth();
  const token = params.get('token') || '';
  const [state, setState] = useState({ status: token ? 'loading' : 'error', message: token ? '' : 'This verification link is missing its token.' });
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    authApi.verify(token)
      .then((r) => { setState({ status: 'ok', message: r.message }); if (isAuthenticated) refreshUser(); })
      .catch((err) => setState({ status: 'error', message: errorMessage(err) }));
  }, [token, isAuthenticated, refreshUser]);

  return (
    <AuthShell title="Email verification" subtitle="" footer={<Link to={isAuthenticated ? '/app' : '/login'}>{isAuthenticated ? 'Go to dashboard' : 'Go to log in'}</Link>}>
      <div className="center col" style={{ alignItems: 'center' }}>
        {state.status === 'loading' && <><Spinner /><p className="muted small">Verifying your email...</p></>}
        {state.status === 'ok' && <><div className="icon-bubble" style={{ color: 'var(--success)' }}><CheckCircle2 size={24} /></div><p>{state.message}</p></>}
        {state.status === 'error' && <><div className="icon-bubble" style={{ color: 'var(--danger)' }}><XCircle size={24} /></div><p>{state.message}</p></>}
      </div>
    </AuthShell>
  );
}
