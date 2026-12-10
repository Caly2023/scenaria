import type { StageState, StageAnalysis } from './stageContract';
/** 'Auto' lets the AI pick the format from the idea (the value stored by project creation). */
export type ProjectFormat = 'Short Film' | 'Feature' | 'Series' | 'Auto';

// Re-export from stageContract for convenience
export type { ContentPrimitive } from './stageContract';

/** AI-produced shapes, derived from the flow contracts (types only). */
export type { ExtractedData, StageInsight, Shot, DiscoveryQuestion } from '../services/ai/server/contracts';

export type WorkflowStage = 
  | 'Project Brief'
  | 'Story Bible'
  | 'Treatment' 
  | 'Sequencer' 
  | 'Dialogue Continuity'
  | 'Technical Breakdown';



/**
 * @deprecated Legacy view of a Story Bible character document. Read stored primitives as `PrimitiveDoc` and map
 * them with `fromDoc` (lib/stageContent.ts); the UI and agents work with `ContentPrimitive`.
 */
export interface Character {
  id: string;
  name: string;
  role: string;
  description: string;
  tier?: 1 | 2 | 3;
  visualPrompt?: string;
  referencePrompts?: { prompt: string; description: string }[];
  views?: {
    front: string;
    profile: string;
    back: string;
    full: string;
  };
  deepDevelopment?: {
    nowStory: {
      tags: string[];
      physical: string;
      wantsNeeds: string;
    };
    backStory: string;
    forwardStory: string;
    relationshipMap: string;
  };
  order: number;
  primitiveType?: string;
}

/** @deprecated Legacy view of a Story Bible location document (see `Character`). */
export interface Location {
  id: string;
  name: string;
  atmosphere: string;
  description: string;
  visualPrompt?: string;
  referencePrompts?: { prompt: string; description: string }[];
  order: number;
  primitiveType?: string;
}



export interface ProjectMetadata {
  title: string;
  format: string;
  genre: string;
  tone: string;
  languages: string[];
  targetDuration: string;
  logline: string;
  productionNotes?: string;
  synopsis?: string;
}

export interface Project {
  id: string;
  /** Creator; only the owner may delete the project or change its collaborators (firestore.rules). */
  ownerId?: string;
  metadata: ProjectMetadata;
  // ── Legacy fields removed in Phase 4 ──
  validatedStages: WorkflowStage[];
  // ── NEW: Multi-agent architecture fields ──────────────────────────────────
  /** Stage quality state enum, keyed by stage name */
  stageStates?: Record<string, StageState>;
  /** Structured AI analysis for each stage, keyed by stage name */
  stageAnalyses?: Record<string, StageAnalysis>;
  // ── End new fields ────────────────────────────────────────────────────────
  collaborators: string[];
  /** Last stage validated (written on validate). The UI's current stage comes from the URL. */
  activeStage: WorkflowStage;
  /** Milliseconds; a pending server timestamp is read as the local estimate, never `null`. */
  createdAt: number;
  updatedAt: number;
}

/** @deprecated Legacy view of a stage document (see `Character`). */
export interface Sequence {
  id: string;
  title: string;
  content: string;
  order: number;
  projectId: string;
  characterIds?: string[];
  locationIds?: string[];
  primitiveType?: string;
}


export interface HydrationState {
  isHydrating: boolean;
  hydratingStage: WorkflowStage | null;
  hydratingLabel: string | null;
  resetHydration?: (stage: WorkflowStage) => void;
}



/** `success` is accepted for older callers but never shown (product rule: only real errors are toasted). */
export type ToastType = "success" | "error" | "info";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  action?: ToastAction;
}

/** The one toast signature (contexts/ToastContext.tsx). An `action` renders a button, e.g. « Réessayer ». */
export type ToastFn = (message: string, type: ToastType, action?: ToastAction) => void;

/** Header sync indicator: writes waiting or in flight → `syncing`; a failed write → `error`. */
export type SyncStatus = 'synced' | 'syncing' | 'error';

/**
 * A stage primitive as stored in `projects/{id}/{stage collection}/{docId}`. Every writer goes through
 * `mapPrimitiveToDb` (utils/primitiveUtils.ts) and every reader through `fromDoc` (lib/stageContent.ts).
 *
 * - `title`/`content` are canonical. Story Bible documents also carry `name`/`description` (same values) for
 *   older readers; when both exist, `name`/`description` win (old renames wrote stray partial `title`s).
 * - Stage-specific extras (role, tier, views, deepDevelopment, atmosphere, shot fields...) are stored at the
 *   ROOT, as the AI persister writes them; `fromDoc` gathers them into `ContentPrimitive.metadata`.
 * - `metadata` (nested map) holds `images` (validated cinematic images, by slot) and free-form maps such as the
 *   Script Doctor's insight scores. For keys present at both levels, the root wins, except `images`.
 */
export interface PrimitiveDoc {
  id: string;
  title?: string;
  content?: string;
  name?: string;
  description?: string;
  order?: number;
  primitiveType?: string;
  projectId?: string;
  agentGenerated?: boolean;
  agentVersion?: string;
  visualPrompt?: string;
  referencePrompts?: { prompt: string; description: string }[];
  metadata?: Record<string, unknown> & { images?: string[] };
  createdAt?: number;
  updatedAt?: number;
  [extra: string]: unknown;
}
