import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Question } from '@/types';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { Sheet } from './Sheet';
import { Button } from './Button';
import {
  buildAnswersMessage,
  isAnswered,
  keepPunctuationAttached,
  questionnaireReducer,
  type QuestionnaireAction,
  type QuestionnaireState,
} from '@/shared/questionnaire';

interface QuestionnaireSheetProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  /** Kept by the parent, so answers survive closing and reopening the sheet. */
  state: QuestionnaireState;
  onChange: (state: QuestionnaireState) => void;
  /** Receives the one message that gathers every answer (Markdown). */
  onSubmit: (message: string) => void;
  disabled?: boolean;
  /** Opened from another sheet (the Script Doctor on phones). */
  stacked?: boolean;
}

/** The assistant's questions, one at a time: pick a proposal or write your own answer. */
export function QuestionnaireSheet({ isOpen, onClose, questions, state, onChange, onSubmit, disabled = false, stacked = false }: QuestionnaireSheetProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const shownIndex = useRef(state.index);

  const total = questions.length;
  const index = Math.min(state.index, total - 1);
  const question = questions[index];
  const answer = state.answers[index];
  const isLast = index === total - 1;
  const hasAnswer = question ? isAnswered(question, answer) : false;
  const anyAnswer = questions.some((q, i) => isAnswered(q, state.answers[i]));
  const hasCustom = (answer?.custom.trim() ?? '') !== '';

  const dispatch = (action: QuestionnaireAction) => onChange(questionnaireReducer(state, action));

  // A new question takes the focus, so screen readers read it.
  useEffect(() => {
    if (!isOpen || shownIndex.current === index) return;
    shownIndex.current = index;
    headingRef.current?.focus({ preventScroll: true });
  }, [index, isOpen]);

  if (!question) return null;

  const choose = (choice: number) => {
    if (answer?.choice !== choice || hasCustom) triggerHaptic('light');
    dispatch({ type: 'choose', choice });
  };

  const submit = () => {
    const message = buildAnswersMessage(questions, state.answers);
    if (message) onSubmit(message);
  };

  const advance = () => {
    if (isLast) submit();
    else if (hasAnswer) dispatch({ type: 'next' });
  };

  // Arrow keys move the choice, like native radio buttons.
  const onOptionKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const target = (i + step + question.options.length) % question.options.length;
    choose(target);
    optionRefs.current[target]?.focus();
  };

  const selected = hasCustom ? null : answer?.choice ?? null;
  const tabStop = selected ?? 0;

  const footer = (
    <div className="flex items-center gap-2">
      <Button
        variant="plain"
        onClick={() => dispatch({ type: 'back' })}
        className={cn('-ml-2', index === 0 && 'invisible')}
        aria-hidden={index === 0 || undefined}
        tabIndex={index === 0 ? -1 : undefined}
      >
        {t('questionnaire.previous')}
      </Button>
      <div className="flex-1" />
      {!isLast && (
        <Button variant="plain" onClick={() => dispatch({ type: 'skip' })}>
          {t('questionnaire.skip')}
        </Button>
      )}
      <Button
        onClick={advance}
        disabled={disabled || (isLast ? !anyAnswer : !hasAnswer)}
        className="min-w-[112px]"
      >
        {isLast ? t('questionnaire.send') : t('questionnaire.next')}
      </Button>
    </div>
  );

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title={t('questionnaire.title')} size="auto" stacked={stacked} footer={footer}>
      <div className="space-y-5 pb-1">
        <div className="space-y-2.5">
          <div className="flex gap-1" aria-hidden>
            {questions.map((q, i) => (
              <span
                key={i}
                className={cn(
                  'h-[3px] flex-1 rounded-full transition-colors',
                  i === index ? 'bg-gold' : isAnswered(q, state.answers[i]) ? 'bg-gold/45' : 'bg-white/10',
                )}
              />
            ))}
          </div>
          <p className="text-caption tabular-nums text-white/45">
            <span className="sr-only">{t('questionnaire.progress', { current: index + 1, total })}</span>
            <span aria-hidden>
              {index + 1}/{total}
            </span>
          </p>
          <h3 id={headingId} ref={headingRef} tabIndex={-1} className="text-title2 font-semibold leading-snug tracking-tight text-white outline-none">
            {keepPunctuationAttached(question.question)}
          </h3>
        </div>

        <div role="radiogroup" aria-labelledby={headingId} className="space-y-2">
          {question.options.map((option, i) => {
            const isSelected = selected === i;
            return (
              <button
                key={`${index}-${i}`}
                ref={(el) => {
                  optionRefs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={i === tabStop ? 0 : -1}
                onClick={() => choose(i)}
                onKeyDown={(event) => onOptionKeyDown(event, i)}
                className={cn(
                  'flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-base transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold',
                  isSelected
                    ? 'border-gold/70 bg-gold/[0.12] text-white'
                    : 'border-transparent bg-white/[0.05] text-white/85 active:bg-white/[0.09] md:hover:bg-white/[0.08]',
                )}
              >
                <span className="flex-1">{keepPunctuationAttached(option)}</span>
                <Check className={cn('h-5 w-5 flex-shrink-0 text-gold transition-opacity', isSelected ? 'opacity-100' : 'opacity-0')} strokeWidth={2.25} aria-hidden />
              </button>
            );
          })}
          <textarea
            key={index}
            value={answer?.custom ?? ''}
            onChange={(event) => dispatch({ type: 'write', text: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!disabled && (isLast ? anyAnswer : hasAnswer)) advance();
              }
            }}
            rows={2}
            placeholder={t('questionnaire.other')}
            aria-label={t('questionnaire.otherLabel')}
            className={cn(
              'block w-full resize-none rounded-2xl border bg-white/[0.05] px-4 py-3 text-base text-white outline-none transition-colors placeholder:text-white/40',
              hasCustom ? 'border-gold/70 bg-gold/[0.12]' : 'border-transparent focus:border-white/20',
            )}
          />
        </div>
      </div>
    </Sheet>
  );
}
