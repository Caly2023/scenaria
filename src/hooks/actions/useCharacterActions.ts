import { arrayRemove, arrayUnion } from 'firebase/firestore';
import i18n from '../../i18n';
import { geminiService } from '../../services/geminiService';
import { stageRegistry } from '../../config/stageRegistry';
import { updateSubcollectionDoc } from '../../services/firebase/repo';
import { mapPrimitiveToDb } from '../../utils/primitiveUtils';
import { errorMessage, runAsyncAction } from '../../utils/actionUtils';
import type { ContentPrimitive } from '../../types';
import { useEvent } from '../useEvent';
import type { ActionDeps } from './types';

const BIBLE = 'Story Bible';

/**
 * Choices of the « Générer les vues » flow, asked by the UI (data hooks never open dialogs):
 * - `mode`: 'parallel' (default) generates every reference prompt at once; 'sequential' generates them one by one,
 *   each using the previous image as reference;
 * - `confirmImage(url, index, total)` (sequential only): resolve false to stop after this image (it is not kept);
 * - `confirmSave(urls)`: resolve false to drop the generated images.
 * Without callbacks every generated image is saved.
 */
export interface GenerateViewsOptions {
  mode?: 'sequential' | 'parallel';
  confirmImage?: (url: string, index: number, total: number) => Promise<boolean>;
  confirmSave?: (urls: string[]) => Promise<boolean>;
}

const CINEMATIC_SUFFIX =
  'cinematic lighting, movie still, 35mm anamorphic lens, ultra realistic, dramatic composition, depth of field, film grain, same character, same face, same outfit, same cinematic identity';

const imagesOf = (prim: ContentPrimitive): string[] =>
  Array.isArray(prim.metadata?.images) ? (prim.metadata.images as unknown[]).filter((u): u is string => typeof u === 'string') : [];

