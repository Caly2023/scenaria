import type { DiscoveryState } from './discoverySlice';

/**
 * The discovery chat (idea + messages, and the answer being written) survives
 * the app being closed: a phone that kills the PWA mid-conversation, or a user
 * who leaves and comes back the next day, lands back in the chat and gets the
 * answer the server finished meanwhile. It is kept in localStorage under the
 * signed-in user's uid, so it never leaks to the next account on the device,
 * is removed at sign-out (localData.ts) and forgotten after a week.
 * (Older versions used sessionStorage: read once, then moved.)
 */
const PREFIX = 'scenaria:discovery:';

/** A conversation left alone this long is forgotten. */
export const DISCOVERY_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const discoveryStorageKey = (uid: string) => `${PREFIX}${uid}`;

function storage(kind: 'localStorage' | 'sessionStorage' = 'localStorage'): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window[kind];
  } catch {
    return null;
  }
}

function isDiscoveryState(value: unknown): value is DiscoveryState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<DiscoveryState>;
  return (v.currentIdea === null || typeof v.currentIdea === 'string') && !!v.sessions && typeof v.sessions === 'object';
}

/** Drops the conversations not touched for a week. */
export function withoutStaleSessions(state: DiscoveryState, now = Date.now()): DiscoveryState {
  const sessions = Object.fromEntries(
    Object.entries(state.sessions).filter(([, session]) => now - (session?.updatedAt ?? 0) < DISCOVERY_MAX_AGE_MS),
  );
  const currentKey = state.currentIdea?.substring(0, 50);
  const currentWasDropped = currentKey !== undefined && currentKey in state.sessions && !(currentKey in sessions);
  return { sessions, currentIdea: currentWasDropped ? null : state.currentIdea };
}

export function loadDiscovery(uid: string): DiscoveryState | null {
  const key = discoveryStorageKey(uid);
  const raw = storage()?.getItem(key) ?? storage('sessionStorage')?.getItem(key);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isDiscoveryState(parsed) ? withoutStaleSessions(parsed) : null;
  } catch {
    return null;
  }
}

export function saveDiscovery(uid: string, state: DiscoveryState): void {
  const s = storage();
  if (!s) return;
  try {
    storage('sessionStorage')?.removeItem(discoveryStorageKey(uid));
    if (state.currentIdea === null && Object.keys(state.sessions).length === 0) {
      s.removeItem(discoveryStorageKey(uid));
    } else {
      s.setItem(discoveryStorageKey(uid), JSON.stringify(state));
    }
  } catch {
    // Quota or private mode: the chat simply does not survive a reload.
  }
}

/** Removes every saved discovery state (all uids) from this device. */
export function clearSavedDiscovery(): void {
  for (const s of [storage(), storage('sessionStorage')]) {
    if (!s) continue;
    for (let i = s.length - 1; i >= 0; i--) {
      const key = s.key(i);
      if (key?.startsWith(PREFIX)) s.removeItem(key);
    }
  }
}
