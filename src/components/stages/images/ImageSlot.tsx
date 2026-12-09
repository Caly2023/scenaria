import { Check, Copy, ImageIcon, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from '../../ui/Button';
import { Spinner } from '../../ui/Spinner';
import { PrimitiveActions } from '../../primitive/PrimitiveActions';
import type { PrimitiveAction } from '../../primitive/types';
import type { ImageSlotModel } from './imageSlots';

interface ImageSlotProps {
  slot: ImageSlotModel;
  /** Another image is being generated or saved: one at a time. */
  isBlocked: boolean;
  isValidating: boolean;
  isCopied: boolean;
  onGenerate: () => void;
  onValidate: () => void;
  onReject: () => void;
  onCopy: () => void;
  onDelete: () => void;
}

/** One reference image: the picture, what it shows, and the one action that fits its state. */
export function ImageSlot({ slot, isBlocked, isValidating, isCopied, onGenerate, onValidate, onReject, onCopy, onDelete }: ImageSlotProps) {
  const { t } = useTranslation();
  const name = t('images.slot', { n: slot.index + 1 });
  const isLocked = slot.state === 'locked';

  const actions: PrimitiveAction[] = [
    { id: 'copy', icon: isCopied ? Check : Copy, label: isCopied ? t('common.copied') : t('images.copyPrompt'), onSelect: onCopy },
  ];
  if (slot.state === 'validated') actions.push({ id: 'delete', icon: Trash2, label: t('images.delete'), onSelect: onDelete, danger: true, disabled: isBlocked });

  return (
    <article className={cn('flex flex-col gap-3', isLocked && 'opacity-40')} aria-disabled={isLocked || undefined}>
      <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-2xl bg-white/[0.04]">
        {slot.imageUrl ? (
          <img src={slot.imageUrl} alt={slot.description || name} referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          <ImageIcon className="h-10 w-10 text-white/15" strokeWidth={1.5} />
        )}
        {slot.state === 'generating' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 text-subhead text-white/80">
            <Spinner size={28} />
            {t('images.generating')}
          </div>
        )}
        {slot.state === 'pending' && (
          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-caption text-white">{t('images.toValidate')}</span>
        )}
      </div>

      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-white">{slot.description || name}</h3>
          <p className="mt-0.5 line-clamp-3 text-subhead leading-snug text-white/50">
            {isLocked ? t('images.lockedHint', { n: slot.index }) : slot.prompt}
          </p>
        </div>
        {!isLocked && <PrimitiveActions title={slot.description || name} actions={actions} />}
      </div>

      {slot.state === 'ready' && (
        <Button variant="primary" size="sm" icon={Sparkles} onClick={onGenerate} disabled={isBlocked} className="self-start">
          {t('images.generate')}
        </Button>
      )}
      {slot.state === 'pending' && (
        <div className="flex gap-2">
          <Button variant="primary" size="sm" icon={Check} onClick={onValidate} isLoading={isValidating}>
            {t('images.validate')}
          </Button>
          <Button variant="plain" size="sm" onClick={onReject} disabled={isValidating}>
            {t('images.reject')}
          </Button>
        </div>
      )}
      {slot.state === 'validated' && (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onGenerate} disabled={isBlocked} className="self-start">
          {t('images.regenerate')}
        </Button>
      )}
    </article>
  );
}
