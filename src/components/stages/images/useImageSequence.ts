import { useState } from 'react';
import type { ContentPrimitive } from '@/types';
import { buildImageSlots } from './imageSlots';

export interface ImageSequenceHandlers {
  onGenerate: (prompt: string, referenceImages: string[]) => Promise<string>;
  onValidate: (imageUrl: string, index: number) => Promise<void>;
  onDelete: (index: number) => Promise<void>;
}

/** Generation, validation and deletion of a primitive's reference images, one at a time (errors are toasts). */
export function useImageSequence(primitive: ContentPrimitive, { onGenerate, onValidate, onDelete }: ImageSequenceHandlers) {
  const [generatingIndex, setGeneratingIndex] = useState<number | null>(null);
  const [validatingIndex, setValidatingIndex] = useState<number | null>(null);
  const [pending, setPending] = useState<{ url: string; index: number } | null>(null);

  const images = (primitive.metadata?.images as string[] | undefined) ?? [];
  const slots = buildImageSlots({
    images,
    referencePrompts: primitive.referencePrompts,
    fallbackPrompt: primitive.visualPrompt || primitive.title,
    pending,
    generatingIndex,
  });

  const generate = async (index: number) => {
    if (generatingIndex !== null) return;
    setGeneratingIndex(index);
    setPending(null);
    try {
      // Each image is drawn from the validated ones before it.
      const url = await onGenerate(slots[index].prompt, images.slice(0, index).filter(Boolean));
      setPending({ url, index });
    } catch {
      // The data layer already told the user (toast with the AI error).
    } finally {
      setGeneratingIndex(null);
    }
  };

  const validate = async () => {
    if (!pending) return;
    setValidatingIndex(pending.index);
    try {
      // A failed save is reported by the data layer; the image stays pending to try again.
      await onValidate(pending.url, pending.index);
      setPending(null);
    } finally {
      setValidatingIndex(null);
    }
  };

  const reject = () => setPending(null);

  const remove = (index: number) => onDelete(index);

  return {
    slots,
    isBusy: generatingIndex !== null || validatingIndex !== null,
    validatingIndex,
    generate,
    validate,
    reject,
    remove,
  };
}
