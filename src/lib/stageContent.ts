import type { PrimitiveDoc, Project, WorkflowStage } from '../types';
import type { ContentPrimitive } from '../types/stageContract';
import { stageRegistry } from '../config/stageRegistry';
import { isPlainObject } from '../services/firebase/utils';

/** Raw Firestore documents keyed by collection name. */
export type RawCollections = Record<string, PrimitiveDoc[]>;

/** Stored fields that are not stage extras (see `PrimitiveDoc`). */
const BASE_FIELDS = new Set([
  'id', 'title', 'content', 'name', 'description', 'order', 'primitiveType', 'projectId', 'agentGenerated',
  'agentVersion', 'visualPrompt', 'referencePrompts', 'metadata', 'createdAt', 'updatedAt', 'ownerId',
  'isOptimistic', 'subcollection',
]);

const str = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

/**
 * Maps a stored primitive to the `ContentPrimitive` the UI and the agents use (data.md D-06).
 * - The stored `order` is kept (it decides what comes first; the UI hides the `ai_insight` primitive itself).
 * - Story Bible: `name`/`description` win over `title`/`content` (older writes kept them in sync only there);
 *   other stages: `title`/`content` win.
 * - `metadata` = the nested map plus every root-level extra (role, views, deepDevelopment, shot fields...),
 *   the root copy winning except for `images`, which only the nested map holds authoritatively.
 */
export function fromDoc(raw: PrimitiveDoc, stage: WorkflowStage | string): ContentPrimitive {
  const isBible = stageRegistry.has(stage) && stageRegistry.getCategory(stage) === 'BIBLE';
  const nested = isPlainObject(raw.metadata) ? raw.metadata : {};
  const extras: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!BASE_FIELDS.has(key) && value !== undefined) extras[key] = value;
  }
  const metadata: Record<string, unknown> = { ...nested, ...extras };
  const images = Array.isArray(nested.images) ? nested.images : Array.isArray(extras.images) ? extras.images : undefined;
  if (images) metadata.images = images;
  else delete metadata.images;

  const title = isBible ? str(raw.name) ?? str(raw.title) : str(raw.title) ?? str(raw.name);
  const content = isBible ? str(raw.description) ?? str(raw.content) : str(raw.content) ?? str(raw.description);
  const fallbackType = stageRegistry.has(stage) ? stageRegistry.get(stage).primitiveTypes[0] ?? 'unknown' : 'unknown';

  const primitive: ContentPrimitive = {
    id: raw.id,
    title: title ?? '',
    content: content ?? '',
    primitiveType: str(raw.primitiveType) ?? fallbackType,
    order: typeof raw.order === 'number' ? raw.order : Number.MAX_SAFE_INTEGER,
    metadata,
  };
  if (typeof raw.agentGenerated === 'boolean') primitive.agentGenerated = raw.agentGenerated;
  if (typeof raw.agentVersion === 'string') primitive.agentVersion = raw.agentVersion;
  if (typeof raw.visualPrompt === 'string') primitive.visualPrompt = raw.visualPrompt;
  if (Array.isArray(raw.referencePrompts)) primitive.referencePrompts = raw.referencePrompts;
  return primitive;
}

/** Stable sort by `order`; documents without an order keep their relative position at the end. */
export function sortByOrder(primitives: ContentPrimitive[]): ContentPrimitive[] {
  return primitives
    .map((p, index) => ({ p, index }))
    .sort((a, b) => a.p.order - b.p.order || a.index - b.index)
    .map(({ p }) => p);
}

/** Maps one stage's raw documents, ordered. */
export function stageContentFromDocs(stage: WorkflowStage, docs: PrimitiveDoc[]): ContentPrimitive[] {
  return sortByOrder(docs.map((d) => fromDoc(d, stage)));
}

/** Builds the stage → ContentPrimitive[] map for every registered stage (missing collections give `[]`). */
export function buildStageContentsMap(rawCollections: RawCollections): Record<WorkflowStage, ContentPrimitive[]> {
  return Object.fromEntries(
    stageRegistry.getAll().map((def) => [def.id, stageContentFromDocs(def.id, rawCollections[def.collectionName] ?? [])]),
  ) as Record<WorkflowStage, ContentPrimitive[]>;
}

/**
 * A stage opens once the previous one is validated (legacy `validatedStages`) or judged good enough
 * (`stageStates`). The first stage is always open.
 */
export function isStageUnlocked(project: Pick<Project, 'validatedStages' | 'stageStates'> | null | undefined, stage: WorkflowStage): boolean {
  const ids = stageRegistry.getAllIds();
  const index = ids.indexOf(stage);
  if (index <= 0) return index === 0;
  const previous = ids[index - 1];
  if ((project?.validatedStages ?? []).includes(previous)) return true;
  const state = project?.stageStates?.[previous];
  return state === 'good' || state === 'excellent';
}
