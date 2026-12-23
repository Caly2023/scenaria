import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import { STAGES, type StageName } from '@shared/api';
import { toPrimitive, toProject, type Primitive, type Project } from './model';
import { buildNewProject, type ExtractionDraft } from '@shared/newProject';
import { db } from '@/lib/firebase';

export { toPrimitive, toProject, type Primitive, type Project } from './model';

type Live<T> = { data: T; loading: boolean; error: unknown };

/** The user's projects, most recent first; served from the device cache when offline. */
export function useProjects(uid: string | undefined): Live<Project[]> {
  const [state, setState] = useState<Live<Project[]>>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, 'projects'), where('collaborators', 'array-contains', uid), orderBy('updatedAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => setState({ data: snapshot.docs.map((d) => toProject(d.id, d.data())), loading: false, error: null }),
      (error) => setState((s) => ({ ...s, loading: false, error })),
    );
  }, [uid]);
  return state;
}

export function useProject(id: string | undefined): Live<Project | null> {
  const [state, setState] = useState<Live<Project | null>>({ data: null, loading: true, error: null });
  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      doc(db, 'projects', id),
      (snapshot) => setState({ data: snapshot.exists() ? toProject(snapshot.id, snapshot.data()) : null, loading: false, error: null }),
      (error) => setState({ data: null, loading: false, error }),
    );
  }, [id]);
  return state;
}

export function stageCollection(stage: StageName): string {
  return STAGES.find((s) => s.id === stage)?.collection ?? 'brief_primitives';
}

/** The blocks of one stage, in their order. */
export function usePrimitives(projectId: string | undefined, stage: StageName): Live<Primitive[]> {
  const [state, setState] = useState<Live<Primitive[]>>({ data: [], loading: true, error: null });
  useEffect(() => {
    if (!projectId) return;
    return onSnapshot(
      query(collection(db, 'projects', projectId, stageCollection(stage)), orderBy('order')),
      (snapshot) => setState({ data: snapshot.docs.map((d) => toPrimitive(d.id, d.data())), loading: false, error: null }),
      (error) => setState((s) => ({ ...s, loading: false, error })),
    );
  }, [projectId, stage]);
  return state;
}

/**
 * Creates the project and its first brief blocks in one batch, like the
 * website. Offline, Firestore applies it locally at once and sends it later:
 * the id is returned without waiting for the server.
 */
export function createProject(uid: string, extracted: ExtractionDraft, untitled: string): { id: string; committed: Promise<void> } {
  const { projectData, primitives } = buildNewProject(uid, extracted, { untitled });
  const ref = doc(collection(db, 'projects'));
  const batch = writeBatch(db);
  batch.set(ref, { ...projectData, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  for (const { subcollection, ...data } of primitives) {
    batch.set(doc(collection(db, 'projects', ref.id, subcollection)), {
      ...data,
      projectId: ref.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  return { id: ref.id, committed: batch.commit() };
}

/** Subcollections written by older versions of the website, deleted with the project. */
const LEGACY_COLLECTIONS = [
  'draft_primitives', 'characters', 'locations', 'sequences', 'screenplay_primitives', 'pitch_primitives',
  'logline_primitives', 'structure_primitives', 'synopsis_primitives', 'treatment_sequences', 'script_scenes',
  'beat_primitives', 'doctoring_primitives', 'asset_primitives', 'previs_primitives', 'export_primitives', 'storyboard_frames',
];

async function deleteCollection(path: [string, ...string[]]): Promise<void> {
  const snapshot = await getDocs(collection(db, ...path));
  for (let i = 0; i < snapshot.docs.length; i += 450) {
    const batch = writeBatch(db);
    snapshot.docs.slice(i, i + 450).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/**
 * Everything the user owns, before the account itself goes: owned projects
 * (content first: the rules check membership on the project document), the
 * saved AI answers and the profile.
 */
export async function deleteUserData(uid: string): Promise<void> {
  const owned = await getDocs(query(collection(db, 'projects'), where('ownerId', '==', uid)));
  for (const project of owned.docs) {
    const names = [...STAGES.map((s) => s.collection), ...LEGACY_COLLECTIONS];
    await Promise.all(names.map((name) => deleteCollection(['projects', project.id, name])));
    await deleteDoc(project.ref);
  }
  await deleteCollection(['users', uid, 'aiJobs']);
  await deleteDoc(doc(db, 'users', uid)).catch(() => undefined);
}
