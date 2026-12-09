import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';

/** In-memory Firestore: one listener per collection path, snapshots pushed by the test. */
const listeners = new Map<string, { next: (snap: unknown) => void; fail: (e: unknown) => void }>();

vi.mock('../../lib/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    collection: (_db: unknown, ...segments: string[]) => ({ path: segments.join('/') }),
    query: (ref: { path: string }) => ref,
    orderBy: () => ({}),
    onSnapshot: (ref: { path: string }, next: (snap: unknown) => void, fail: (e: unknown) => void) => {
      listeners.set(ref.path, { next, fail });
      return () => listeners.delete(ref.path);
    },
  };
});

const { subcollectionApi } = await import('../../services/firebase/subcollectionEndpoints');
const { selectStageCollections, stageQueryArgs } = await import('../useStageCollections');
const { liveReleaseAll } = await import('../../services/firebase/live');

type Doc = Record<string, unknown> & { id: string };
const snapshot = (docs: Doc[]) => ({
  docs: docs.map(({ id, ...data }) => ({ id, data: () => data })),
});
const emit = (path: string, docs: Doc[]) => {
  const listener = listeners.get(path);
  if (!listener) throw new Error(`no listener on ${path}`);
  listener.next(snapshot(docs));
};
const tick = () => new Promise((r) => setTimeout(r, 0));

function makeStore() {
  return configureStore({
    reducer: { [subcollectionApi.reducerPath]: subcollectionApi.reducer },
    middleware: (getDefault) => getDefault().concat(subcollectionApi.middleware),
  });
}

function openProject(store: ReturnType<typeof makeStore>, projectId: string) {
  return stageQueryArgs(projectId).map((args) => store.dispatch(subcollectionApi.endpoints.getSubcollection.initiate(args)));
}

const docsOf = (state: Parameters<typeof selectStageCollections>[0], projectId: string) =>
  Object.values(selectStageCollections(state, projectId).data).flat().map((d) => d.id);

describe('stage collections across a project switch', () => {
  let store: ReturnType<typeof makeStore>;

  beforeEach(() => {
    listeners.clear();
    liveReleaseAll();
    store = makeStore();
  });

  afterEach(() => {
    liveReleaseAll();
  });

  it('opens one listener per stage and reports loading until every stage has delivered', async () => {
    openProject(store, 'A');
    await tick();
    expect([...listeners.keys()].sort()).toEqual(stageQueryArgs('A').map((a) => `projects/A/${a.collectionName}`).sort());
    expect(selectStageCollections(store.getState(), 'A').isLoading).toBe(true);

    for (const args of stageQueryArgs('A')) emit(`projects/A/${args.collectionName}`, []);
    emit('projects/A/brief_primitives', [{ id: 'a-logline', title: 'Logline A', order: 1 }]);
    await tick();

    const a = selectStageCollections(store.getState(), 'A');
    expect(a.isLoading).toBe(false);
    expect(a.data.brief_primitives.map((d) => d.id)).toEqual(['a-logline']);
  });

  it("never shows project A's primitives under project B", async () => {
    const subsA = openProject(store, 'A');
    await tick();
    for (const args of stageQueryArgs('A')) {
      emit(`projects/A/${args.collectionName}`, [{ id: `a-${args.collectionName}`, title: 'A', order: 1 }]);
    }
    await tick();
    expect(docsOf(store.getState(), 'A')).toHaveLength(6);

    subsA.forEach((s) => s.unsubscribe());
    openProject(store, 'B');
    await tick();

    const loadingB = selectStageCollections(store.getState(), 'B');
    expect(loadingB.isLoading).toBe(true);
    expect(docsOf(store.getState(), 'B')).toEqual([]);

    for (const args of stageQueryArgs('B')) emit(`projects/B/${args.collectionName}`, []);
    emit('projects/B/bible_primitives', [{ id: 'b-awa', name: 'Awa', order: 0 }]);
    await tick();

    const b = selectStageCollections(store.getState(), 'B');
    expect(b.isLoading).toBe(false);
    expect(docsOf(store.getState(), 'B')).toEqual(['b-awa']);
  });

  it('follows later snapshots and keeps the same result object while nothing changes', async () => {
    openProject(store, 'A');
    await tick();
    for (const args of stageQueryArgs('A')) emit(`projects/A/${args.collectionName}`, []);
    await tick();

    const first = selectStageCollections(store.getState(), 'A');
    expect(selectStageCollections(store.getState(), 'A')).toBe(first);

    emit('projects/A/sequencer_primitives', [{ id: 's1', title: 'Séquence 1', order: 1 }]);
    await tick();
    const next = selectStageCollections(store.getState(), 'A');
    expect(next).not.toBe(first);
    expect(next.data.sequencer_primitives.map((d) => d.id)).toEqual(['s1']);
  });

  it('reports a failed stage listener as an error', async () => {
    openProject(store, 'A');
    await tick();
    listeners.get('projects/A/treatment_primitives')!.fail(Object.assign(new Error('denied'), { code: 'permission-denied' }));
    await tick();
    expect(selectStageCollections(store.getState(), 'A').isError).toBe(true);
  });
});
