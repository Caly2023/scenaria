import { Bot } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';

interface ScriptDoctorFABProps {
  isVisible: boolean;
  isBusy?: boolean;
  onOpen: () => void;
}

/** Desktop: opens the Script Doctor panel. */
export function ScriptDoctorFAB({ isVisible, isBusy, onOpen }: ScriptDoctorFABProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light');
        onOpen();
      }}
      aria-label={t('common.scriptDoctor')}
      title={t('common.scriptDoctor')}
      aria-hidden={!isVisible || undefined}
      tabIndex={isVisible ? undefined : -1}
      className={cn(
        'absolute bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full border-none bg-white text-black shadow-[0_8px_30px_rgba(0,0,0,0.5)] transition-[opacity,transform] duration-200 md:hover:bg-white/90',
        isVisible ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
      )}
    >
      <Bot className="h-6 w-6" strokeWidth={1.75} />
      {isBusy && <span aria-hidden className="absolute right-3 top-3 h-2 w-2 rounded-full bg-black" />}
    </button>
  );
}
