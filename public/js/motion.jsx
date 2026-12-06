import { motion, useReducedMotion } from 'framer-motion';

const EASE_PREMIUM = [0.22, 1, 0.36, 1];

export function FadeSlideView({ children, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.22, ease: EASE_PREMIUM }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerList({ children, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : 'hidden'}
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: reduce ? {} : { staggerChildren: 0.04 }
        }
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      variants={
        reduce
          ? {}
          : {
              hidden: { opacity: 0, y: 6 },
              visible: {
                opacity: 1,
                y: 0,
                transition: { duration: 0.2, ease: EASE_PREMIUM }
              }
            }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function PressButton({ children, className = '', ...props }) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      whileTap={reduce || props.disabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.12 }}
      className={className}
      {...props}
    >
      {children}
    </motion.button>
  );
}
