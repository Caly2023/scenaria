import { useTranslation } from 'react-i18next';
import { triggerHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { IconButton } from './IconButton';

/** Opens the stories drawer (two-line glyph on a frosted round button). */
export function MenuButton({ onClick, className }: { onClick: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <IconButton
      label={t('common.openMenu')}
      className={cn(
        'h-10 w-10 bg-white/[0.07] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ring-inset ring-white/[0.08] backdrop-blur-xl active:bg-white/15 md:hover:bg-white/[0.12]',
        className,
      )}
      onClick={() => {
        triggerHaptic('light');
        onClick();
      }}
    >
      <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
        <path d="M5 9h14M5 15h9" />
      </svg>
    </IconButton>
  );
}
