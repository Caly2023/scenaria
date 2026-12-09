import { geminiService } from '../../services/geminiService';
import { stageRegistry } from '../../config/stageRegistry';
import { updateSubcollectionDoc } from '../../services/firebase/repo';
import { mapPrimitiveToDb } from '../../utils/primitiveUtils';
import { runAsyncAction } from '../../utils/actionUtils';
import { useEvent } from '../useEvent';
import { toText, type ActionDeps } from './types';

const BIBLE = 'Story Bible';

export function useLocationActions({ projectId, stageContents, addToast, busy, setRefiningBlockId, trackWrite }: ActionDeps) {
  const handleLocationDeepDevelop = useEvent(async (id: string) => {
    const loc = (stageContents[BIBLE] ?? []).find((l) => l.id === id && l.primitiveType === 'location');
    if (!projectId || !loc) return;

    await runAsyncAction(
      async () => {
        const briefText = (stageContents['Project Brief'] ?? []).map((p) => p.content).join('\n\n');
        const developed = await geminiService.deepDevelopLocation({ name: loc.title || '', description: loc.content || '' }, briefText);
        const content = toText(developed);
        if (!content) return;
        await trackWrite(
          updateSubcollectionDoc({
            projectId,
            collectionName: stageRegistry.getCollectionName(BIBLE),
            docId: id,
            data: mapPrimitiveToDb(BIBLE, { content }),
          }),
        );
      },
      { addToast, setBusy: busy.flag(`develop:${id}`), setRefiningId: setRefiningBlockId, refiningId: id },
    );
  });

  return { handleLocationDeepDevelop };
}
