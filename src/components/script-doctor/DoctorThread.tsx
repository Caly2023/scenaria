import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '@/contexts/ProjectContext';
import type { ScriptDoctorMessage } from '@/types/scriptDoctor';
import { useTts } from '../ui/useTts';
import { DoctorMessage } from './DoctorMessage';
import { DoctorStatus } from './DoctorStatus';

const APPLY = /apply|fix|refactor|appliquer|corriger/i;

/** The conversation with the Doctor; scrolls to each new message. */
export function DoctorThread() {
  const { t } = useTranslation();
  const {
    doctorMessages, isDoctorTyping, isHeavyThinking, activeTool, activeStage, currentProject, pendingToolCall,
    handleDoctorMessage, handleConfirmTool, handleCancelTool,
  } = useProject();
  const messages = doctorMessages as ScriptDoctorMessage[];
  const { speakingId, toggle } = useTts();
  const languages = currentProject?.metadata?.languages ?? [];
  const lastCount = useRef(messages.length);

  useEffect(() => {
    if (messages.length <= lastCount.current) {
      lastCount.current = messages.length;
      return;
    }
    lastCount.current = messages.length;
    const last = messages[messages.length - 1];
    const timer = window.setTimeout(() => {
      document.getElementById(`msg-${last.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => window.clearTimeout(timer);
  }, [messages]);

  const lastUserText = () => [...messages].reverse().find((message) => message.role === 'user')?.content;

  if (messages.length === 0 && !isDoctorTyping) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 py-16 text-center">
        <p className="text-body font-semibold text-white/80">{t('doctor.emptyTitle', { stage: t(`stages.${activeStage}.label`) })}</p>
        <p className="max-w-[280px] text-subhead text-white/45">{t('doctor.emptyBody')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      {messages.map((message, index) => (
        <DoctorMessage
          key={message.id}
          message={message}
          isStreaming={isDoctorTyping && index === messages.length - 1}
          pendingToolCall={pendingToolCall?.botMsgId === message.id ? pendingToolCall.call : null}
          isSpeaking={speakingId === message.id}
          onConfirmTool={handleConfirmTool}
          onCancelTool={handleCancelTool}
          onAction={(action) =>
            handleDoctorMessage(APPLY.test(action) ? JSON.stringify({ type: 'apply_suggestion', msgId: message.id, action }) : action)
          }
          onRetry={() => {
            const text = lastUserText();
            if (text) handleDoctorMessage(text);
          }}
          onSpeak={() => toggle(message.id, message.content, languages)}
        />
      ))}
      {isDoctorTyping && <DoctorStatus activeTool={activeTool} isHeavyThinking={isHeavyThinking} />}
    </div>
  );
}
