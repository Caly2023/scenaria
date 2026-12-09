import { createContext, useCallback, useContext, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { Toast, ToastFn } from '../types';

interface ToastActions {
  /** `addToast(message, type, action?)`; `success` toasts are dropped (product rule: only real errors). */
  addToast: ToastFn;
  dismissToast: (id: string) => void;
  /** For ToastManager's current props (it removes toasts itself). */
  setToasts: Dispatch<SetStateAction<Toast[]>>;
}

const ToastListContext = createContext<Toast[] | undefined>(undefined);
const ToastActionsContext = createContext<ToastActions | undefined>(undefined);

const DURATION_MS = 5000;
/** A toast with a button (« Réessayer ») stays longer so it can be reached. */
const ACTION_DURATION_MS = 10000;

/**
 * Toasts live in their own context, so showing one re-renders only the toast list, not the project tree.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const addToast = useCallback<ToastFn>((message, type, action) => {
    if (type === 'success') return;
    counter.current += 1;
    const id = `toast-${counter.current}`;
    setToasts((prev) => [...prev.filter((t) => t.message !== message), { id, message, type, action }]);
    setTimeout(() => dismissToast(id), action ? ACTION_DURATION_MS : DURATION_MS);
  }, [dismissToast]);

  const actions = useMemo(() => ({ addToast, dismissToast, setToasts }), [addToast, dismissToast]);

  return (
    <ToastActionsContext.Provider value={actions}>
      <ToastListContext.Provider value={toasts}>{children}</ToastListContext.Provider>
    </ToastActionsContext.Provider>
  );
}

/** Stable toast functions; components using only these never re-render on a new toast. */
export function useToast(): ToastActions {
  const ctx = useContext(ToastActionsContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
}

/** The visible toasts (for ToastManager). */
export function useToasts(): Toast[] {
  const ctx = useContext(ToastListContext);
  if (!ctx) throw new Error('useToasts must be used within a ToastProvider');
  return ctx;
}
