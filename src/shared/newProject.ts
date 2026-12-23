import type { ProjectExtraction, StageName } from './api';

/** firestore.rules: metadata.title is a string of at most 200 characters. */
export const TITLE_MAX = 200;

/** Discovery's synthesis as the client keeps and edits it: every field optional. */
export type ExtractionDraft = {
  metadata?: Partial<ProjectExtraction['metadata']> & { logline?: string; synopsis?: string; productionNotes?: string };
  logline?: string;
  synopsis?: string;
  productionNotes?: string;
};

/** @public Used by the mobile app. */
export interface NewProjectPrimitive {
  title: string;
  content: string;
  primitiveType: 'logline' | 'synopsis' | 'production_notes';
  order: number;
  subcollection: 'brief_primitives';
}

/**
 * The project document and first brief primitives created from the discovery
 * conversation, identical on the web and mobile apps (the Firestore rules
 * check `ownerId`, `collaborators` and `metadata.title`).
 */
export function buildNewProject(
  uid: string,
  extracted: ExtractionDraft | undefined,
  options: { untitled: string; format?: string; now?: number },
) {
  const meta = (extracted?.metadata ?? {}) as Partial<Record<string, unknown>>;
  const str = (value: unknown) => (typeof value === 'string' ? value : '');
  const title = (str(meta.title).trim() || options.untitled).slice(0, TITLE_MAX);
  const logline = extracted?.logline || str(meta.logline);
  const synopsis = extracted?.synopsis || str(meta.synopsis);
  const productionNotes = extracted?.productionNotes || str(meta.productionNotes);
  const now = options.now ?? Date.now();

  const projectData = {
    metadata: {
      title,
      format: str(meta.format) || options.format || 'Auto',
      genre: str(meta.genre),
      tone: str(meta.tone),
      logline,
      languages: Array.isArray(meta.languages) ? meta.languages.filter((l): l is string => typeof l === 'string') : [],
      targetDuration: str(meta.targetDuration),
      productionNotes,
      synopsis,
    },
    stageAnalyses: {
      'Project Brief': {
        evaluation: 'Project initialized from discovery conversation.',
        isReady: true,
        issues: [] as string[],
        recommendations: [] as string[],
        suggestedPrompt: '',
        updatedAt: now,
      },
    },
    stageStates: { 'Project Brief': 'excellent' as const },
    collaborators: [uid],
    ownerId: uid,
    activeStage: 'Project Brief' as StageName,
    validatedStages: [] as StageName[],
  };

  const candidates: NewProjectPrimitive[] = [
    { title: 'Logline', content: logline, primitiveType: 'logline', order: 1, subcollection: 'brief_primitives' },
    { title: 'Synopsis', content: synopsis, primitiveType: 'synopsis', order: 2, subcollection: 'brief_primitives' },
    { title: 'Notes de production', content: productionNotes, primitiveType: 'production_notes', order: 3, subcollection: 'brief_primitives' },
  ];
  return { projectData, primitives: candidates.filter((p) => p.content), now };
}
