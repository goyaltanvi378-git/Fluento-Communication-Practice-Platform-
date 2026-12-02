import { useId } from 'react';
import { motion } from 'framer-motion';

export default function CircularProgress({ value = 0, size = 120, stroke = 10, label, sub }) {
  const id = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = size / 2;
  return (
    <div style={{ display: 'grid', placeItems: 'center', gap: '.5rem' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label || 'Score'} ${value} percent`}>
          <defs>
            <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--primary)" />
              <stop offset="100%" stopColor="var(--secondary)" />
            </linearGradient>
          </defs>
          <circle cx={c} cy={c} r={r} fill="none" stroke="var(--chip)" strokeWidth={stroke} />
          <motion.circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            stroke={`url(#g${id})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            transform={`rotate(-90 ${c} ${c})`}
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: Math.min(1, Math.max(0, value / 100)) }}
            viewport={{ once: true }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
          <div>
            <div className="stat-value" style={{ fontSize: size > 110 ? '2rem' : '1.4rem' }}>{value}</div>
            {sub && <div className="xs muted">{sub}</div>}
          </div>
        </div>
      </div>
      {label && <div className="small bold">{label}</div>}
    </div>
  );
}
