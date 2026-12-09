import { copyWithStructuralSharing } from '@reduxjs/toolkit/query';

/**
 * One Firestore realtime listener per RTK Query cache entry, opened by the endpoint's `queryFn` and resolved
 * from its FIRST snapshot (one billed read per document, instead of a `getDocs` followed by an `onSnapshot`).
 * `onCacheEntryAdded` then forwards the following snapshots into the cache and releases the listener when the
 * cache entry is removed.
 *
 * Unchanged documents keep their object identity across snapshots (structural sharing), so memoised components
 * only re-render for the documents that changed.
 */
export type Subscribe<T> = (next: (value: T) => void, fail: (error: unknown) => void) => () => void;

interface Waiter<T> {
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
}

interface Entry<T> {
  unsubscribe: (() => void) | null;
  hasValue: boolean;
  value: T | undefined;
  /** Last value handed to the cache, so a listener attached late only receives newer snapshots. */
  delivered: T | undefined;
  waiters: Waiter<T>[];
  listeners: Set<(value: T) => void>;
  errorListeners: Set<(error: unknown) => void>;
}

const entries = new Map<string, Entry<unknown>>();

function getEntry<T>(key: string): Entry<T> {
  let entry = entries.get(key) as Entry<T> | undefined;
  if (!entry) {
    entry = {
      unsubscribe: null,
      hasValue: false,
      value: undefined,
      delivered: undefined,
      waiters: [],
      listeners: new Set(),
      errorListeners: new Set(),
    };
    entries.set(key, entry as Entry<unknown>);
  }
  return entry;
}

function start<T>(entry: Entry<T>, subscribe: Subscribe<T>) {
  let active = true;
  const stop = subscribe(
    (next) => {
      if (!active) return;
      const value = entry.hasValue ? (copyWithStructuralSharing(entry.value, next) as T) : next;
      entry.hasValue = true;
      entry.value = value;
      const waiters = entry.waiters.splice(0);
      if (waiters.length > 0) {
        entry.delivered = value;
        waiters.forEach((w) => w.resolve(value));
      }
      entry.listeners.forEach((listener) => {
        entry.delivered = value;
        listener(value);
      });
    },
    (error) => {
      if (!active) return;
      active = false;
      // Firestore closes a listener after an error: the next `liveFirst` opens a new one.
      entry.unsubscribe = null;
      entry.hasValue = false;
      const waiters = entry.waiters.splice(0);
      if (waiters.length > 0) {
        waiters.forEach((w) => w.reject(error));
      } else {
        // The error came after the cache was filled (revoked access, sign-out, missing index...).
        entry.errorListeners.forEach((listener) => listener(error));
      }
    },
  );
  entry.unsubscribe = () => {
    active = false;
    stop();
  };
}

/** Opens (or reuses) the listener for `key` and resolves with its latest snapshot. */
export function liveFirst<T>(key: string, subscribe: Subscribe<T>): Promise<T> {
  const entry = getEntry<T>(key);
  if (entry.unsubscribe && entry.hasValue) {
    entry.delivered = entry.value;
    return Promise.resolve(entry.value as T);
  }
  const result = new Promise<T>((resolve, reject) => entry.waiters.push({ resolve, reject }));
  if (!entry.unsubscribe) start(entry, subscribe);
  return result;
}

/**
 * Forwards the next snapshots of `key` to `onValue`. `onError` is called when the listener fails after its first
 * snapshot (the caller usually refetches, which reopens the listener and reports the error through RTK Query).
 */
export function liveListen<T>(key: string, onValue: (value: T) => void, onError: (error: unknown) => void): () => void {
  const entry = getEntry<T>(key);
  entry.listeners.add(onValue);
  entry.errorListeners.add(onError);
  if (entry.hasValue && entry.value !== entry.delivered) {
    entry.delivered = entry.value;
    onValue(entry.value as T);
  }
  return () => {
    entry.listeners.delete(onValue);
    entry.errorListeners.delete(onError);
  };
}

/** Closes the listener of `key` (its cache entry was removed). */
export function liveRelease(key: string): void {
  const entry = entries.get(key);
  if (!entry) return;
  entry.unsubscribe?.();
  entries.delete(key);
  entry.waiters.splice(0).forEach((w) => w.reject(new Error('Listener released before its first snapshot')));
}

/** Closes every listener (sign-out). */
export function liveReleaseAll(): void {
  for (const key of [...entries.keys()]) liveRelease(key);
}

/** Latest snapshot of an open listener, if any (lets one-shot reads skip a billed read). */
export function livePeek<T>(key: string): { value: T } | null {
  const entry = entries.get(key) as Entry<T> | undefined;
  return entry?.unsubscribe && entry.hasValue ? { value: entry.value as T } : null;
}

/** Number of open listeners (tests and diagnostics). */
export function liveListenerCount(): number {
  let count = 0;
  entries.forEach((entry) => {
    if (entry.unsubscribe) count++;
  });
  return count;
}
