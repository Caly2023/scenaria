import { STAGES, type StageName } from '@shared/api';

/** Firestore documents as the app reads them (pure: no Firebase import, tested). */

/** A project as the app reads it (the website writes the same document). */
export interface Project {
  id: string;
  title: string;
  logline: string;
  genre: string;
  format: string;
  activeStage: StageName;
  validatedStages: StageName[];
  ownerId?: string;
  updatedAt: number;
}

/** One block of a stage (a character, a sequence, a shot…), as the website stores it. */
export interface Primitive {
  id: string;
  title: string;
  content: string;
  primitiveType: string;
  order: number;
}

/** The order of a block stored without one: it comes last. */
const UNORDERED = Number.MAX_SAFE_INTEGER;

/** The formats the website offers; any other value is the user's own words. */
export const FORMATS = ['Short Film', 'Feature', 'Series'] as const;

export function isKnownFormat(value: string): value is (typeof FORMATS)[number] {
  return (FORMATS as readonly string[]).includes(value);
}

function millis(value: unknown): number {
  if (typeof value === 'number') return value;
  const ts = value as { toMillis?: () => number } | null;
  return typeof ts?.toMillis === 'function' ? ts.toMillis() : 0;
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export function toProject(id: string, data: Record<string, unknown> | undefined): Project {
  const metadata = (data?.metadata ?? {}) as Record<string, unknown>;
  const stages = STAGES.map((s) => s.id) as readonly string[];
  const active = text(data?.activeStage);
  return {
    id,
    title: text(metadata.title),
    logline: text(metadata.logline),
    genre: text(metadata.genre),
    format: text(metadata.format),
    activeStage: (stages.includes(active) ? active : 'Project Brief') as StageName,
    validatedStages: (Array.isArray(data?.validatedStages) ? data.validatedStages : []).filter((s): s is StageName => stages.includes(s as string)),
    ownerId: typeof data?.ownerId === 'string' ? data.ownerId : undefined,
    updatedAt: millis(data?.updatedAt),
  };
}

/**
 * One block. Characters and places (Story Bible) keep their latest text in
 * `name`/`description`, every other stage in `title`/`content`: same rule as
 * the website (src/lib/stageContent.ts).
 */
export function toPrimitive(stage: StageName, id: string, data: Record<string, unknown> | undefined): Primitive {
  const first = (...values: unknown[]) => text(values.find((value) => typeof value === 'string'));
  const isBible = stage === 'Story Bible';
  return {
    id,
    title: isBible ? first(data?.name, data?.title) : first(data?.title, data?.name),
    content: isBible ? first(data?.description, data?.content) : first(data?.content, data?.description),
    primitiveType: text(data?.primitiveType),
    order: typeof data?.order === 'number' ? data.order : UNORDERED,
  };
}

/** A stage as it is read: its blocks in order, without the assistant's own notes (`ai_insight`). */
export function toStage(stage: StageName, docs: { id: string; data: Record<string, unknown> | undefined }[]): Primitive[] {
  return docs
    .map(({ id, data }) => toPrimitive(stage, id, data))
    .filter((block) => block.primitiveType !== 'ai_insight')
    .sort((a, b) => a.order - b.order);
}

/** The place of a block added at the end. */
export function nextOrder(blocks: Primitive[]): number {
  return blocks.reduce((max, { order }) => (order === UNORDERED ? max : Math.max(max, order)), 0) + 1;
}

/** The rules answer "not allowed" for a project the user may not see, and for a deleted one too. */
export function isRefused(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'firestore/permission-denied';
}
