import { useTranslation } from 'react-i18next';
import { ChatMessage } from '../../ui/ChatMessage';
import { TypingDots } from '../../ui/TypingDots';
import { InlineAlert } from '../../ui/InlineAlert';
import type { DiscoveryMessage } from './discoverySession';

interface DiscoveryThreadProps {
  messages: DiscoveryMessage[];
  isTyping: boolean;
  errorKey: string | null;
  onRetry: () => void;
  onDismissError: () => void;
}

export function DiscoveryThread({ messages, isTyping, errorKey, onRetry, onDismissError }: DiscoveryThreadProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-5 md:space-y-7">
      {messages
        .filter((message) => message.content.trim() !== '')
        .map((message) => (
          <ChatMessage key={message.id} role={message.role === 'user' ? 'user' : 'assistant'} text={message.content} />
        ))}
      {isTyping && <TypingDots label={t('discovery.typing')} />}
      {errorKey && <InlineAlert message={t(errorKey)} onRetry={onRetry} onDismiss={onDismissError} />}
    </div>
  );
}
