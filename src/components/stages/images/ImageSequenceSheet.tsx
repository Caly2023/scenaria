import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContentPrimitive } from '@/types';
import { Sheet } from '../../ui/Sheet';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { InlineAlert } from '../../ui/InlineAlert';
import { useCopy } from '../../ui/useCopy';
import { ImageSlot } from './ImageSlot';
import { useImageSequence, type ImageSequenceHandlers } from './useImageSequence';

interface ImageSequenceSheetProps extends ImageSequenceHandlers {
  primitive: ContentPrimitive | null;
  onClose: () => void;
}

/** The reference images of a character or location, generated one after the other. */
export function ImageSequenceSheet({ primitive, onClose, ...handlers }: ImageSequenceSheetProps) {
  const { t } = useTranslation();
  return (
    <Sheet isOpen={!!primitive} onClose={onClose} title={primitive?.title || t('images.title')} className="md:w-[60%] md:max-w-[760px]">
      {/* Keyed so a pending image never shows up on another character. */}
      {primitive && <ImageSequence key={primitive.id} primitive={primitive} {...handlers} />}
    </Sheet>
  );
}

function ImageSequence({ primitive, ...handlers }: { primitive: ContentPrimitive } & ImageSequenceHandlers) {
  const { t } = useTranslation();
  const { copy, copiedKey } = useCopy();
  const sequence = useImageSequence(primitive, handlers);
  const [toDelete, setToDelete] = useState<number | null>(null);

  return (
    <div className="space-y-6 pt-1">
      <p className="px-1 text-subhead leading-relaxed text-white/55">{t('images.intro')}</p>
      {sequence.error && (
        <InlineAlert
          message={t(sequence.error.key)}
          onRetry={sequence.error.key.startsWith('errors.ai.') ? () => sequence.generate(sequence.error!.index) : undefined}
          onDismiss={sequence.dismissError}
        />
      )}
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-6">
        {sequence.slots.map((slot) => (
          <ImageSlot
            key={slot.index}
            slot={slot}
            isBlocked={sequence.isBusy}
            isValidating={sequence.validatingIndex === slot.index}
            isCopied={copiedKey === `prompt-${slot.index}`}
            onGenerate={() => sequence.generate(slot.index)}
            onValidate={sequence.validate}
            onReject={sequence.reject}
            onCopy={() => copy(slot.prompt, `prompt-${slot.index}`)}
            onDelete={() => setToDelete(slot.index)}
          />
        ))}
      </div>
      <ConfirmDialog
        isOpen={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => sequence.remove(toDelete!)}
        title={t('images.deleteTitle')}
        description={t('images.deleteBody')}
        confirmLabel={t('common.delete')}
        variant="danger"
      />
    </div>
  );
}
