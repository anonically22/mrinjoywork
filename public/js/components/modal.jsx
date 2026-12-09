import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { CornerMarkers } from './brand.jsx';

export function Modal({ open, onClose, title, eyebrow, children }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
        >
          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? {} : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-navy/45 backdrop-blur-[2px]"
          />
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? {} : { opacity: 0, y: 6, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg bg-surface border border-navy p-6 sm:p-8 shadow-lg max-h-[90vh] overflow-y-auto"
          >
            <CornerMarkers />
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                {eyebrow && (
                  <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-blue">
                    {eyebrow}
                  </p>
                )}
                <h2 id="modal-title" className="text-2xl font-display text-navy mt-0.5">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="text-lg leading-none text-blue hover:text-navy cursor-pointer px-1"
              >
                ×
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
