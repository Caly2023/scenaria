import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowUp, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { DictationButton } from './DictationButton';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  /** Shows the "+" button on the left. */
  onAttach?: () => void;
  attachLabel?: string;
  /** Typing and sending are off (e.g. offline, or the assistant is answering). */
  disabled?: boolean;
  /** The message is on its way: the send button shows a spinner. */
  isSending?: boolean;
  className?: string;
}

const MAX_HEIGHT = 168; // about 7 lines, then the field scrolls

/**
 * One-line message field, like the ChatGPT and Gemini apps: "+" on the left,
 * the text in the middle (it grows with what is typed), dictation and send
 * on the right. Enter sends, Shift+Enter adds a line.
 */
export const Composer = forwardRef<HTMLTextAreaElement, ComposerProps>(function Composer(
  { value, onChange, onSubmit, placeholder, onAttach, attachLabel, disabled = false, isSending = false, className },
  ref
) {
  const { t } = useTranslation();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => textareaRef.current as HTMLTextAreaElement);

  // Fit the field to its text, including when it is cleared after sending.
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !disabled && !isSending;

  const send = () => {
    if (!canSend) return;
    triggerHaptic('medium');
    onSubmit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const appendDictation = (text: string) => {
    const current = textareaRef.current?.value ?? value;
    onChange(current + (current && !current.endsWith(' ') ? ' ' : '') + text);
  };

  return (
    <div
      className={cn(
        'flex w-full items-end gap-0.5 rounded-[26px] bg-[#1e1f20] p-1.5 transition-shadow',
        'md:shadow-[0_8px_30px_rgba(0,0,0,0.35)]',
        className
      )}
    >
      {onAttach && (
        <IconButton
          label={attachLabel ?? t('common.importText')}
          disabled={disabled}
          onClick={() => {
            triggerHaptic('light');
            onAttach();
          }}
        >
          <Plus className="h-[22px] w-[22px]" />
        </IconButton>
      )}

      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        aria-label={placeholder}
        rows={1}
        disabled={disabled}
        enterKeyHint="send"
        className={cn(
          'block min-h-10 min-w-0 flex-1 resize-none border-none bg-transparent px-2 py-[9px] text-[17px] leading-[22px] text-white outline-none no-scrollbar',
          'placeholder:text-white/40 disabled:opacity-50',
          !onAttach && 'pl-3'
        )}
        style={{ maxHeight: MAX_HEIGHT }}
      />

      <DictationButton onResult={appendDictation} disabled={disabled} />

      <button
        type="button"
        onClick={send}
        disabled={!canSend}
        aria-label={t('common.send')}
        className={cn(
          'flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-none transition-colors duration-200',
          canSend || isSending ? 'bg-white text-black active:bg-white/80' : 'bg-white/10 text-white/35'
        )}
      >
        {isSending ? (
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/20 border-t-black" />
        ) : (
          <ArrowUp className="h-5 w-5" strokeWidth={2.25} />
        )}
      </button>
    </div>
  );
});

function IconButton({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-none bg-transparent text-white/75 transition-colors active:bg-white/10 disabled:opacity-40 md:hover:bg-white/5 md:hover:text-white"
    >
      {children}
    </button>
  );
}

/**
 * Pins the composer to the bottom of the screen on phones, right above the
 * keyboard when it shows; on larger screens it stays in the page flow.
 */
export function ComposerDock({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('composer-dock', className)}>{children}</div>;
}
