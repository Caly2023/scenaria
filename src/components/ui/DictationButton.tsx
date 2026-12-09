import { Mic, MicOff } from 'lucide-react';
import { useSpeechToText } from '@/hooks/useSpeechToText';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { useTranslation } from 'react-i18next';

interface DictationButtonProps {
  onResult: (text: string) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export function DictationButton({ onResult, className, size = 'md', disabled = false }: DictationButtonProps) {
  const { t } = useTranslation();
  const { isListening, toggleListening, isSupported } = useSpeechToText({
    onResult
  });

  if (!isSupported) return null;

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12'
  };

  const iconClasses = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  const label = t('common.dictation', { defaultValue: 'Dictation' });

  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light');
        toggleListening();
      }}
      disabled={disabled}
      aria-label={label}
      aria-pressed={isListening}
      title={label}
      className={cn(
        "rounded-full flex items-center justify-center transition-colors border-none flex-shrink-0 disabled:opacity-40",
        sizeClasses[size],
        isListening ? "bg-red-500 text-white animate-pulse" : "bg-transparent text-white/75 active:bg-white/10 md:hover:text-white md:hover:bg-white/5",
        className
      )}
    >
      {isListening ? <MicOff className={iconClasses[size]} /> : <Mic className={iconClasses[size]} />}
    </button>
  );
}
