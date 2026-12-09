import type { DiscoveryState } from './discoverySlice';

/**
 * The discovery chat (idea + messages) survives a reload, so a phone that kills the PWA mid-conversation lands back
 * in the chat. It is kept in sessionStorage under the signed-in user's uid: it never outlives the tab and never
 * leaks to the next account on the device. This replaces redux-persist, which also persisted the whole Firestore
 * cache (data.md D-01, D-12).
 */
const PREFIX = 'scenaria:discovery:';

export const discoveryStorageKey = (uid: string) => `${PREFIX}${uid}`;

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function isDiscoveryState(value: unknown): value is DiscoveryState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<DiscoveryState>;
  return (v.currentIdea === null || typeof v.currentIdea === 'string') && !!v.sessions && typeof v.sessions === 'object';
}

export function loadDiscovery(uid: string): DiscoveryState | null {
  const raw = storage()?.getItem(discoveryStorageKey(uid));
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isDiscoveryState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveDiscovery(uid: string, state: DiscoveryState): void {
  const s = storage();
  if (!s) return;
  try {
    if (state.currentIdea === null && Object.keys(state.sessions).length === 0) {
      s.removeItem(discoveryStorageKey(uid));
    } else {
      s.setItem(discoveryStorageKey(uid), JSON.stringify(state));
    }
  } catch {
    // Quota or private mode: the chat simply does not survive a reload.
  }
}

/** Removes every saved discovery state (all uids) from this tab. */
export function clearSavedDiscovery(): void {
  const s = storage();
  if (!s) return;
  for (let i = s.length - 1; i >= 0; i--) {
    const key = s.key(i);
    if (key?.startsWith(PREFIX)) s.removeItem(key);
  }
}
