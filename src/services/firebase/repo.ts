import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentReference,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import { stageRegistry } from "../../config/stageRegistry";
import type { Project } from "../../types";
import { nestDottedKeys, toFieldPathUpdates } from "./utils";

/**
 * Plain async Firestore writes, used by the hooks directly and by the RTK Query mutation endpoints (which keep
 * the names and argument objects that services call through `store.dispatch(endpoint.initiate(args))`).
 * They throw the Firestore error; no optimistic cache patching: Firestore's latency compensation already shows
 * a local write in every open listener immediately.
 */

/** Firestore limit of operations in one batch. */
const BATCH_LIMIT = 500;

/** Subcollections written by older versions; deleted with the project so nothing is orphaned (data.md D-15). */
export const LEGACY_PROJECT_COLLECTIONS = [
  "draft_primitives",
  "characters",
  "locations",
  "sequences",
  "screenplay_primitives",
  "pitch_primitives",
  "logline_primitives",
  "structure_primitives",
  "synopsis_primitives",
  "treatment_sequences",
  "script_scenes",
  "beat_primitives",
  "doctoring_primitives",
  "asset_primitives",
  "previs_primitives",
  "export_primitives",
  "storyboard_frames",
] as const;

function invalid(message: string): Error {
  return Object.assign(new Error(message), { code: "invalid-argument" });
}

const projectRef = (id: string) => doc(db, "projects", id);
const primitiveRef = (projectId: string, collectionName: string, docId: string) =>
  doc(db, "projects", projectId, collectionName, docId);

/** A document's id lives in its path, never in its fields. */
function withoutId(data: Record<string, unknown>): Record<string, unknown> {
  if (!("id" in data)) return data;
  const { id: _id, ...rest } = data;
  return rest;
}

async function commitInChunks(operations: ((batch: ReturnType<typeof writeBatch>) => void)[]): Promise<void> {
  for (let i = 0; i < operations.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    operations.slice(i, i + BATCH_LIMIT).forEach((op) => op(batch));
    await batch.commit();
  }
}

// ── Project document ─────────────────────────────────────────────────────────

export interface UpdateProjectArgs {
  id: string;
  /** Field paths are allowed (`"metadata.title"`, `"stageAnalyses.Treatment"`): only those fields change. */
  updates: Record<string, unknown>;
}

export async function updateProject({ id, updates }: UpdateProjectArgs): Promise<null> {
  if (!id) throw invalid("Missing project id");
  await updateDoc(projectRef(id), { ...updates, updatedAt: serverTimestamp() });
  return null;
}

export async function updateProjectField({ id, field, content }: { id: string; field: string; content: unknown }): Promise<null> {
  if (!field) throw invalid("Missing field");
  return updateProject({ id, updates: { [field]: content } });
}

export async function updateProjectFields({ id, updates }: { id: string; updates: Record<string, unknown> }): Promise<null> {
  return updateProject({ id, updates });
}

/** `{ metadata: { title } }` → `{ "metadata.title": title }`: concurrent edits of other fields are kept. */
export function metadataFieldPaths(metadata: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (value !== undefined && value !== null) out[`metadata.${key}`] = value;
  }
  return out;
}

export async function updateProjectMetadata({ id, metadata }: { id: string; metadata: Record<string, unknown> }): Promise<null> {
  return updateProject({ id, updates: metadataFieldPaths(metadata) });
}

export interface InitialPrimitive {
  /** Target subcollection, e.g. `brief_primitives`. */
  subcollection: string;
  [field: string]: unknown;
}

