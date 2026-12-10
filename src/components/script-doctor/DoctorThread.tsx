import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDoctor, useProjectData } from '@/contexts/ProjectContext';
import { useTts } from '../ui/useTts';
import { QuestionnaireSheet } from '../ui/QuestionnaireSheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { startQuestionnaire, type QuestionnaireState } from '@/lib/questionnaire';
import type { ScriptDoctorMessage } from '@/types/scriptDoctor';
import { DoctorMessage } from './DoctorMessage';
import { DoctorStatus } from './DoctorStatus';

const APPLY = /apply|fix|refactor|appliquer|corriger/i;

/** The conversation with the Doctor; scrolls to each new message. */
export function DoctorThread() {
  const { t } = useTranslation();
  const { activeStage, currentProject } = useProjectData();
  const { doctorMessages: messages, isDoctorTyping, isHeavyThinking, activeTool, pendingToolCall, handleDoctorMessage, handleConfirmTool, handleCancelTool } =
    useDoctor();
  const { speakingId, toggle } = useTts();
  const languages = currentProject?.metadata?.languages ?? [];
  const lastCount = useRef(messages.length);
  const isMobile = useIsMobile();
  const isOnline = useOnlineStatus();
  // The questionnaire of the last answer, kept mounted while its sheet closes,
  // and the answers in progress per message (kept when the sheet is closed).
  const last = messages[messages.length - 1];
  const pending = !isDoctorTyping && !pendingToolCall && last?.role === 'assistant' && last.questions?.length ? last : null;
  const [sheetFor, setSheetFor] = useState<ScriptDoctorMessage | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, QuestionnaireState>>({});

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
            if (text) void handleDoctorMessage(text);
          }}
          onSpeak={() => toggle(message.id, message.content, languages)}
          questionsDisabled={!isOnline}
          onOpenQuestions={
            pending?.id === message.id
              ? () => {
                  setSheetFor(message);
                  setIsAnswering(true);
                }
              : undefined
          }
        />
      ))}
      {isDoctorTyping && <DoctorStatus activeTool={activeTool} isHeavyThinking={isHeavyThinking} />}
      {sheetFor && (
        <QuestionnaireSheet
          isOpen={isAnswering && pending?.id === sheetFor.id}
          onClose={() => setIsAnswering(false)}
          questions={sheetFor.questions ?? []}
          state={drafts[sheetFor.id] ?? startQuestionnaire(sheetFor.questions?.length ?? 0)}
          onChange={(state) => setDrafts((all) => ({ ...all, [sheetFor.id]: state }))}
          disabled={!isOnline}
          stacked={isMobile}
          onSubmit={(message) => {
            setIsAnswering(false);
            void handleDoctorMessage(message, 'answers');
          }}
        />
      )}
    </div>
  );
}
