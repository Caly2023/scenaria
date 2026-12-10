import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { useToast, useToasts } from '@/contexts/ToastContext';

/**
 * Short notices (offline, an action that failed), with « Réessayer » when the
 * action can be retried. Successes are never announced: the screen shows it.
 */
export function ToastManager() {
  const toasts = useToasts();
  const { dismissToast } = useToast();
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 z-[5100] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-8 md:right-8 md:items-end"
      style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <AnimatePresence>
        {toasts
          .filter((toast) => toast.type !== 'success')
          .map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="pointer-events-auto flex max-w-[420px] items-center gap-3 rounded-2xl border border-white/10 bg-[#1c1c1c] py-3 pl-4 pr-3 text-subhead text-white shadow-2xl"
            >
              {toast.type === 'error' && <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-400" />}
              <p className="flex-1">{toast.message}</p>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismissToast(toast.id);
                  }}
                  className="flex-shrink-0 border-none bg-transparent px-1 font-semibold text-gold active:opacity-70"
                >
                  {toast.action.label}
                </button>
              )}
            </motion.div>
          ))}
      </AnimatePresence>
    </div>
  );
}
