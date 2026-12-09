import { createSelector } from '@reduxjs/toolkit';
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { stageRegistry } from '../config/stageRegistry';
import { subcollectionApi, type SubcollectionArgs } from '../services/firebase/subcollectionEndpoints';
import { subcollectionKey } from '../services/firebase/keys';
import type { RawCollections } from '../lib/stageContent';
import type { PrimitiveDoc } from '../types';

const endpoint = subcollectionApi.endpoints.getSubcollection;
type EntrySelector = ReturnType<typeof endpoint.select>;
type StateWithApi = Parameters<EntrySelector>[0];

/** The six stage listeners of a project (one per collection, ordered by the stage's order field). */
export function stageQueryArgs(projectId: string): SubcollectionArgs[] {
  return stageRegistry.getAll().map((def) => ({
    projectId,
    collectionName: def.collectionName,
    orderByField: def.orderField,
  }));
}

const entrySelectors = new Map<string, EntrySelector>();
function entrySelector(args: SubcollectionArgs): EntrySelector {
  const key = subcollectionKey(args);
  let selector = entrySelectors.get(key);
  if (!selector) {
    selector = endpoint.select(args);
    entrySelectors.set(key, selector);
  }
  return selector;
}

export interface StageCollections {
  data: RawCollections;
  /** A stage of THIS project has not delivered its first snapshot yet. */
  isLoading: boolean;
  /** A stage listener failed (its content shows as empty). */
  isError: boolean;
}

const EMPTY: StageCollections = { data: {}, isLoading: false, isError: false };

if (stageRegistry.getAll().length !== 6) {
  throw new Error('useStageCollections subscribes to exactly six stages: update it with the stage registry.');
}

const entryAt = (state: StateWithApi, projectId: string | null, index: number) =>
  projectId ? entrySelector(stageQueryArgs(projectId)[index])(state) : undefined;

/** Each input returns a stored reference, so the combined result only changes when a stage changes. */
const dataAt = (index: number) => (state: StateWithApi, projectId: string | null) => entryAt(state, projectId, index)?.data;
const statusAt = (index: number) => (state: StateWithApi, projectId: string | null) => {
  const entry = entryAt(state, projectId, index);
  if (!entry) return 'none';
  if (entry.isError) return 'error';
  return entry.data === undefined ? 'loading' : 'ready';
};

/**
 * Raw documents of every stage of `projectId`, read from the cache entries keyed by THIS project id only.
 * A cache entry belongs to one project, so the previous project's primitives can never appear under the new
 * one (data.md D-02: the query hooks' `data` keeps the last result across argument changes).
 */
export const selectStageCollections = createSelector(
  [
    (_state: StateWithApi, projectId: string | null) => projectId,
    dataAt(0), dataAt(1), dataAt(2), dataAt(3), dataAt(4), dataAt(5),
    statusAt(0), statusAt(1), statusAt(2), statusAt(3), statusAt(4), statusAt(5),
  ],
  (projectId, d0, d1, d2, d3, d4, d5, s0, s1, s2, s3, s4, s5): StageCollections => {
    if (!projectId) return EMPTY;
    const datas = [d0, d1, d2, d3, d4, d5];
    const statuses = [s0, s1, s2, s3, s4, s5];
    const data: RawCollections = {};
    stageQueryArgs(projectId).forEach((args, i) => {
      data[args.collectionName] = (datas[i] ?? []) as PrimitiveDoc[];
    });
    return {
      data,
      isLoading: statuses.some((s) => s === 'loading' || s === 'none'),
      isError: statuses.some((s) => s === 'error'),
    };
  },
);

/**
 * Subscribes to the six stage collections of the open project (no stage gating: six small listeners keep
 * `stageContents` complete and live for the AI context, the Script Doctor and auto-generation).
 */
export function useStageCollections(projectId: string | null): StageCollections {
  const args = useMemo(() => stageQueryArgs(projectId ?? ''), [projectId]);
  const skip = !projectId;
  // Fixed number of calls (one per registered stage), so the hook order never changes.
  endpoint.useQuerySubscription(args[0], { skip });
  endpoint.useQuerySubscription(args[1], { skip });
  endpoint.useQuerySubscription(args[2], { skip });
  endpoint.useQuerySubscription(args[3], { skip });
  endpoint.useQuerySubscription(args[4], { skip });
  endpoint.useQuerySubscription(args[5], { skip });
  return useSelector((state: StateWithApi) => selectStageCollections(state, projectId));
}
