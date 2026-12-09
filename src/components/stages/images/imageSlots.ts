export type ImageSlotState = 'locked' | 'ready' | 'generating' | 'pending' | 'validated';

export interface ImageSlotModel {
  index: number;
  prompt: string;
  /** What the shot shows, from the reference prompts; empty when unknown. */
  description: string;
  /** The validated image, or the generated one waiting for "Valider". */
  imageUrl?: string;
  state: ImageSlotState;
}

interface BuildImageSlotsInput {
  images: string[];
  referencePrompts?: { prompt: string; description: string }[];
  /** Used when the AI gave no reference prompt. */
  fallbackPrompt: string;
  pending: { url: string; index: number } | null;
  generatingIndex: number | null;
}

export const MIN_IMAGE_SLOTS = 4;

/**
 * The reference images of a character or location, in order. Each image is
 * generated from the ones before it, so image N unlocks once image N-1 is
 * validated. A generation in progress, then a result waiting for validation,
 * win over what is saved (regenerating a validated image).
 */
export function buildImageSlots({ images, referencePrompts = [], fallbackPrompt, pending, generatingIndex }: BuildImageSlotsInput): ImageSlotModel[] {
  const count = Math.max(MIN_IMAGE_SLOTS, referencePrompts.length, images.length);
  return Array.from({ length: count }, (_, index) => {
    const reference = referencePrompts[index] ?? referencePrompts[0];
    const saved = images[index] || undefined;
    const isPending = pending?.index === index;
    let state: ImageSlotState;
    if (generatingIndex === index) state = 'generating';
    else if (isPending) state = 'pending';
    else if (saved) state = 'validated';
    else if (index === 0 || images[index - 1]) state = 'ready';
    else state = 'locked';
    return {
      index,
      prompt: reference?.prompt || fallbackPrompt,
      description: referencePrompts[index]?.description ?? '',
      imageUrl: isPending ? pending.url : saved,
      state,
    };
  });
}
