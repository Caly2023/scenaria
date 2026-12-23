import { aiErrorKey } from '@shared/aiErrors';
import type { FlowWaiting } from '@shared/flowCaller';
import type { StageName } from '@shared/api';
import { closePendingRequests, textOf, toolResponsePart } from '@shared/doctorTurns';
import { runDoctorLoop, withStopDirective } from '@shared/doctorLoop';
import { callFlow, newId } from '@/lib/api';
import i18n from '@/lib/i18n';
import { readJson, removeByPrefix, writeJson } from '@/lib/storage';
import { createStore, type Store } from '@/lib/store';
import { formatDoctorContext, loadProjectSnapshot } from './context';
import { SENSITIVE_TOOLS, executeTool, type ToolContext } from './tools';
import { appendResponses, buildHistory, changeToApprove, classifyComplexity, restoreMessages, type DoctorMessage } from './history';

const PREFIX = 'scenaria:doctor:';
const KEEP = 40;

interface DoctorState {
  messages: DoctorMessage[];
  /** Why the answer is late; null when it is not. */
  waiting: FlowWaiting | null;
}

/**
 * The Script Doctor of one project. It lives outside the screens: leaving the
 * conversation does not lose the answer being written, and closing the app
 * neither (the server finishes it, `jobId` finds it again). Every change to the
 * project waits for the user's approval, however long that takes.
 */
export interface DoctorSession {
  store: Store<DoctorState>;
  /** Picks up an answer left unfinished when the app was closed. */
  resume: () => void;
  send: (text: string, stage: StageName, kind?: 'answers') => void;
  retry: () => void;
  approve: () => Promise<void>;
  cancel: () => void;
  /** Stops everything and forgets the conversation. */
  clear: () => void;
}

