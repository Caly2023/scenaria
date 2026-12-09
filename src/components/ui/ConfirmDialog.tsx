import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { triggerHaptic } from '@/lib/haptics';
import { Sheet } from './Sheet';
import { Button } from './Button';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Awaited: the dialog stays open, its button busy, until the action is done. */
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** danger: destructive action (red label). */
  variant?: 'default' | 'danger';
}

/**
 * The one confirmation of the app (delete, next stage, regenerate): an action
 * sheet on phones, a small centred dialog on desktop.
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'default',
}: ConfirmDialogProps) {
  const { t } = useTranslation();
  const [isBusy, setIsBusy] = useState(false);

  const confirm = async () => {
    if (variant === 'danger') triggerHaptic('warning');
    setIsBusy(true);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      // The action reports its own error; the dialog stays open to retry or cancel.
      console.error(error);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="auto"
      isBusy={isBusy}
      footer={
        <div className="flex flex-col gap-2 md:flex-row-reverse">
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            size="lg"
            fullWidth
            isLoading={isBusy}
            onClick={confirm}
            className="md:flex-1"
          >
            {confirmLabel}
          </Button>
          <Button variant="plain" size="lg" fullWidth disabled={isBusy} onClick={onClose} className="md:flex-1">
            {cancelLabel ?? t('common.cancel')}
          </Button>
        </div>
      }
    >
      {description && <div className="px-1 pb-1 text-center text-subhead leading-relaxed text-white/60">{description}</div>}
    </Sheet>
  );
}
