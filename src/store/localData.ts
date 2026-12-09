import { clearSavedDiscovery } from './discoveryPersistence';

/** Device preferences that survive a sign-out (not tied to an account). */
const KEPT_LOCAL_KEYS = new Set([
  'scenaria_theme',
  'scenaria_language',
  'scenaria_accessibility',
  'scenaria_onboarded',
  'scenaria_pwa_prompt_dismissed_until',
  'scenaria_doctor_severity',
  'scenaria_doctor_tone',
]);

/** Account data kept in Web Storage by older versions or by the session (data.md D-09). */
const isAccountLocalKey = (key: string) =>
  key === 'persist:root' || (key.startsWith('scenaria_') && !KEPT_LOCAL_KEYS.has(key));

const isAccountSessionKey = (key: string) => key.startsWith('scenaria_') || key.startsWith('scenaria:');

function removeMatching(storage: Storage | undefined, match: (key: string) => boolean) {
  if (!storage) return;
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key && match(key)) storage.removeItem(key);
  }
}

function safeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window[kind];
  } catch {
    return undefined;
  }
}

/** Drops the redux-persist blob left by older versions (it held a stale copy of every opened project). */
export function removeLegacyPersistedState(): void {
  try {
    safeStorage('localStorage')?.removeItem('persist:root');
  } catch {
    // ignore
  }
}

/**
 * Sign-out: removes everything that belongs to the account from Web Storage (saved stages per project,
 * auto-generation markers, discovery chat, legacy persisted cache). Device preferences are kept.
 */
export function purgeAccountStorage(): void {
  try {
    removeMatching(safeStorage('localStorage'), isAccountLocalKey);
    removeMatching(safeStorage('sessionStorage'), isAccountSessionKey);
    clearSavedDiscovery();
  } catch {
    // Storage unavailable: nothing was stored either.
  }
}
