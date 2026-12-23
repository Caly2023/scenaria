import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { aiErrorKey } from '@shared/aiErrors';
import type { FlowWaiting } from '@shared/flowCaller';
import type { Complexity, Question, StageName, ToolCall } from '@shared/api';
import { closePendingRequests, toolResponsePart } from '@shared/doctorTurns';
import { runDoctorLoop, withStopDirective } from '@shared/doctorLoop';
import { callFlow, newId } from '@/lib/api';
import { readJson, writeJson } from '@/lib/storage';
import { formatDoctorContext, loadProjectSnapshot } from './context';
import { SENSITIVE_TOOLS, executeTool } from './tools';
import { appendResponses, buildHistory, classifyComplexity, type DoctorMessage } from './history';

export type { DoctorMessage } from './history';

export const doctorKey = (projectId: string) => `scenaria:doctor:${projectId}`;
const KEEP = 40;

/**
 * The Script Doctor of one project: the conversation (kept on the device), the
 * shared agent loop, and approvals before any change to the project.
 */
export function useDoctor(projectId: string, activeStage: StageName) {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<DoctorMessage[]>(() => readJson<DoctorMessage[]>(doctorKey(projectId)) ?? []);
  const [isTyping, setIsTyping] = useState(false);
  const [waiting, setWaiting] = useState<FlowWaiting | null>(null);
  const [pending, setPending] = useState<{ botId: string; call: ToolCall; queue: ToolCall[] } | null>(null);
  const messagesRef = useRef(messages);

  useEffect(() => {
    // Never keep a half-written answer: a restarted app starts clean.
    writeJson(doctorKey(projectId), messages.filter((m) => m.status === 'done' || m.role === 'user').slice(-KEEP));
  }, [projectId, messages]);

  const update = (fn: (prev: DoctorMessage[]) => DoctorMessage[]) => {
    messagesRef.current = fn(messagesRef.current);
    setMessages(messagesRef.current);
  };
  const updateBot = (id: string, fn: (m: DoctorMessage) => DoctorMessage) => update((prev) => prev.map((m) => (m.id === id ? fn(m) : m)));

  const toolContext = (botId: string) => ({
    projectId,
    onQuestions: (questions: Question[]) => updateBot(botId, (m) => ({ ...m, questions })),
    onSuggestedActions: (suggestedActions: string[]) => updateBot(botId, (m) => ({ ...m, suggestedActions })),
    onNavigate: (stage: StageName) => router.push({ pathname: '/project/[id]/[stage]', params: { id: projectId, stage } }),
  });

  const runLoop = async (botId: string, complexity: Complexity) => {
    try {
      const snapshot = await loadProjectSnapshot(projectId);
      const result = await runDoctorLoop({
        history: buildHistory(messagesRef.current),
        context: formatDoctorContext(snapshot, activeStage),
        activeStage,
        complexity,
        callModel: (input) => callFlow('scriptDoctor', input, { onWaiting: setWaiting }),
        isSensitive: (name) => SENSITIVE_TOOLS.has(name),
        executeTool: (call) => executeTool(call, toolContext(botId)),
      });
      if (result.status === 'paused') {
        const [first, ...queue] = result.pending;
        updateBot(botId, (m) => ({ ...m, status: 'awaiting', turns: appendResponses([...(m.turns ?? []), ...result.turns], result.completed) }));
        setPending({ botId, call: first, queue });
        return;
      }
      updateBot(botId, (m) => ({
        ...m,
        status: 'done',
        content: result.status === 'max_iterations' ? t('doctor.maxIterations') : result.text,
        turns: [...(m.turns ?? []), ...result.turns],
      }));
    } catch (error) {
      console.warn('[doctor] request failed', error);
      updateBot(botId, (m) => ({ ...m, status: 'error', errorKey: aiErrorKey(error) }));
    } finally {
      setIsTyping(false);
      setWaiting(null);
    }
  };

  /** Any pending change is answered as cancelled, so the history stays valid. */
  const cancelPending = () => {
    if (!pending) return;
    updateBot(pending.botId, (m) => ({ ...m, status: 'done', content: t('doctor.cancelled'), turns: m.turns ? closePendingRequests(m.turns) : m.turns }));
    setPending(null);
  };

  const send = (text: string, kind?: 'answers') => {
    const content = text.trim();
    if (!content || isTyping) return;
    cancelPending();
    const botId = newId();
    update((prev) => [
      ...prev,
      { id: newId(), role: 'user', content, kind, status: 'done' },
      { id: botId, role: 'assistant', content: '', status: 'pending' },
    ]);
    setIsTyping(true);
    void runLoop(botId, classifyComplexity(content));
  };

  const confirm = async () => {
    if (!pending) return;
    const { botId, call, queue } = pending;
    setPending(null);
    setIsTyping(true);
    const result = await executeTool(call, toolContext(botId));
    updateBot(botId, (m) => ({ ...m, turns: appendResponses(m.turns ?? [], [toolResponsePart(call, withStopDirective(call, result))]) }));
    const [next, ...rest] = queue;
    if (next) {
      setPending({ botId, call: next, queue: rest });
      setIsTyping(false);
      return;
    }
    updateBot(botId, (m) => ({ ...m, status: 'pending' }));
    await runLoop(botId, 'moderate');
  };

  const retry = () => {
    const index = messagesRef.current.map((m) => m.role).lastIndexOf('user');
    if (index === -1) return;
    const lastUser = messagesRef.current[index];
    // The failed exchange is replaced by the new attempt.
    update((prev) => prev.slice(0, index));
    send(lastUser.content, lastUser.kind);
  };

  return { messages, isTyping, waiting, pending: pending?.call ?? null, pendingBotId: pending?.botId ?? null, send, confirm, cancel: cancelPending, retry };
}
