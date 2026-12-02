import { AlertTriangle, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { initials } from '../../utils/helpers';

export function PageHeader({ title, subtitle, children, badge }) {
  return (
    <div className="page-head">
      <div>
        {badge && <span className="badge" style={{ marginBottom: '.6rem' }}>{badge}</span>}
        <h1>{title}</h1>
        {subtitle && <p className="muted" style={{ marginTop: '.4rem' }}>{subtitle}</p>}
      </div>
      {children && <div className="row wrap">{children}</div>}
    </div>
  );
}

export function DemoNote({ children }) {
  return (
    <div className="demo-note" role="note">
      <AlertTriangle size={16} />
      <div>{children}</div>
    </div>
  );
}

export function Avatar({ name, src, size = '', online }) {
  return (
    <span className="avatar-wrap">
      {src ? <img src={src} alt={name} className={`avatar ${size}`} /> : <span className={`avatar ${size}`} aria-label={name}>{initials(name)}</span>}
      {online !== undefined && <span className={`dot ${online ? 'online' : ''}`} title={online ? 'Online' : 'Offline'} />}
    </span>
  );
}

export function Switch({ checked, onChange, label }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`switch ${checked ? 'on' : ''}`} onClick={() => onChange(!checked)} />;
}

export function Modal({ open, onClose, title, children }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            className="glass modal"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--glass-strong)' }}
          >
            <div className="row between" style={{ marginBottom: '1rem' }}>
              <h3>{title}</h3>
              <button type="button" className="btn btn-icon btn-sm" onClick={onClose} aria-label="Close"><X size={16} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function EmptyState({ icon: Icon, title, text }) {
  return (
    <div className="center" style={{ padding: '2rem 1rem' }}>
      {Icon && <div className="icon-bubble" style={{ margin: '0 auto 1rem' }}><Icon size={22} /></div>}
      <div className="bold">{title}</div>
      <div className="muted small">{text}</div>
    </div>
  );
}
