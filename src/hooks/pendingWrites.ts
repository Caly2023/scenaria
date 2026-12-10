import type { SyncStatus } from '../types';

/** A debounced edit of one stage document, bound to the project it was typed in. */
export interface PendingWrite {
  projectId: string;
  collectionName: string;
  docId: string;
  data: Record<string, unknown>;
}

interface Slot {
  write: PendingWrite;
  timer: ReturnType<typeof setTimeout>;
}

const keyOf = (w: Pick<PendingWrite, 'projectId' | 'collectionName' | 'docId'>) => `${w.projectId}/${w.collectionName}/${w.docId}`;

/**
 * Debounced writes, one slot per document (data.md D-03):
 * - each document has its own timer, so editing B never cancels A's pending edit;
 * - edits of the same document within the delay are merged into one write;
 * - the project id is captured when the edit is made, so a flush after a project switch still writes into the
 *   project the text was typed in (and never into the newly opened one);
 * - `flushAll()` sends everything immediately (project change, unmount, page hide).
 * The sync status is derived from what is waiting, in flight or failed.
 */
export class PendingWrites {
  private slots = new Map<string, Slot>();
  private inFlight = 0;
  private failed = new Set<string>();
  private listeners = new Set<() => void>();
  private status: SyncStatus = 'synced';

  private readonly writer: (write: PendingWrite) => Promise<unknown>;
  private readonly onError: (write: PendingWrite, error: unknown) => void;
  private readonly delayMs: number;

  constructor(
    writer: (write: PendingWrite) => Promise<unknown>,
    onError: (write: PendingWrite, error: unknown) => void,
    delayMs = 500,
  ) {
    this.writer = writer;
    this.onError = onError;
    this.delayMs = delayMs;
  }

  schedule(write: PendingWrite): void {
    const key = keyOf(write);
    const existing = this.slots.get(key);
    if (existing) clearTimeout(existing.timer);
    const merged: PendingWrite = existing ? { ...write, data: { ...existing.write.data, ...write.data } } : write;
    this.slots.set(key, { write: merged, timer: setTimeout(() => void this.flushKey(key), this.delayMs) });
    this.update();
  }

  /** Sends the pending writes accepted by `filter` (all by default) now. */
  flushAll(filter: (write: PendingWrite) => boolean = () => true): Promise<void> {
    const keys = [...this.slots.entries()].filter(([, slot]) => filter(slot.write)).map(([key]) => key);
    return Promise.all(keys.map((key) => this.flushKey(key))).then(() => undefined);
  }

  /** Sends `write` again now (the « Réessayer » action of the error toast). */
  retry(write: PendingWrite): Promise<void> {
    return this.send(write);
  }

  /** Counts a write made outside the debounce (add, delete...) in the sync status while it is in flight. */
  track<T>(promise: Promise<T>): Promise<T> {
    this.inFlight++;
    this.update();
    return promise.finally(() => {
      this.inFlight--;
      this.update();
    });
  }

  hasPending(): boolean {
    return this.slots.size > 0;
  }

  getStatus = (): SyncStatus => this.status;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private flushKey(key: string): Promise<void> {
    const slot = this.slots.get(key);
    if (!slot) return Promise.resolve();
    clearTimeout(slot.timer);
    this.slots.delete(key);
    return this.send(slot.write);
  }

  private async send(write: PendingWrite): Promise<void> {
    const key = keyOf(write);
    this.inFlight++;
    this.update();
    try {
      await this.writer(write);
      this.failed.delete(key);
    } catch (error) {
      this.failed.add(key);
      this.onError(write, error);
    } finally {
      this.inFlight--;
      this.update();
    }
  }

  private update() {
    const next: SyncStatus =
      this.failed.size > 0 ? 'error' : this.slots.size > 0 || this.inFlight > 0 ? 'syncing' : 'synced';
    if (next === this.status) return;
    this.status = next;
    this.listeners.forEach((listener) => listener());
  }
}
