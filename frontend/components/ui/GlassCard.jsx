import { motion } from 'framer-motion';

/** Floating translucent card with scroll-reveal and optional hover lift. */
export default function GlassCard({ children, className = '', hover = false, delay = 0, tight = false, as = 'div', ...rest }) {
  const Comp = motion[as] || motion.div;
  return (
    <Comp
      className={`glass ${hover ? 'hoverable' : ''} ${tight ? 'tight' : ''} ${className}`}
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      whileHover={hover ? { y: -6 } : undefined}
      {...rest}
    >
      {children}
    </Comp>
  );
}