function createSession(projectId: string): DoctorSession {
  const key = PREFIX + projectId;
  const store = createStore<DoctorState>({ messages: restoreMessages(readJson(key)), waiting: null });
  let controller = new AbortController();
  let running = false;

  const last = (): DoctorMessage | undefined => store.get().messages.at(-1);
  const setMessages = (all: DoctorMessage[]) => {
    const messages = all.slice(-KEEP);
    store.set({ ...store.get(), messages });
    writeJson(key, messages.length > 0 ? messages : null);
  };
  const patch = (id: string, change: (m: DoctorMessage) => Partial<DoctorMessage>) =>
    setMessages(store.get().messages.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));
  const setWaiting = (waiting: FlowWaiting | null) => store.set({ ...store.get(), waiting });

  const toolContext = (id: string): ToolContext => ({
    projectId,
    onQuestions: (questions) => patch(id, () => ({ questions })),
    onSuggestedActions: (suggestedActions) => patch(id, () => ({ suggestedActions })),
    onShowStage: (showStage) => patch(id, () => ({ showStage })),
  });

  /** Runs the assistant until it answers, needs an approval, or fails. */
  const answer = async ({ id, stage = 'Project Brief', complexity = 'moderate', jobId: savedJobId }: DoctorMessage) => {
    if (running) return;
    running = true;
    const { signal } = controller;
    let resumeJobId = savedJobId;
    try {
      const snapshot = await loadProjectSnapshot(projectId);
      if (signal.aborted) return;
      const result = await runDoctorLoop({
        history: buildHistory(store.get().messages),
        context: formatDoctorContext(snapshot, stage),
        activeStage: stage,
        complexity,
        callModel: (input) => {
          const jobId = resumeJobId ?? newId();
          const resume = resumeJobId !== undefined;
          resumeJobId = undefined;
          patch(id, () => ({ jobId }));
          return callFlow('scriptDoctor', input, { signal, jobId, resume, onWaiting: setWaiting });
        },
        isSensitive: (name) => SENSITIVE_TOOLS.has(name),
        executeTool: (call) => executeTool(call, toolContext(id)),
        // Each finished exchange is kept at once: a restart goes on from there.
        onTurns: (turns) => patch(id, (m) => ({ jobId: undefined, turns: [...(m.turns ?? []), ...turns] })),
      });
      if (signal.aborted) return;
      const final = result.turns.at(-1);
      if (result.status === 'paused' && final) {
        patch(id, (m) => ({
          jobId: undefined,
          status: 'awaiting',
          content: textOf(final),
          turns: appendResponses([...(m.turns ?? []), final], result.completed),
        }));
      } else {
        patch(id, (m) => ({
          jobId: undefined,
          status: 'done',
          content: result.status === 'done' ? result.text : i18n.t('doctor.maxIterations'),
          // After the last exchange, only a final answer is still to be kept.
          turns: final?.role === 'model' ? [...(m.turns ?? []), final] : m.turns,
        }));
      }
    } catch (error) {
      if (signal.aborted) return;
      console.warn('[doctor] request failed', error);
      patch(id, () => ({ jobId: undefined, status: 'error', errorKey: aiErrorKey(error) }));
    } finally {
      if (!signal.aborted) {
        running = false;
        setWaiting(null);
      }
    }
  };

  /** A change left without an answer counts as refused, so the history stays valid. */
  const cancel = () => {
    const message = last();
    if (message?.status !== 'awaiting') return;
    patch(message.id, (m) => ({
      status: 'done',
      content: [m.content, i18n.t('doctor.refused')].filter(Boolean).join('\n\n'),
      turns: closePendingRequests(m.turns ?? []),
    }));
  };

  return {
    store,
    cancel,

    resume() {
      const message = last();
      if (message?.status === 'pending') void answer(message);
    },

    send(text, stage, kind) {
      const content = text.trim();
      if (!content || last()?.status === 'pending') return;
      cancel();
      const reply: DoctorMessage = { id: newId(), role: 'assistant', content: '', status: 'pending', stage, complexity: classifyComplexity(content) };
      setMessages([
        // A failed answer is over once the conversation goes on without it.
        ...store.get().messages.map((m) => (m.status === 'error' ? { ...m, status: 'done' as const, errorKey: undefined } : m)),
        { id: newId(), role: 'user', content, kind, status: 'done' },
        reply,
      ]);
      void answer(reply);
    },

    /** The same request again, from the last finished exchange: a change already made is not made twice. */
    retry() {
      const message = last();
      if (message?.status !== 'error') return;
      patch(message.id, () => ({ status: 'pending', errorKey: undefined }));
      void answer({ ...message, jobId: undefined });
    },

    async approve() {
      const message = last();
      const call = changeToApprove(message);
      if (!message || !call || running) return;
      const { signal } = controller;
      // Pending at once: a second tap finds nothing left to approve.
      running = true;
      patch(message.id, () => ({ status: 'pending' }));
      const result = await executeTool(call, toolContext(message.id));
      if (signal.aborted) return;
      running = false;
      patch(message.id, (m) => ({
        status: 'awaiting',
        complexity: 'moderate',
        turns: appendResponses(m.turns ?? [], [toolResponsePart(call, withStopDirective(call, result))]),
      }));
      const updated = last();
      if (!updated || changeToApprove(updated)) return;
      patch(updated.id, () => ({ status: 'pending', content: '' }));
      void answer(updated);
    },

    clear() {
      controller.abort();
      controller = new AbortController();
      running = false;
      store.set({ messages: [], waiting: null });
      writeJson(key, null);
    },
  };
}

const sessions = new Map<string, DoctorSession>();

export function doctorSession(projectId: string): DoctorSession {
  const existing = sessions.get(projectId);
  if (existing) return existing;
  const session = createSession(projectId);
  sessions.set(projectId, session);
  return session;
}

/** One project is deleted, or (without an id) the user leaves: nothing stays on the device. */
export function forgetDoctor(projectId?: string): void {
  for (const [id, session] of sessions) {
    if (projectId !== undefined && id !== projectId) continue;
    session.clear();
    sessions.delete(id);
  }
  removeByPrefix(PREFIX + (projectId ?? ''));
}
