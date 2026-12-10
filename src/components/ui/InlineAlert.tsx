import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';

interface InlineAlertProps {
  message: string;
  title?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

/** A real error, said clearly where it happened, with "Réessayer" when it makes sense. */
export function InlineAlert({ message, title, onRetry, onDismiss, className }: InlineAlertProps) {
  const { t } = useTranslation();
  return (
    <div role="alert" className={cn('flex items-start gap-3 rounded-2xl bg-red-500/10 py-3 pl-4 pr-2 text-subhead', className)}>
      <div className="min-w-0 flex-1 py-0.5">
        {title && <p className="font-semibold text-red-300">{title}</p>}
        <p className="text-red-200/90">{message}</p>
        {onRetry && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onRetry();
            }}
            className="mt-1 border-none bg-transparent p-0 font-semibold text-white active:opacity-70"
          >
            {t('common.retry')}
          </button>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onDismiss();
          }}
          aria-label={t('common.close')}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border-none bg-transparent text-red-300 active:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
