import Storage from 'expo-sqlite/kv-store';

/**
 * Small key-value store kept on the device (SQLite): settings and the
 * discovery conversation in progress. Never throws: a failed read is "nothing
 * saved", a failed write is skipped.
 */
export function readJson<T>(key: string): T | null {
  try {
    const raw = Storage.getItemSync(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    if (value === null || value === undefined) Storage.removeItemSync(key);
    else Storage.setItemSync(key, JSON.stringify(value));
  } catch {
    // Full disk or locked store: the value simply is not kept.
  }
}

/** Removes every key that starts with `prefix` (sign-out, account deletion). */
export function removeByPrefix(prefix: string): void {
  try {
    for (const key of Storage.getAllKeysSync()) if (key.startsWith(prefix)) Storage.removeItemSync(key);
  } catch {
    // Nothing to clean.
  }
}
