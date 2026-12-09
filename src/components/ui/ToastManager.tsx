import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle } from 'lucide-react';
import type { Toast } from '@/types';

/**
 * Short notices (offline, an action that failed). Successes are not announced:
 * the screen itself shows that it worked.
 */
export function ToastManager({ toasts }: { toasts: Toast[] }) {
  const visible = toasts.filter((toast) => toast.type !== 'success');
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 z-[5100] flex flex-col items-center gap-2 md:inset-x-auto md:bottom-8 md:right-8 md:items-end"
      style={{ bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' }}
    >
      <AnimatePresence>
        {visible.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="flex max-w-[420px] items-center gap-3 rounded-2xl border border-white/10 bg-[#1c1c1c] px-4 py-3 text-subhead text-white shadow-2xl"
          >
            {toast.type === 'error' && <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-400" />}
            <p>{toast.message}</p>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
