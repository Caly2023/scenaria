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

export function toPrimitive(id: string, data: Record<string, unknown> | undefined): Primitive {
  return {
    id,
    title: text(data?.title),
    content: text(data?.content),
    primitiveType: text(data?.primitiveType),
    order: typeof data?.order === 'number' ? data.order : 0,
  };
}

