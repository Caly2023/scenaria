import type { ThunkDispatch, UnknownAction } from "@reduxjs/toolkit";
import { liveFirst, liveListen, liveRelease, type Subscribe } from "./live";
import { toDataError, type DataError } from "./utils";

/** `queryFn` body of a live query: resolves from the listener's first snapshot. */
export async function liveQueryFn<T>(key: string, subscribe: Subscribe<T>): Promise<{ data: T } | { error: DataError }> {
  try {
    return { data: await liveFirst(key, subscribe) };
  } catch (error) {
    return { error: toDataError(error) };
  }
}

interface CacheLifecycle<T> {
  updateCachedData: (recipe: () => T) => unknown;
  cacheDataLoaded: Promise<unknown>;
  cacheEntryRemoved: Promise<unknown>;
  dispatch: ThunkDispatch<unknown, unknown, UnknownAction>;
}

/**
 * `onCacheEntryAdded` body of a live query: forwards the listener's snapshots into the cache entry, refetches
 * when the listener fails after its first snapshot (so the failure reaches `isError` instead of leaving stale
 * data with no signal), and closes the listener when the cache entry is removed.
 */
export async function followLive<T>(
  key: string,
  { updateCachedData, cacheDataLoaded, cacheEntryRemoved, dispatch }: CacheLifecycle<T>,
  refetch: () => Parameters<CacheLifecycle<T>["dispatch"]>[0],
): Promise<void> {
  let stop = () => {};
  try {
    await cacheDataLoaded;
    stop = liveListen<T>(
      key,
      (value) => updateCachedData(() => value),
      (error) => {
        console.warn(`[firestore] Listener ${key} failed:`, error);
        void dispatch(refetch());
      },
    );
  } catch {
    // The entry was removed before its first value: nothing to follow.
  }
  await cacheEntryRemoved;
  stop();
  liveRelease(key);
}

/** `queryFn` body of a mutation that calls a repo function. */
export async function mutationQueryFn<T>(run: () => Promise<T>): Promise<{ data: T } | { error: DataError }> {
  try {
    return { data: await run() };
  } catch (error) {
    return { error: toDataError(error) };
  }
}
