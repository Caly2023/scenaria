import { useState } from 'react';
import type { ContentPrimitive } from '@/types';
import { aiErrorKey } from '@/services/ai/errors';
import { buildImageSlots } from './imageSlots';

export interface ImageSequenceHandlers {
  onGenerate: (prompt: string, referenceImages: string[]) => Promise<string>;
  onValidate: (imageUrl: string, index: number) => Promise<void>;
  onDelete: (index: number) => Promise<void>;
}

/** Generation, validation and deletion of a primitive's reference images, one at a time. */
export function useImageSequence(primitive: ContentPrimitive, { onGenerate, onValidate, onDelete }: ImageSequenceHandlers) {
  const [generatingIndex, setGeneratingIndex] = useState<number | null>(null);
  const [validatingIndex, setValidatingIndex] = useState<number | null>(null);
  const [pending, setPending] = useState<{ url: string; index: number } | null>(null);
  const [error, setError] = useState<{ index: number; key: string } | null>(null);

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
    setError(null);
    try {
      // Each image is drawn from the validated ones before it.
      const url = await onGenerate(slots[index].prompt, images.slice(0, index).filter(Boolean));
      setPending({ url, index });
    } catch (cause) {
      console.error('Image generation failed:', cause);
      setError({ index, key: aiErrorKey(cause) });
    } finally {
      setGeneratingIndex(null);
    }
  };

  const validate = async () => {
    if (!pending) return;
    setValidatingIndex(pending.index);
    setError(null);
    try {
      await onValidate(pending.url, pending.index);
      setPending(null);
    } catch (cause) {
      console.error('Image validation failed:', cause);
      setError({ index: pending.index, key: 'images.saveFailed' });
    } finally {
      setValidatingIndex(null);
    }
  };

  const reject = () => setPending(null);

  const remove = async (index: number) => {
    setError(null);
    try {
      await onDelete(index);
    } catch (cause) {
      console.error('Image deletion failed:', cause);
      setError({ index, key: 'images.saveFailed' });
      throw cause;
    }
  };

  return {
    slots,
    isBusy: generatingIndex !== null || validatingIndex !== null,
    validatingIndex,
    error,
    dismissError: () => setError(null),
    generate,
    validate,
    reject,
    remove,
  };
}
