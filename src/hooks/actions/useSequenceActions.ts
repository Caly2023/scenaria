import i18n from '../../i18n';
import { geminiService } from '../../services/geminiService';
import { contextAssembler } from '../../services/context';
import { stageRegistry } from '../../config/stageRegistry';
import { updateSubcollectionDoc } from '../../services/firebase/repo';
import { mapPrimitiveToDb } from '../../utils/primitiveUtils';
import { errorMessage, runAsyncAction } from '../../utils/actionUtils';
import type { ContentPrimitive, WorkflowStage } from '../../types';
import { useEvent } from '../useEvent';
import { findPrimitive, type ActionDeps } from './types';

const DEFAULT_MAGIC = 'Améliore ce contenu pour une meilleure qualité cinématographique.';

interface SequenceActionDeps extends ActionDeps {
  handleSubcollectionUpdate: (collName: string, id: string, data: Record<string, unknown>) => void;
}

export function useSequenceActions({
  projectId,
  stageContents,
  addToast,
  busy,
  setRefiningBlockId,
  trackWrite,
  handleSubcollectionUpdate,
}: SequenceActionDeps) {
  const writePrimitive = (stage: WorkflowStage, id: string, updates: Record<string, unknown>) => {
    if (!projectId) return Promise.resolve(null);
    return trackWrite(
      updateSubcollectionDoc({
        projectId,
        collectionName: stageRegistry.getCollectionName(stage),
        docId: id,
        data: mapPrimitiveToDb(stage, updates),
      }),
    );
  };

  /** Content edits are debounced; other fields are written at once (errors are shown). */
  const handleSequenceUpdate = useEvent((id: string, updates: Partial<ContentPrimitive>) => {
    if (!projectId) return;
    const keys = Object.keys(updates);
    if (keys.length === 1 && updates.content !== undefined) {
      handleSubcollectionUpdate(stageRegistry.getCollectionName('Sequencer'), id, { content: updates.content });
      return;
    }
    writePrimitive('Sequencer', id, updates as Record<string, unknown>).catch((error) =>
      addToast(errorMessage(error), 'error'),
    );
  });

  /** « Améliorer » on any stage: rewrites the primitive with its stage's `prompts.magic` instruction. */
  const handleAiMagic = useEvent(async (id: string) => {
    if (!projectId) return;
    const found = findPrimitive(stageContents, id);
    if (!found) {
      addToast(i18n.t('notifications.primitiveNotFound'), 'error');
      return;
    }
    const { stage } = found;

    await runAsyncAction(
      async () => {
        const instruction = stageRegistry.get(stage).prompts?.magic || DEFAULT_MAGIC;
        const payload = await contextAssembler.buildPromptPayload(projectId, stage, id);
        const prompt = contextAssembler.formatPrompt(payload, instruction);
        const improved = (await geminiService.rewriteSequenceWithContext(prompt)).trim();
        if (!improved) return;
        await writePrimitive(stage, id, { content: improved });
      },
      { addToast, setBusy: busy.flag(`magic:${id}`), setRefiningId: setRefiningBlockId, refiningId: id },
    );
  });

  return { handleSequenceUpdate, handleAiMagic };
}