/** Creates the project and its first primitives in one batch (rules check membership against the batch). */
export async function initializeProjectWithPrimitives({
  projectId,
  projectData,
  primitives,
}: {
  projectId?: string;
  projectData: Partial<Project> & Record<string, unknown>;
  primitives: InitialPrimitive[];
}): Promise<string> {
  if (primitives.length + 1 > BATCH_LIMIT) throw invalid("Too many initial primitives");
  const ref: DocumentReference = projectId ? projectRef(projectId) : doc(collection(db, "projects"));
  const batch = writeBatch(db);
  batch.set(ref, { ...withoutId(projectData), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  for (const { subcollection, ...data } of primitives) {
    if (!subcollection) throw invalid("Missing subcollection for an initial primitive");
    batch.set(doc(collection(db, "projects", ref.id, subcollection)), {
      ...nestDottedKeys(withoutId(data)),
      projectId: ref.id,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
  return ref.id;
}

async function deleteAllDocs(projectId: string, collectionName: string): Promise<void> {
  const snap = await getDocs(collection(db, "projects", projectId, collectionName));
  await commitInChunks(snap.docs.map((d) => (batch) => batch.delete(d.ref)));
}

/**
 * Deletes every subcollection (current stages and legacy ones), then the project document. Subcollections go
 * first: the rules check membership against the project document. Only the owner may delete (rules); callers
 * check `project.ownerId` first so a collaborator never wipes the content and then fails on the root.
 */
export async function deleteProject(projectId: string): Promise<null> {
  if (!projectId) throw invalid("Missing project id");
  const names = new Set<string>([...stageRegistry.getAllCollectionNames(), ...LEGACY_PROJECT_COLLECTIONS]);
  await Promise.all([...names].map((name) => deleteAllDocs(projectId, name)));
  await deleteDoc(projectRef(projectId));
  return null;
}

// ── Stage primitives (subcollection documents) ───────────────────────────────

export interface SubcollectionDocArgs {
  projectId: string;
  collectionName: string;
  docId: string;
  data: Record<string, unknown>;
  /** Ignored (kept for callers written for the old optimistic cache). */
  orderByField?: string;
  /**
   * `false` (default): `updateDoc`, which FAILS when the document does not exist, so a stale id never creates a
   * ghost document. `true`: create-or-merge, for the AI persister only.
   */
  upsert?: boolean;
}

function requireDocArgs({ projectId, collectionName, docId }: { projectId: string; collectionName: string; docId: string }) {
  if (!projectId || !collectionName || !docId) throw invalid("Missing projectId, collectionName or docId");
}

/** Merges `data` into the document: nested objects are merged field by field, like `setDoc(..., {merge:true})`. */
export async function updateSubcollectionDoc(args: SubcollectionDocArgs): Promise<null> {
  requireDocArgs(args);
  const ref = primitiveRef(args.projectId, args.collectionName, args.docId);
  const data = withoutId(args.data);
  if (args.upsert) {
    await setDoc(ref, { ...nestDottedKeys(data), updatedAt: serverTimestamp() }, { merge: true });
  } else {
    const pairs = toFieldPathUpdates(data);
    await updateDoc(ref, "updatedAt", serverTimestamp(), ...pairs.flat());
  }
  return null;
}

/** Creates a document and returns its id (the id exists before the server answers). */
export async function addSubcollectionDoc({
  projectId,
  collectionName,
  data,
}: {
  projectId: string;
  collectionName: string;
  data: Record<string, unknown>;
  orderByField?: string;
}): Promise<string> {
  if (!projectId || !collectionName) throw invalid("Missing projectId or collectionName");
  const ref = doc(collection(db, "projects", projectId, collectionName));
  await setDoc(ref, {
    ...nestDottedKeys(withoutId(data)),
    projectId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

/** Replaces the whole document (creates it if needed). */
export async function setSubcollectionDoc(args: SubcollectionDocArgs): Promise<null> {
  requireDocArgs(args);
  await setDoc(primitiveRef(args.projectId, args.collectionName, args.docId), {
    ...nestDottedKeys(withoutId(args.data)),
    updatedAt: serverTimestamp(),
  });
  return null;
}

export async function deleteSubcollectionDoc(args: {
  projectId: string;
  collectionName: string;
  docId: string;
  orderByField?: string;
}): Promise<null> {
  requireDocArgs(args);
  await deleteDoc(primitiveRef(args.projectId, args.collectionName, args.docId));
  return null;
}

/** Deletes every document of a stage, in batches of 500. */
export async function clearSubcollection({ projectId, collectionName }: { projectId: string; collectionName: string }): Promise<null> {
  if (!projectId || !collectionName) throw invalid("Missing projectId or collectionName");
  await deleteAllDocs(projectId, collectionName);
  return null;
}

/**
 * Replaces a stage's content: the new documents are written first, then the old ones are deleted, so a failure
 * never leaves the stage empty. Returns the new ids in input order.
 */
export async function replaceSubcollection({
  projectId,
  collectionName,
  docs,
}: {
  projectId: string;
  collectionName: string;
  docs: Record<string, unknown>[];
}): Promise<string[]> {
  if (!projectId || !collectionName) throw invalid("Missing projectId or collectionName");
  const previous = await getDocs(collection(db, "projects", projectId, collectionName));
  const refs = docs.map(() => doc(collection(db, "projects", projectId, collectionName)));
  await commitInChunks([
    ...docs.map((data, i) => (batch: ReturnType<typeof writeBatch>) =>
      batch.set(refs[i], {
        ...nestDottedKeys(withoutId(data)),
        projectId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    ),
    ...previous.docs.map((d) => (batch: ReturnType<typeof writeBatch>) => batch.delete(d.ref)),
  ]);
  return refs.map((r) => r.id);
}
