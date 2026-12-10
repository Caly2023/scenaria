import { Volume2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';
import type { ScriptDoctorMessage, ToolCall } from '@/types/scriptDoctor';
import { ChatMessage } from '../ui/ChatMessage';
import { InlineAlert } from '../ui/InlineAlert';
import { IconButton } from '../ui/IconButton';
import { Button } from '../ui/Button';
import { QuestionnaireButton } from '../ui/QuestionnaireButton';
import { ToolConfirmation } from './ToolConfirmation';

interface DoctorMessageProps {
  message: ScriptDoctorMessage;
  /** The answer is still being written: no actions yet. */
  isStreaming: boolean;
  pendingToolCall: ToolCall | null;
  isSpeaking: boolean;
  onConfirmTool: () => void;
  onCancelTool: () => void;
  onAction: (action: string) => void;
  onRetry: () => void;
  onSpeak: () => void;
  /** Set on the last answer while its questionnaire waits for answers. */
  onOpenQuestions?: () => void;
  questionsDisabled?: boolean;
}

const isErrorMessage = (message: ScriptDoctorMessage) =>
  message.status === '❌ Error' || String(message.content).startsWith('Error:');

export function DoctorMessage({ message, isStreaming, pendingToolCall, isSpeaking, onConfirmTool, onCancelTool, onAction, onRetry, onSpeak, onOpenQuestions, questionsDisabled = false }: DoctorMessageProps) {
  const { t } = useTranslation();
  const anchor = `msg-${message.id}`;

  if (message.role === 'user') return <ChatMessage id={anchor} role="user" text={message.content} markdown={message.kind === 'answers'} />;

  if (isErrorMessage(message)) {
    return <InlineAlert message={String(message.content).replace(/^Error:\s*/, '') || t('errors.ai.AI_ERROR')} onRetry={onRetry} />;
  }

  const reasoning = message.reasoning || message.thinking;

  return (
    <ChatMessage id={anchor} role="assistant">
      {reasoning && !isStreaming && (
        <details className="mb-3">
          <summary className="cursor-pointer text-subhead text-white/50">{t('doctor.reasoning')}</summary>
          <div className="scenaria-markdown mt-2 border-l border-white/10 pl-3 !text-subhead text-white/50">
            <ReactMarkdown>{reasoning}</ReactMarkdown>
          </div>
        </details>
      )}
      <div className="scenaria-markdown chat-markdown">
        <ReactMarkdown>{String(message.content)}</ReactMarkdown>
      </div>

      {pendingToolCall && <ToolConfirmation call={pendingToolCall} onConfirm={onConfirmTool} onCancel={onCancelTool} />}

      {!isStreaming && !pendingToolCall && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {onOpenQuestions && message.questions?.length ? (
            <QuestionnaireButton count={message.questions.length} onOpen={onOpenQuestions} disabled={questionsDisabled} />
          ) : null}
          {message.suggested_actions?.map((action) => (
            <Button key={action} size="sm" variant="secondary" onClick={() => (action === 'Retry' ? onRetry() : onAction(action))}>
              {action === 'Retry' ? t('common.retry') : action}
            </Button>
          ))}
          {message.content && (
            <IconButton label={isSpeaking ? t('common.stopReading') : t('common.readAloud')} active={isSpeaking} onClick={onSpeak} size={40} className="-ml-1">
              <Volume2 className="h-[18px] w-[18px]" />
            </IconButton>
          )}
        </div>
      )}
    </ChatMessage>
  );
}
