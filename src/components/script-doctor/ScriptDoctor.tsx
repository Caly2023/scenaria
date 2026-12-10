import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useDoctor } from '@/contexts/ProjectContext';
import { Sheet } from '../ui/Sheet';
import { Composer } from '../ui/Composer';
import { IconButton } from '../ui/IconButton';
import { DoctorThread } from './DoctorThread';

/** The Script Doctor: a tall sheet on phones, a side panel on desktop. */
export function ScriptDoctor() {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const { isDoctorOpen, handleCloseDoctor } = useDoctor();

  if (isMobile) {
    return (
      <Sheet isOpen={isDoctorOpen} onClose={handleCloseDoctor} title={t('common.scriptDoctor')} footer={<DoctorComposer />}>
        <DoctorThread />
      </Sheet>
    );
  }

  return (
    <section aria-label={t('common.scriptDoctor')} className="flex h-full w-full flex-col overflow-hidden bg-background">
      <header className="flex h-16 flex-shrink-0 items-center justify-between border-b border-white/5 pl-5 pr-2">
        <h2 className="text-body font-semibold text-white">{t('common.scriptDoctor')}</h2>
        <IconButton label={t('common.close')} onClick={handleCloseDoctor}>
          <X className="h-5 w-5" />
        </IconButton>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        <DoctorThread />
      </div>
      <div className="flex-shrink-0 border-t border-white/5 px-3 py-3">
        <DoctorComposer autoFocus={isDoctorOpen} />
      </div>
    </section>
  );
}

function DoctorComposer({ autoFocus = false }: { autoFocus?: boolean }) {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const { handleDoctorMessage, isDoctorTyping } = useDoctor();
  const [value, setValue] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Desktop: the panel stays mounted while closed, so focus only when it opens.
  // Phones: the keyboard shows only when the user taps the field.
  useEffect(() => {
    if (!autoFocus) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, [autoFocus]);

  return (
    <Composer
      ref={inputRef}
      value={value}
      onChange={setValue}
      onSubmit={() => {
        if (!value.trim()) return;
        void handleDoctorMessage(value);
        setValue('');
      }}
      placeholder={isOnline ? t('common.askTheDoctor') : t('common.offlinePlaceholder')}
      disabled={!isOnline}
      isSending={isDoctorTyping}
    />
  );
}
