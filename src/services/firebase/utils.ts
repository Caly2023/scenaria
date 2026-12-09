import { FieldPath, Timestamp, type DocumentSnapshot } from "firebase/firestore";

/**
 * Recursively converts Firestore Timestamps to plain numbers (milliseconds).
 * Ensures Redux state remains serializable.
 */
export function serializeData<T>(data: unknown): T {
  if (data === null || data === undefined) return data as unknown as T;

  if (data instanceof Timestamp) {
    return data.toMillis() as unknown as T;
  }

  if (Array.isArray(data)) {
    return data.map(serializeData) as unknown as T;
  }

  if (typeof data === "object") {
    const serialized: Record<string, unknown> = {};
    const obj = data as Record<string, unknown>;
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        serialized[key] = serializeData(obj[key]);
      }
    }
    return serialized as unknown as T;
  }

  return data as unknown as T;
}

/** `{ id, ...data }` of a snapshot, with pending server timestamps estimated (never `null`) and serialised. */
export function snapshotData<T>(snapshot: DocumentSnapshot): T {
  return serializeData<T>({ id: snapshot.id, ...snapshot.data({ serverTimestamps: "estimate" }) });
}

/**
 * Error value returned by the RTK Query endpoints (and thrown by `.unwrap()`): serialisable, with the Firestore
 * `code` (`permission-denied`, `not-found`, `unavailable`...) that the UI maps to a message.
 */
export interface DataError {
  code: string;
  message: string;
}

export function toDataError(error: unknown): DataError {
  const e = (error ?? {}) as { code?: unknown; message?: unknown };
  return {
    code: typeof e.code === "string" ? e.code : "unknown",
    message: typeof e.message === "string" ? e.message : String(error),
  };
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * `{ "metadata.images": x, title }` → `{ metadata: { images: x }, title }`, for `setDoc`/`addDoc`, which would
 * otherwise store a field literally named "metadata.images".
 */
export function nestDottedKeys(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    const parts = key.split(".");
    let target = out;
    for (const part of parts.slice(0, -1)) {
      if (!isPlainObject(target[part])) target[part] = {};
      target = target[part] as Record<string, unknown>;
    }
    const last = parts[parts.length - 1];
    target[last] = isPlainObject(value) && isPlainObject(target[last])
      ? { ...(target[last] as Record<string, unknown>), ...value }
      : value;
  }
  return out;
}

/**
 * Field paths for `updateDoc` that reproduce a deep merge: nested plain objects are written field by field, so
 * `{ metadata: { images } }` only touches `metadata.images` instead of replacing the whole `metadata` map.
 * Top-level keys containing dots are field paths (`"metadata.images"`); nested keys are literal names.
 * Arrays, Firestore sentinels (`arrayUnion`, `serverTimestamp`...) and empty objects are written as values.
 */
export function toFieldPathUpdates(data: Record<string, unknown>): [FieldPath, unknown][] {
  const out: [FieldPath, unknown][] = [];
  const walk = (segments: string[], value: unknown) => {
    if (isPlainObject(value) && Object.keys(value).length > 0) {
      for (const [k, v] of Object.entries(value)) walk([...segments, k], v);
    } else if (value !== undefined) {
      out.push([new FieldPath(...segments), value]);
    }
  };
  for (const [key, value] of Object.entries(data)) walk(key.split("."), value);
  return out;
}
