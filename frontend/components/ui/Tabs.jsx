import { motion } from 'framer-motion';

export default function Tabs({ id, tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => {
        const tab = typeof t === 'string' ? { value: t, label: t } : t;
        const active = tab.value === value;
        return (
          <button key={tab.value} type="button" role="tab" aria-selected={active} className={`tab ${active ? 'active' : ''}`} onClick={() => onChange(tab.value)}>
            {active && <motion.span layoutId={`pill-${id}`} className="pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
