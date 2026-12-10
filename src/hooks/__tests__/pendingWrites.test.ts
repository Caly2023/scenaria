import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PendingWrites, type PendingWrite } from '../pendingWrites';

const edit = (projectId: string, docId: string, data: Record<string, unknown>): PendingWrite => ({
  projectId,
  collectionName: 'sequencer_primitives',
  docId,
  data,
});

describe('PendingWrites', () => {
  let writes: PendingWrite[];
  let failNext: boolean;
  let errors: unknown[];
  let pending: PendingWrites;

  beforeEach(() => {
    vi.useFakeTimers();
    writes = [];
    failNext = false;
    errors = [];
    pending = new PendingWrites(
      async (w) => {
        if (failNext) {
          failNext = false;
          throw Object.assign(new Error('offline'), { code: 'unavailable' });
        }
        writes.push(w);
      },
      (_w, e) => errors.push(e),
      500,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('writes two documents edited within the delay (one slot per document)', async () => {
    pending.schedule(edit('A', 'doc1', { content: 'un' }));
    await vi.advanceTimersByTimeAsync(200);
    pending.schedule(edit('A', 'doc2', { content: 'deux' }));
    await vi.advanceTimersByTimeAsync(600);
    expect(writes.map((w) => [w.docId, w.data.content])).toEqual([
      ['doc1', 'un'],
      ['doc2', 'deux'],
    ]);
  });

  it('merges edits of the same document into one write', async () => {
    pending.schedule(edit('A', 'doc1', { content: 'a' }));
    await vi.advanceTimersByTimeAsync(300);
    pending.schedule(edit('A', 'doc1', { title: 'T' }));
    pending.schedule(edit('A', 'doc1', { content: 'ab' }));
    await vi.advanceTimersByTimeAsync(499);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(writes).toEqual([edit('A', 'doc1', { content: 'ab', title: 'T' })]);
  });

  it('flushes a project switch into the project the edit was typed in', async () => {
    pending.schedule(edit('A', 'doc1', { content: 'texte de A' }));
    // Leaving A (the hook flushes A's pending edits), then editing in B.
    await pending.flushAll((w) => w.projectId === 'A');
    pending.schedule(edit('B', 'doc9', { content: 'texte de B' }));
    expect(writes).toEqual([edit('A', 'doc1', { content: 'texte de A' })]);
    await vi.advanceTimersByTimeAsync(500);
    expect(writes.map((w) => w.projectId)).toEqual(['A', 'B']);
  });

  it('flushes everything at once on unmount or page hide, and nothing is written twice', async () => {
    pending.schedule(edit('A', 'doc1', { content: '1' }));
    pending.schedule(edit('A', 'doc2', { content: '2' }));
    await pending.flushAll();
    expect(writes).toHaveLength(2);
    expect(pending.hasPending()).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(writes).toHaveLength(2);
  });

  it('derives the sync status and recovers through retry', async () => {
    const statuses: string[] = [];
    pending.subscribe(() => statuses.push(pending.getStatus()));
    expect(pending.getStatus()).toBe('synced');

    failNext = true;
    const write = edit('A', 'doc1', { content: 'x' });
    pending.schedule(write);
    expect(pending.getStatus()).toBe('syncing');
    await vi.advanceTimersByTimeAsync(500);
    expect(pending.getStatus()).toBe('error');
    expect(errors).toHaveLength(1);

    await pending.retry(write);
    expect(pending.getStatus()).toBe('synced');
    expect(writes).toEqual([write]);
    expect(statuses).toEqual(['syncing', 'error', 'synced']);
  });

  it('counts tracked writes in the status', async () => {
    let resolve!: () => void;
    const tracked = pending.track(new Promise<void>((r) => (resolve = r)));
    expect(pending.getStatus()).toBe('syncing');
    resolve();
    await tracked;
    expect(pending.getStatus()).toBe('synced');
  });
});
