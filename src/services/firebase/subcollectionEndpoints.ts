import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { subcollectionKey, type SubcollectionArgs } from "./keys";
import type { Subscribe } from "./live";
import { followLive, liveQueryFn, mutationQueryFn } from "./liveEndpoint";
import { projectApi } from "./projectEndpoints";
import * as repo from "./repo";
import { snapshotData } from "./utils";

/** Raw document of a stage subcollection, as stored (see lib/stageContent.ts `fromDoc` for the mapped shape). */
export interface SubcollectionItem extends Record<string, unknown> {
  id: string;
}

export type { SubcollectionArgs };

export const subscribeSubcollection = ({ projectId, collectionName, orderByField }: SubcollectionArgs): Subscribe<SubcollectionItem[]> =>
  (next, fail) => {
    const base = collection(db, "projects", projectId, collectionName);
    return onSnapshot(
      orderByField ? query(base, orderBy(orderByField)) : base,
      (snap) => next(snap.docs.map((d) => snapshotData<SubcollectionItem>(d))),
      fail,
    );
  };

const REFETCH = { subscribe: false, forceRefetch: true } as const;

export const subcollectionApi = projectApi.injectEndpoints({
  endpoints: (builder) => ({
    getSubcollection: builder.query<SubcollectionItem[], SubcollectionArgs>({
      queryFn: (args) => (args.projectId ? liveQueryFn(subcollectionKey(args), subscribeSubcollection(args)) : { data: [] }),
      async onCacheEntryAdded(args, lifecycle) {
        if (!args.projectId) return;
        await followLive(subcollectionKey(args), lifecycle, () => subcollectionApi.endpoints.getSubcollection.initiate(args, REFETCH));
      },
    }),

    /** Merges `data` into an EXISTING document (fails if it was deleted); `upsert: true` creates it (AI persister). */
    updateSubcollectionDoc: builder.mutation<null, repo.SubcollectionDocArgs>({
      queryFn: (args) => mutationQueryFn(() => repo.updateSubcollectionDoc(args)),
    }),
    addSubcollectionDoc: builder.mutation<
      string,
      { projectId: string; collectionName: string; data: Record<string, unknown>; orderByField?: string }
    >({
      queryFn: (args) => mutationQueryFn(() => repo.addSubcollectionDoc(args)),
    }),
    deleteSubcollectionDoc: builder.mutation<null, { projectId: string; collectionName: string; docId: string; orderByField?: string }>({
      queryFn: (args) => mutationQueryFn(() => repo.deleteSubcollectionDoc(args)),
    }),
    /** Deletes every document of the stage (batches of 500). Prefer `replaceSubcollection` to regenerate. */
    clearSubcollection: builder.mutation<null, { projectId: string; collectionName: string }>({
      queryFn: (args) => mutationQueryFn(() => repo.clearSubcollection(args)),
    }),
    /** Writes the new documents first, then deletes the previous ones; returns the new ids. */
    replaceSubcollection: builder.mutation<string[], { projectId: string; collectionName: string; docs: Record<string, unknown>[] }>({
      queryFn: (args) => mutationQueryFn(() => repo.replaceSubcollection(args)),
    }),
    /** Replaces the whole document (used to restore a document on undo). */
    setSubcollectionDoc: builder.mutation<null, repo.SubcollectionDocArgs>({
      queryFn: (args) => mutationQueryFn(() => repo.setSubcollectionDoc(args)),
    }),
  }),
});

export const { useGetSubcollectionQuery } = subcollectionApi;

/** @deprecated Kept for useStageLifecycle (AI-owned); new code calls `firebaseRepo.clearSubcollection`. */
export const { useClearSubcollectionMutation } = subcollectionApi;
