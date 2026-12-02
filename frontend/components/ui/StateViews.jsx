import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';

export function LoadingBlock({ text = 'Loading...' }) {
  return (
    <div className="glass center" style={{ padding: '3rem 1rem' }} role="status" aria-live="polite">
      <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--primary)' }} />
      <p className="muted small mt-1">{text}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="glass center col" style={{ alignItems: 'center', padding: '2.5rem 1rem' }} role="alert">
      <div className="icon-bubble" style={{ color: 'var(--danger)' }}><AlertCircle size={22} /></div>
      <div className="bold">Something went wrong</div>
      <p className="muted small" style={{ maxWidth: 420 }}>{message}</p>
      {onRetry && <button type="button" className="btn btn-sm" onClick={onRetry}><RefreshCw size={14} /> Try again</button>}
    </div>
  );
}

export function Notice({ tone = 'warn', children }) {
  return (
    <div className="demo-note" role="note" style={tone === 'danger' ? { borderColor: 'var(--danger)', background: 'rgba(240,82,91,.1)' } : undefined}>
      <AlertCircle size={16} color={tone === 'danger' ? 'var(--danger)' : undefined} />
      <div>{children}</div>
    </div>
  );
}
