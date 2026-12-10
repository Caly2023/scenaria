import { useTranslation } from 'react-i18next';
import { triggerHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { IconButton } from './IconButton';

/** Opens the stories drawer (the two-line glyph of the Gemini and ChatGPT apps). */
export function MenuButton({ onClick, className }: { onClick: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <IconButton
      label={t('common.openMenu')}
      className={className}
      onClick={() => {
        triggerHaptic('light');
        onClick();
      }}
    >
      <span aria-hidden className="flex flex-col items-start gap-[5px]">
        <span className={cn('h-[2px] w-5 rounded-full bg-current')} />
        <span className="h-[2px] w-3 rounded-full bg-current" />
      </span>
    </IconButton>
  );
}
