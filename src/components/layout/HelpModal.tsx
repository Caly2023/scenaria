import { useTranslation } from 'react-i18next';
import { Sheet } from '../ui/Sheet';

/** Keyboard shortcuts (desktop). */
export function HelpModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const shortcuts = [
    { keys: 'Alt + S', label: t('help.home') },
    { keys: 'Alt + D', label: t('help.doctor') },
    { keys: 'Alt + H', label: t('help.help') },
    { keys: '←', label: t('help.prevStage') },
    { keys: '→', label: t('help.nextStage') },
  ];
  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={t('help.title')} size="auto">
      <dl className="overflow-hidden rounded-2xl bg-white/[0.05]">
        {shortcuts.map(({ keys, label }) => (
          <div key={keys} className="flex min-h-[52px] items-center justify-between gap-4 border-white/[0.07] px-4 [&+&]:border-t">
            <dt className="text-base text-white">{label}</dt>
            <dd>
              <kbd className="rounded-md bg-white/10 px-2 py-1 font-sans text-subhead text-white/70">{keys}</kbd>
            </dd>
          </div>
        ))}
      </dl>
    </Sheet>
  );
}
