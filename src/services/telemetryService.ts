/**
 * TELEMETRY SERVICE
 *
 * Two jobs:
 *  - the AI progress status ("Fetching stage...", "Saving...") shown by the Script Doctor, as an observable store
 *    read through `useSyncExternalStore` (useTelemetry);
 *  - the primitive ID-map given to the AI as context, built from the live stage contents of the open project
 *    (`syncProject`) or from a stage the AI fetched itself (`hydrateStage`). Built lazily, only when read.
 *
 * Nothing is persisted: the map is rebuilt from the Firestore cache, which is the source of truth.
 */
import type { ContentPrimitive } from '../types';

export interface PrimitiveEntry {
  primitive_id: string;
  stage_id: string;
  order_index: number;
  title: string;
  content_preview: string; // first 120 chars for quick reference
  subcollection: string;
  last_synced: number;
}

export interface TelemetryStatus {
  phase: string;
  emoji: string;
  detail: string;
  timestamp: number;
  primitiveId?: string;
}

type PrimitiveLike = {
  id: string;
  title?: string;
  content?: unknown;
  order?: number;
  name?: string;
  description?: unknown;
};

const toText = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value));

function toEntries(stageName: string, subcollection: string, primitives: readonly PrimitiveLike[], now: number): PrimitiveEntry[] {
  return primitives.map((p, idx) => ({
    primitive_id: p.id,
    stage_id: stageName,
    order_index: p.order ?? idx,
    title: p.title || p.name || `Primitive ${idx + 1}`,
    content_preview: toText(p.content || p.description).substring(0, 120),
    subcollection,
    last_synced: now,
  }));
}

/** Pure: the compact ID-map text given to the AI, from a stage → entries map. */
export function formatIdMapContext(snapshot: Record<string, PrimitiveEntry[]>): string {
  const lines: string[] = ['[PRIMITIVE ID-MAP]'];
  for (const [stageName, primitives] of Object.entries(snapshot)) {
    if (primitives.length === 0) continue;
    lines.push(`\n## ${stageName} (${primitives.length} primitives):`);
    for (const p of primitives) {
      lines.push(`  - ID: "${p.primitive_id}" | Order: ${p.order_index} | Title: "${p.title}" | Preview: "${p.content_preview}"`);
    }
  }
  return lines.join('\n');
}

/** Pure: the ID-map text for a set of stage contents (stage id → primitives). */
export function buildIdMapContext(
  stageContents: Partial<Record<string, readonly ContentPrimitive[]>>,
  collectionOf: (stageId: string) => string = () => '',
): string {
  const snapshot: Record<string, PrimitiveEntry[]> = {};
  const now = Date.now();
  for (const [stageId, primitives] of Object.entries(stageContents)) {
    if (primitives) snapshot[stageId] = toEntries(stageId, collectionOf(stageId), primitives, now);
  }
  return formatIdMapContext(snapshot);
}

type Listener = () => void;

class TelemetryStore {
  private status: TelemetryStatus | null = null;
  private listeners = new Set<Listener>();

  /** Stages fetched by the AI itself (hydrateStage), on top of the live project contents. */
  private hydrated = new Map<string, PrimitiveEntry[]>();
  private live: { projectId: string | null; contents: Partial<Record<string, readonly ContentPrimitive[]>>; collectionOf: (stageId: string) => string } = {
    projectId: null,
    contents: {},
    collectionOf: () => '',
  };
  private liveEntries: Record<string, PrimitiveEntry[]> | null = null;

  // ─── Status (observable) ──────────────────────────────────────────────────

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getStatus = (): TelemetryStatus | null => this.status;

  private emit() {
    for (const listener of this.listeners) listener();
  }

  setStatus(phase: string, emoji: string, detail: string, primitiveId?: string) {
    this.status = { phase, emoji, detail, timestamp: Date.now(), primitiveId };
    this.emit();
  }

  clearStatus() {
    if (this.status === null) return;
    this.status = null;
    this.emit();
  }

  get currentStatus(): TelemetryStatus | null {
    return this.status;
  }

  // ─── ID-map ───────────────────────────────────────────────────────────────

  /**
   * Points the ID-map at the open project's live stage contents. Cheap: stores references, the map is built when read.
   * A different project drops the stages the AI fetched for the previous one.
   */
  syncProject(
    projectId: string | null,
    stageContents: Partial<Record<string, readonly ContentPrimitive[]>>,
    collectionOf: (stageId: string) => string = () => '',
  ) {
    if (projectId !== this.live.projectId) this.hydrated.clear();
    if (projectId === this.live.projectId && stageContents === this.live.contents) return;
    this.live = { projectId, contents: stageContents, collectionOf };
    this.liveEntries = null;
  }

  /** Records a stage the AI fetched itself (stageStructure.getStageStructure). */
  hydrateStage(stageName: string, subcollection: string, primitives: readonly PrimitiveLike[]) {
    const entries = toEntries(stageName, subcollection, primitives, Date.now());
    this.hydrated.set(stageName, entries);
    const total_count = entries.length;
    return { stage_id: stageName, stage_name: stageName, primitives: entries, total_count, last_fetched: Date.now() };
  }

  /** Forgets what the AI fetched for a stage (the live contents stay, they are always current). */
  invalidateStage(stageName: string) {
    this.hydrated.delete(stageName);
  }

  getIdMapSnapshot(): Record<string, PrimitiveEntry[]> {
    if (!this.liveEntries) {
      const now = Date.now();
      const built: Record<string, PrimitiveEntry[]> = {};
      for (const [stageId, primitives] of Object.entries(this.live.contents)) {
        if (primitives) built[stageId] = toEntries(stageId, this.live.collectionOf(stageId), primitives, now);
      }
      this.liveEntries = built;
    }
    // A stage the AI fetched after its last write is fresher than the live copy until the next snapshot arrives.
    return { ...this.liveEntries, ...Object.fromEntries(this.hydrated) };
  }

  getIdMapContext(): string {
    return formatIdMapContext(this.getIdMapSnapshot());
  }

  /** Kept for the stage agents; metrics are not collected any more (nothing read them). */
  trackAiOperation(_stageName: string, _durationMs: number, _isSuccess: boolean) {}

  /** Sign-out: forget everything about the previous account. */
  reset() {
    this.hydrated.clear();
    this.live = { projectId: null, contents: {}, collectionOf: () => '' };
    this.liveEntries = null;
    this.status = null;
    this.emit();
  }
}

export const telemetryService = new TelemetryStore();