export function useCharacterActions({ projectId, stageContents, addToast, busy, setRefiningBlockId, trackWrite }: ActionDeps) {
  const bibleItem = (id: string) => (stageContents[BIBLE] ?? []).find((p) => p.id === id) ?? null;

  const writeBible = (docId: string, data: Record<string, unknown>) => {
    if (!projectId) return Promise.resolve(null);
    return trackWrite(
      updateSubcollectionDoc({
        projectId,
        collectionName: stageRegistry.getCollectionName(BIBLE),
        docId,
        data: mapPrimitiveToDb(BIBLE, data),
      }),
    );
  };

  const handleGenerateViews = useEvent(async (id: string, options: GenerateViewsOptions = {}) => {
    const prim = bibleItem(id);
    if (!projectId || !prim) return;

    await runAsyncAction(
      async () => {
        const prompts = prim.referencePrompts?.length
          ? prim.referencePrompts
          : prim.visualPrompt
            ? [{ prompt: prim.visualPrompt, description: 'Main reference' }]
            : [];
        if (prompts.length === 0) {
          addToast(i18n.t('notifications.noVisualPrompt'), 'error');
          return;
        }

        const { cloudinaryService } = await import('../../services/cloudinaryService');
        const generate = async (prompt: string, referenceImageUrl?: string) => {
          const views = await geminiService.generateCharacterViews({ prompt, referenceImageUrl });
          if (!views?.length) throw new Error(i18n.t('notifications.imageGenerationFailed'));
          return (await cloudinaryService.uploadImage(views[0])).secure_url;
        };

        let urls: string[] = [];
        if (options.mode === 'sequential') {
          let previous: string | undefined;
          for (let i = 0; i < prompts.length; i++) {
            const url = await generate(prompts[i].prompt, previous);
            if (options.confirmImage && !(await options.confirmImage(url, i, prompts.length))) break;
            urls.push(url);
            previous = url;
          }
        } else {
          const settled = await Promise.allSettled(prompts.map((p) => generate(p.prompt)));
          urls = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
          const firstFailure = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
          if (urls.length === 0 && firstFailure) throw firstFailure.reason;
          if (firstFailure) addToast(errorMessage(firstFailure.reason), 'error');
          if (options.confirmSave && urls.length > 0 && !(await options.confirmSave(urls))) return;
        }
        if (urls.length === 0) return;

        const previousViews = (prim.metadata?.views ?? {}) as Partial<Record<'front' | 'profile' | 'back' | 'full', string>>;
        await writeBible(id, {
          ...(prim.primitiveType === 'character'
            ? {
                views: {
                  front: urls[0] || previousViews.front || '',
                  profile: urls[1] || previousViews.profile || '',
                  back: urls[2] || previousViews.back || '',
                  full: urls[3] || previousViews.full || '',
                },
              }
            : {}),
          // Appended to the stored list (never replaces earlier images).
          'metadata.images': arrayUnion(...urls),
        });
      },
      { addToast, setBusy: busy.flag(`views:${id}`) },
    );
  });

  /** Generates one cinematic still (uploaded, not saved until validated). Shows the error, then rethrows it. */
  const onGenerateCinematicImage = useEvent(async (_primitiveId: string, prompt: string, referenceImages: string[]) => {
    try {
      const { cloudinaryService } = await import('../../services/cloudinaryService');
      const views = await geminiService.generateCharacterViews({
        prompt: `${prompt} ${CINEMATIC_SUFFIX}`,
        referenceImageUrl: referenceImages.length > 0 ? referenceImages[referenceImages.length - 1] : undefined,
      });
      if (!views?.length) throw new Error(i18n.t('notifications.imageGenerationFailed'));
      return (await cloudinaryService.uploadImage(views[0])).secure_url;
    } catch (error) {
      addToast(errorMessage(error), 'error');
      throw error;
    }
  });

  /** Saves `imageUrl` at `index` (replaces it, or appends when `index` is past the end: never leaves holes). */
  const onValidateCinematicImage = useEvent(async (primitiveId: string, imageUrl: string, index: number) => {
    const prim = bibleItem(primitiveId);
    if (!prim) return;
    const images = imagesOf(prim);
    const next = index >= 0 && index < images.length ? images.map((u, i) => (i === index ? imageUrl : u)) : [...images, imageUrl];
    try {
      await writeBible(primitiveId, { 'metadata.images': next });
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  const onDeleteCinematicImage = useEvent(async (primitiveId: string, index: number) => {
    const prim = bibleItem(primitiveId);
    const url = prim ? imagesOf(prim)[index] : undefined;
    if (!url) return;
    try {
      await writeBible(primitiveId, { 'metadata.images': arrayRemove(url) });
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  const handleCharacterDeepDevelop = useEvent(async (id: string) => {
    const char = bibleItem(id);
    if (!projectId || !char || char.primitiveType !== 'character') return;
    const bible = stageContents[BIBLE] ?? [];

    await runAsyncAction(
      async () => {
        const briefText = (stageContents['Project Brief'] ?? []).map((p) => p.content).join('\n\n');
        const others = bible
          .filter((c) => c.id !== id && c.primitiveType === 'character')
          .map((c) => ({ name: c.title, description: c.content }));
        const charData = { id: char.id, name: char.title, description: char.content, tier: char.metadata?.tier, visualPrompt: char.visualPrompt };
        const deepData = (await geminiService.deepDevelopCharacter(
          charData,
          briefText,
          others,
        )) as {
          nowStory: { tags: string[]; physical: string; wantsNeeds: string };
          backStory: string;
          forwardStory: string;
          relationshipMap: string;
        };

        const content = `
## Now-Story
**Personality Tags:** ${(deepData.nowStory?.tags ?? []).join(', ')}
**Physical:** ${deepData.nowStory?.physical ?? ''}
**Wants vs Needs:** ${deepData.nowStory?.wantsNeeds ?? ''}

## Back-Story (The Wound)
${deepData.backStory ?? ''}

## Forward-Story (Arc)
${deepData.forwardStory ?? ''}

## Relationship Map
${deepData.relationshipMap ?? ''}
        `.trim();

        await writeBible(id, { content, deepDevelopment: deepData });
      },
      { addToast, setBusy: busy.flag(`develop:${id}`), setRefiningId: setRefiningBlockId, refiningId: id },
    );
  });

  return {
    handleGenerateViews,
    handleCharacterDeepDevelop,
    onGenerateCinematicImage,
    onValidateCinematicImage,
    onDeleteCinematicImage,
  };
}
