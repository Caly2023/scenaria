import { useTranslation } from 'react-i18next';
import { ChatMessage } from '../../ui/ChatMessage';
import { TypingDots } from '../../ui/TypingDots';
import { InlineAlert } from '../../ui/InlineAlert';
import { QuestionnaireButton } from '../../ui/QuestionnaireButton';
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
              <QuestionnaireButton count={questionnaire.count} onOpen={questionnaire.onOpen} disabled={questionnaire.disabled} className="mt-1" />
            )}
          </div>
        ))}
      {isTyping && <TypingDots label={t('discovery.typing')} />}
      {errorKey && <InlineAlert message={t(errorKey)} onRetry={onRetry} onDismiss={onDismissError} />}
    </div>
  );
}
