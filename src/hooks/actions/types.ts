import type { ContentPrimitive, ToastFn, WorkflowStage } from '../../types';
import type { Busy } from '../useBusy';

/** What every action hook gets from useProjects. */
export interface ActionDeps {
  projectId: string | null;
  stageContents: Record<WorkflowStage, ContentPrimitive[]>;
  addToast: ToastFn;
  busy: Busy;
  setRefiningBlockId: (id: string | null) => void;
  /** Counts a direct write in the header sync status (useProjectSync). */
  trackWrite: <T>(promise: Promise<T>) => Promise<T>;
}

/** A primitive by id, in any stage (the refine action is wired on every stage). */
export function findPrimitive(
  stageContents: Record<WorkflowStage, ContentPrimitive[]>,
  id: string,
): { stage: WorkflowStage; primitive: ContentPrimitive } | null {
  for (const [stage, primitives] of Object.entries(stageContents) as [WorkflowStage, ContentPrimitive[]][]) {
    const primitive = primitives.find((p) => p.id === id);
    if (primitive) return { stage, primitive };
  }
  return null;
}

export const toText = (value: unknown): string =>
  typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value, null, 2);
