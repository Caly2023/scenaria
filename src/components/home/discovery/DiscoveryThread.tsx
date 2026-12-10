import { ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ChatMessage } from '../../ui/ChatMessage';
import { TypingDots } from '../../ui/TypingDots';
import { InlineAlert } from '../../ui/InlineAlert';
import { Button } from '../../ui/Button';
import type { DiscoveryMessage } from './discoverySession';

interface DiscoveryThreadProps {
  messages: DiscoveryMessage[];
  isTyping: boolean;
  errorKey: string | null;
  onRetry: () => void;
  onDismissError: () => void;
  /** The assistant's questionnaire still waiting for answers, under its message. */
  questionnaire?: { messageId: string; count: number; onOpen: () => void; disabled?: boolean } | null;
}

export function DiscoveryThread({ messages, isTyping, errorKey, onRetry, onDismissError, questionnaire = null }: DiscoveryThreadProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5 md:space-y-7">
      {messages
        .filter((message) => message.content.trim() !== '')
        .map((message) => (
          <div key={message.id}>
            <ChatMessage role={message.role === 'user' ? 'user' : 'assistant'} text={message.content} markdown={message.kind === 'answers'} />
            {questionnaire?.messageId === message.id && (
              <Button
                size="sm"
                variant="secondary"
                icon={ListChecks}
                aria-haspopup="dialog"
                disabled={questionnaire.disabled}
                onClick={questionnaire.onOpen}
                className="mt-1 !bg-gold/15 !text-gold"
              >
                {questionnaire.count === 1 ? t('discovery.questions.openOne') : t('discovery.questions.openMany', { count: questionnaire.count })}
              </Button>
            )}
          </div>
        ))}
      {isTyping && <TypingDots label={t('discovery.typing')} />}
      {errorKey && <InlineAlert message={t(errorKey)} onRetry={onRetry} onDismiss={onDismissError} />}
    </div>
  );
}
