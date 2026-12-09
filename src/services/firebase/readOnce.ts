import { collection, doc, getDoc, getDocs, orderBy, query } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import type { Project } from '../../types';
import { serializeData } from './utils';
import type { SubcollectionItem } from './subcollectionEndpoints';

/**
 * One-shot Firestore reads for services (prompt building, Script Doctor tools).
 * Unlike `store.dispatch(endpoint.initiate(...))`, these open no realtime listener and keep no cache entry.
 * CONTRACT: names, arguments and return types are frozen (the AI layer depends on them).
 */
export async function readProjectOnce(projectId: string): Promise<Project | null> {
  if (!projectId) return null;
  const snap = await getDoc(doc(db, 'projects', projectId));
  if (!snap.exists()) return null;
  return serializeData<Project>({ id: snap.id, ...snap.data() });
}

export async function readSubcollectionOnce(args: {
  projectId: string;
  collectionName: string;
  orderByField?: string;
}): Promise<SubcollectionItem[]> {
  const { projectId, collectionName, orderByField } = args;
  if (!projectId) return [];
  const base = collection(db, 'projects', projectId, collectionName);
  const snap = await getDocs(orderByField ? query(base, orderBy(orderByField)) : base);
  return serializeData<SubcollectionItem[]>(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
}
