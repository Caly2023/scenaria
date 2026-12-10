import { Mic, MicOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSpeechToText } from '@/hooks/useSpeechToText';
import { triggerHaptic } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import { IconButton } from './IconButton';

/** Dictation in the composer; hidden where the browser cannot listen. */
export function DictationButton({ onResult, disabled = false }: { onResult: (text: string) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const { isListening, toggleListening, isSupported } = useSpeechToText({ onResult });
  if (!isSupported) return null;

  return (
    <IconButton
      label={t('common.dictation')}
      size={40}
      disabled={disabled}
      active={isListening}
      onClick={() => {
        triggerHaptic('light');
        toggleListening();
      }}
      className={cn(isListening && '!bg-red-500 !text-white')}
    >
      {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
    </IconButton>
  );
}
