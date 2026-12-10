import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { Project } from '../../types';
import { projectKey, subcollectionKey } from './keys';
import { livePeek } from './live';
import { snapshotData } from './utils';
import type { SubcollectionItem } from './subcollectionEndpoints';

/**
 * One-shot Firestore reads for services (prompt building, Script Doctor tools).
 * Unlike `store.dispatch(endpoint.initiate(...))`, these open no realtime listener and keep no cache entry.
 * When the UI already listens to the same data, its latest snapshot is returned without any read.
 * CONTRACT: names, arguments and return types are frozen (the AI layer depends on them).
 */
export async function readProjectOnce(projectId: string): Promise<Project | null> {
  if (!projectId) return null;
  const live = livePeek<Project | null>(projectKey(projectId));
  // Cached values are frozen by the store: hand out a copy the caller may mutate.
  if (live) return structuredClone(live.value);
  const snap = await getDoc(doc(db, 'projects', projectId));
  return snap.exists() ? snapshotData<Project>(snap) : null;
}

export async function readSubcollectionOnce(args: {
  projectId: string;
  collectionName: string;
  orderByField?: string;
}): Promise<SubcollectionItem[]> {
  const { projectId, collectionName, orderByField } = args;
  if (!projectId) return [];
  const live = livePeek<SubcollectionItem[]>(subcollectionKey(args));
  if (live) return structuredClone(live.value);
  const base = collection(db, 'projects', projectId, collectionName);
  const snap = await getDocs(orderByField ? query(base, orderBy(orderByField)) : base);
  return snap.docs.map((d) => snapshotData<SubcollectionItem>(d));
}
