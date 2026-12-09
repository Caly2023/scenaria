import type { Project, WorkflowStage } from '@/types';
import type { StageAnalysis } from '@/types/stageContract';

/** The stage passed its last check: the analysis says so, or found no issue. */
export function isStageReady(insight: Partial<StageAnalysis> | null | undefined): boolean {
  if (!insight) return false;
  if (typeof insight.isReady === 'boolean') return insight.isReady;
  return Array.isArray(insight.issues) ? insight.issues.length === 0 : false;
}

type ProjectProgress = Pick<Project, 'validatedStages' | 'stageStates'> | null | undefined;

/** A stage opens once the previous one was validated (or judged good enough). */
export function isStageUnlocked(project: ProjectProgress, stageIds: readonly WorkflowStage[], index: number): boolean {
  if (index <= 0) return true;
  const previous = stageIds[index - 1];
  if (!previous) return false;
  if (project?.validatedStages?.includes(previous)) return true;
  const state = project?.stageStates?.[previous];
  return state === 'good' || state === 'excellent';
}
