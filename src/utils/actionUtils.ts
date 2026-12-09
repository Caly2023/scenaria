import i18n from '../i18n';
import { aiErrorKey, isAiError } from '../services/ai/errors';
import type { ToastFn } from '../types';

/**
 * User-facing message for any error thrown by the data or AI layer, in the current language.
 * - AI errors (`AiError`): `errors.ai.<CODE>` (IMAGE_REQUIRES_BILLING is shown as such, with no retry).
 * - Firestore errors and `DataError`s: by their `code`.
 */
export function errorMessage(error: unknown): string {
  if (isAiError(error)) return i18n.t(aiErrorKey(error));
  const code = (error as { code?: unknown } | null)?.code;
  switch (code) {
    case 'permission-denied':
    case 'unauthenticated':
      return i18n.t('notifications.permissionDenied');
    case 'not-found':
      return i18n.t('notifications.notFound');
    case 'unavailable':
    case 'deadline-exceeded':
      return i18n.t('notifications.network');
    case 'resource-exhausted':
      return i18n.t('notifications.quota');
    default:
      return i18n.t('notifications.genericError');
  }
}

interface AsyncActionOptions {
  addToast: ToastFn;
  /** Busy flag of this action (`isTyping` stays true while any flag is up), e.g. `useBusy().flag('character')`. */
  setBusy?: (busy: boolean) => void;
  setRefiningId?: (id: string | null) => void;
  refiningId?: string;
}

/**
 * Runs an async action with its busy flag and refining id set, and shows its error (localised) as a toast.
 * No success toast: the result is visible on screen.
 */
export async function runAsyncAction<T>(action: () => Promise<T>, options: AsyncActionOptions): Promise<T | null> {
  const { setBusy, setRefiningId, addToast, refiningId } = options;
  setBusy?.(true);
  if (setRefiningId && refiningId) setRefiningId(refiningId);
  try {
    return await action();
  } catch (error) {
    console.error('[action]', error);
    addToast(errorMessage(error), 'error');
    return null;
  } finally {
    setBusy?.(false);
    setRefiningId?.(null);
  }
}
