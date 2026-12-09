import type { ContentPrimitive, ToastFn, WorkflowStage } from '../types';
import { stageRegistry } from '../config/stageRegistry';
import { addSubcollectionDoc, deleteSubcollectionDoc, updateSubcollectionDoc } from '../services/firebase/repo';
import { mapPrimitiveToDb } from '../utils/primitiveUtils';
import { errorMessage } from '../utils/actionUtils';
import { useEvent } from './useEvent';

/** Text fields edited while typing: debounced (one write per document after a pause), like content. */
const TYPED_FIELDS = new Set(['title', 'content', 'name', 'description']);

/** Type of an item the user adds by hand (the UI sends title, content and order only). */
export function defaultPrimitiveType(stage: WorkflowStage): string {
  if (stage === 'Project Brief') return 'note';
  return stageRegistry.get(stage).primitiveTypes[0] ?? 'note';
}

interface UseAppCallbacksProps {
  projectId: string | null;
  stageContents: Record<WorkflowStage, ContentPrimitive[]>;
  addToast: ToastFn;
  handleSubcollectionUpdate: (collName: string, id: string, data: Record<string, unknown>) => void;
  trackWrite: <T>(promise: Promise<T>) => Promise<T>;
}

/** Add, edit and delete of stage primitives from the stage UI. Every write goes through `mapPrimitiveToDb`. */
export function useAppCallbacks({ projectId, stageContents, addToast, handleSubcollectionUpdate, trackWrite }: UseAppCallbacksProps) {
  const handlePrimitiveAdd = useEvent(async (stage: WorkflowStage, data: Partial<ContentPrimitive>) => {
    if (!projectId) return;
    try {
      const existing = stageContents[stage] ?? [];
      const nextOrder = existing.reduce((max, p) => Math.max(max, typeof p.order === 'number' ? p.order : 0), 0) + 1;
      const doc = mapPrimitiveToDb(stage, {
        primitiveType: defaultPrimitiveType(stage),
        title: '',
        content: '',
        ...(data as Record<string, unknown>),
        // After the last item, whatever count the UI computed (it hides the order-0 insight).
        order: Math.max(nextOrder, typeof data.order === 'number' ? data.order : 0),
      });
      await trackWrite(addSubcollectionDoc({ projectId, collectionName: stageRegistry.getCollectionName(stage), data: doc }));
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  const handlePrimitiveUpdate = useEvent(async (stage: WorkflowStage, id: string, updates: Partial<ContentPrimitive>) => {
    if (!projectId) return;
    const collectionName = stageRegistry.getCollectionName(stage);
    const entries = Object.entries(updates as Record<string, unknown>);
    const typed = Object.fromEntries(entries.filter(([key]) => TYPED_FIELDS.has(key)));
    const other = Object.fromEntries(entries.filter(([key]) => !TYPED_FIELDS.has(key)));

    if (Object.keys(typed).length > 0) handleSubcollectionUpdate(collectionName, id, typed);
    if (Object.keys(other).length === 0) return;
    try {
      await trackWrite(updateSubcollectionDoc({ projectId, collectionName, docId: id, data: mapPrimitiveToDb(stage, other) }));
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  const handlePrimitiveDelete = useEvent(async (stage: WorkflowStage, id: string) => {
    if (!projectId) return;
    try {
      await trackWrite(deleteSubcollectionDoc({ projectId, collectionName: stageRegistry.getCollectionName(stage), docId: id }));
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  return { handlePrimitiveAdd, handlePrimitiveUpdate, handlePrimitiveDelete };
}
