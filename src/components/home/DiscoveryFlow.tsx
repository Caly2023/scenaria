import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExtractedData } from '@/types';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { Composer, ComposerDock } from '../ui/Composer';
import { Button } from '../ui/Button';
import { useDiscoverySession } from './discovery/useDiscoverySession';
import { MIN_MESSAGES_FOR_SYNTHESIS, openQuestionnaire, type DiscoveryMessage } from './discovery/discoverySession';
import { startQuestionnaire, type QuestionnaireState } from '@/lib/questionnaire';
import { QuestionnaireSheet } from '../ui/QuestionnaireSheet';
import { DiscoveryThread } from './discovery/DiscoveryThread';
import { SynthesisReview } from './discovery/SynthesisReview';

interface DiscoveryFlowProps {
  initialIdea: string;
  onValidate: (data: ExtractedData) => Promise<void>;
  onCancel: () => void;
  error?: string | null;
  onClearError?: () => void;
}

/** From an idea to a project: a short chat with the assistant, then its synthesis to review. */
export function DiscoveryFlow({ initialIdea, onValidate, onCancel, error = null, onClearError }: DiscoveryFlowProps) {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const session = useDiscoverySession(initialIdea);
  const [input, setInput] = useState('');
  const [isHidden, setIsHidden] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  // The dock (composer, and "Synthétiser" above it) floats over the thread: the
  // thread keeps that much room at its end, so the last message is never hidden.
  const [dockHeight, setDockHeight] = useState(120);
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const observer = new ResizeObserver(() => setDockHeight(dock.offsetHeight));
    observer.observe(dock);
    return () => observer.disconnect();
  }, [session.extracted]);
  const pending = session.extracted ? null : openQuestionnaire(session.messages);
  const [isAnswering, setIsAnswering] = useState(false);
  // The questionnaire last opened (kept mounted while its sheet slides away) and
  // the answers in progress per assistant message, kept while the sheet is closed.
  const [sheetFor, setSheetFor] = useState<DiscoveryMessage | null>(null);
  const [drafts, setDrafts] = useState<Record<string, QuestionnaireState>>({});

  // Keep the latest message in view (the page scrolls on phones, the panel on desktop).
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [session.messages, session.extracted, session.isTyping]);

  const create = async () => {
    if (!session.extracted || isCreating) return;
    triggerHaptic('medium');
    setIsCreating(true);
    try {
      await onValidate(session.extracted);
      session.discard();
    } catch {
      // HomePage shows the error under the card.
    } finally {
      setIsCreating(false);
    }
  };

  const canSynthesize = !session.extracted && !session.isTyping && session.messages.length >= MIN_MESSAGES_FOR_SYNTHESIS;
  const textButton = 'flex h-10 items-center gap-1 border-none bg-transparent px-1 text-subhead text-white/55 transition-colors active:opacity-60 md:hover:text-white';

  return (
    <div className="relative z-10 flex w-full flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between md:py-2">
        <button
          type="button"
          className={cn(textButton, '-ml-1')}
          onClick={() => {
            triggerHaptic('light');
            session.discard();
            onCancel();
          }}
        >
          {t('common.cancel')}
        </button>
        <button type="button" className={cn(textButton, '-mr-1')} aria-expanded={!isHidden} onClick={() => setIsHidden(!isHidden)}>
          {isHidden ? t('common.showConversation') : t('common.hideConversation')}
          <ChevronDown className={cn('h-4 w-4 transition-transform', isHidden && 'rotate-180')} />
        </button>
      </div>

      <div
        className="mx-auto w-full max-w-3xl flex-1 space-y-8 pb-[calc(var(--dock-height)+16px)] pt-4 md:pb-8"
        style={{ '--dock-height': `${dockHeight}px` } as CSSProperties}
      >
        {isHidden ? (
          <p className="py-16 text-center text-subhead text-white/40">{t('common.assistantIdle')}</p>
        ) : (
          <DiscoveryThread
            messages={session.messages}
            isTyping={session.isTyping}
            errorKey={session.errorKey}
            onRetry={session.retry}
            onDismissError={session.dismissError}
            questionnaire={
              pending && !session.isTyping
                ? { messageId: pending.id, count: pending.questions?.length ?? 0, onOpen: () => {
                      setSheetFor(pending);
                      setIsAnswering(true);
                    }, disabled: !isOnline }
                : null
            }
          />
        )}

        {session.extracted && (
          <SynthesisReview
            data={session.extracted}
            onChange={session.updateExtracted}
            onCreate={create}
            isCreating={isCreating}
            error={error}
            onDismissError={() => onClearError?.()}
          />
        )}
        <div ref={bottomRef} aria-hidden className="scroll-mb-[calc(var(--dock-height)+16px)]" />
      </div>

      {sheetFor && (
        <QuestionnaireSheet
          isOpen={isAnswering && !session.isTyping && pending?.id === sheetFor.id}
          onClose={() => setIsAnswering(false)}
          questions={sheetFor.questions ?? []}
          state={drafts[sheetFor.id] ?? startQuestionnaire(sheetFor.questions?.length ?? 0)}
          onChange={(state) => setDrafts((all) => ({ ...all, [sheetFor.id]: state }))}
          disabled={!isOnline}
          onSubmit={(message) => {
            setIsAnswering(false);
            session.send(message, 'answers');
          }}
        />
      )}

      {!session.extracted && (
        <ComposerDock ref={dockRef} className="md:sticky md:bottom-0 md:mx-auto md:w-full md:max-w-3xl md:bg-gradient-to-t md:from-background md:from-70% md:to-transparent md:pb-2 md:pt-6">
          {canSynthesize && (
            <Button size="sm" variant="secondary" icon={Check} disabled={!isOnline} onClick={() => session.send(t('discovery.synthesisRequest'))} className="mb-2 !bg-gold/15 !text-gold">
              {t('common.synthesize')}
            </Button>
          )}
          <Composer
            value={input}
            onChange={setInput}
            onSubmit={() => {
              session.send(input);
              setInput('');
            }}
            placeholder={isOnline ? t('common.refinePlaceholder') : t('common.offlinePlaceholder')}
            disabled={session.isTyping || !isOnline}
            isSending={session.isTyping}
          />
        </ComposerDock>
      )}
    </div>
  );
}
