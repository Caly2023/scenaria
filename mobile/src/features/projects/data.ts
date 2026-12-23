import { useEffect, useEffectEvent, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import { STAGES, type StageName } from '@shared/api';
import { isRefused, toProject, toStage, type Primitive, type Project } from './model';
import { TITLE_MAX, buildNewProject, type ExtractionDraft } from '@shared/newProject';
import { db } from '@/lib/firebase';
import { createStore, useStore } from '@/lib/store';

export type { Primitive, Project } from './model';

interface Live<T> {
  data: T;
  loading: boolean;
  error: unknown;
  retry: () => void;
}

/**
 * A Firestore listener as React state. What was read for another key (the
 * project open just before) is never shown: the new one is loading. An error
 * keeps what was already read, except a refusal: it is gone.
 */
function useLive<T>(key: string | null, empty: T, listen: (onData: (data: T) => void, onError: (error: unknown) => void) => () => void): Live<T> {
  const [state, setState] = useState<{ key: string; data: T | null; error: unknown } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const start = useEffectEvent(listen);
  useEffect(() => {
    if (key === null) return;
    return start(
      (data) => setState({ key, data, error: null }),
      (error) => {
        console.warn('[firestore] cannot read', key.split('/')[0], error);
        setState((s) => ({ key, data: s?.key === key && !isRefused(error) ? s.data : null, error }));
      },
    );
  }, [key, attempt]);

  const current = state?.key === key ? state : null;
  return {
    data: current?.data ?? empty,
    loading: !current,
    error: current?.error ?? null,
    retry: () => {
      setState(null);
      setAttempt((n) => n + 1);
    },
  };
}

const NO_PROJECTS: Project[] = [];
const NO_BLOCKS: Primitive[] = [];

/** Projects being deleted: they leave the list at once, and come back if the server refuses. */
const deleting = createStore<readonly string[]>([]);

/** The user's projects, most recent first; served from the device cache when offline. */
export function useProjects(uid: string | undefined): Live<Project[]> {
  const live = useLive<Project[]>(uid ? `projects/${uid}` : null, NO_PROJECTS, (onData, onError) =>
    onSnapshot(
      query(collection(db, 'projects'), where('collaborators', 'array-contains', uid), orderBy('updatedAt', 'desc')),
      (snapshot) => onData(snapshot.docs.map((d) => toProject(d.id, d.data()))),
      onError,
    ),
  );
  const hidden = useStore(deleting);
  return hidden.length === 0 ? live : { ...live, data: live.data.filter((project) => !hidden.includes(project.id)) };
}

export function useProject(id: string): Live<Project | null> {
  return useLive<Project | null>(`project/${id}`, null, (onData, onError) =>
    onSnapshot(doc(db, 'projects', id), (snapshot) => onData(snapshot.exists() ? toProject(snapshot.id, snapshot.data()) : null), onError),
  );
}

export function stageCollection(stage: StageName): string {
  return STAGES.find((s) => s.id === stage)?.collection ?? 'brief_primitives';
}

/** The blocks of one stage. Sorted here: a query on `order` would leave out the blocks that have none. */
export function useStageBlocks(projectId: string, stage: StageName): Live<Primitive[]> {
  return useLive<Primitive[]>(`stage/${projectId}/${stage}`, NO_BLOCKS, (onData, onError) =>
    onSnapshot(
      collection(db, 'projects', projectId, stageCollection(stage)),
      (snapshot) => onData(toStage(stage, snapshot.docs.map((d) => ({ id: d.id, data: d.data() })))),
      onError,
    ),
  );
}

/**
 * Creates the project and its first brief blocks in one batch, like the
 * website. Offline, Firestore applies it locally at once and sends it later:
 * the id is returned without waiting for the server (see `settleWrite`).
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

export function renameProject(id: string, title: string): Promise<void> {
  return updateDoc(doc(db, 'projects', id), { 'metadata.title': title.trim().slice(0, TITLE_MAX), updatedAt: serverTimestamp() });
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

/** The content first, then the project: the rules check membership on the project document. */
async function deleteTree(projectId: string): Promise<void> {
  const names = [...STAGES.map((s) => s.collection), ...LEGACY_COLLECTIONS];
  await Promise.all(names.map((name) => deleteCollection(['projects', projectId, name])));
  await deleteDoc(doc(db, 'projects', projectId));
}

/** Deletes a project and all it holds. Only its owner may, and only online. */
export async function deleteProject(projectId: string): Promise<void> {
  deleting.set([...deleting.get(), projectId]);
  try {
    await deleteTree(projectId);
  } finally {
    deleting.set(deleting.get().filter((id) => id !== projectId));
  }
}

/** Everything the user owns, before the account itself goes: projects, saved AI answers, profile. */
export async function deleteUserData(uid: string): Promise<void> {
  const owned = await getDocs(query(collection(db, 'projects'), where('ownerId', '==', uid)));
  for (const project of owned.docs) await deleteTree(project.id);
  await deleteCollection(['users', uid, 'aiJobs']);
  await deleteDoc(doc(db, 'users', uid)).catch(() => undefined);
}
