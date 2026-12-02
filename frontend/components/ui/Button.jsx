import { motion } from 'framer-motion';

/** Button with tap animation. variant: primary | ghost | danger */
export default function Button({ children, variant = 'ghost', size, block, className = '', icon = false, ...rest }) {
  const cls = ['btn', variant === 'primary' && 'btn-primary', variant === 'danger' && 'btn-danger', size === 'sm' && 'btn-sm', size === 'lg' && 'btn-lg', block && 'btn-block', icon && 'btn-icon', className]
    .filter(Boolean)
    .join(' ');
  return (
    <motion.button whileTap={{ scale: 0.95 }} className={cls} type="button" {...rest}>
      {children}
    </motion.button>
  );
}
