import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { aiErrorKey } from '@shared/aiErrors';
import type { FlowWaiting } from '@shared/flowCaller';
import type { ProjectExtraction } from '@shared/api';
import type { ExtractionDraft } from '@shared/newProject';
import { createMessage, startMessages, toDiscoveryTurns, type DiscoveryMessage } from '@shared/discovery';
import { callFlow, newId } from '@/lib/api';
import { interfaceLanguage } from '@/lib/i18n';
import { readJson, writeJson } from '@/lib/storage';

/** The conversation in progress, kept on the device so a closed app comes back to it. */
interface SavedDiscovery {
  idea: string;
  messages: DiscoveryMessage[];
  extracted: ExtractionDraft | null;
  /** The answer being written when the app was left: picked up from the server on return. */
  pendingJobId: string | null;
  updatedAt: number;
}

export const discoveryKey = (uid: string) => `scenaria:discovery:${uid}`;

/** A conversation left alone this long starts over. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function load(uid: string): SavedDiscovery | null {
  const saved = readJson<SavedDiscovery>(discoveryKey(uid));
  if (!saved || !Array.isArray(saved.messages) || Date.now() - (saved.updatedAt ?? 0) > MAX_AGE_MS) return null;
  return saved;
}

/**
 * The discovery chat of the "New idea" screen: the idea, the conversation,
 * the synthesis once the assistant has it. Same flow and same rules as the
 * website; the answer survives the app going to the background or closing.
 */
export function useDiscovery(uid: string) {
  const [initial] = useState(() => load(uid));
  const [idea, setIdea] = useState(initial?.idea ?? '');
  const [messages, setMessages] = useState<DiscoveryMessage[]>(initial?.messages ?? []);
  const [extracted, setExtracted] = useState<ExtractionDraft | null>(initial?.extracted ?? null);
  const [pendingJobId, setPendingJobId] = useState<string | null>(initial?.pendingJobId ?? null);
  const [isTyping, setIsTyping] = useState(false);
  const [waiting, setWaiting] = useState<FlowWaiting | null>(null);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    writeJson(discoveryKey(uid), messages.length === 0 ? null : { idea, messages, extracted, pendingJobId, updatedAt: Date.now() });
  }, [uid, idea, messages, extracted, pendingJobId]);

  const ask = async (currentIdea: string, conversation: DiscoveryMessage[], resumeJobId: string | null = null) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    const jobId = resumeJobId ?? newId();
    setPendingJobId(jobId);
    setIsTyping(true);
    setErrorKey(null);
    try {
      const reply = await callFlow(
        'discoveryChat',
        { idea: currentIdea, language: interfaceLanguage(), messages: toDiscoveryTurns(conversation) },
        { signal: current.signal, jobId, resume: resumeJobId !== null, onWaiting: setWaiting },
      );
      if (current.signal.aborted) return;
      setMessages([...conversation, createMessage(newId(), 'model', reply.text, { questions: reply.questions ?? [] })]);
      if (reply.extracted) setExtracted(reply.extracted satisfies ProjectExtraction);
      setPendingJobId(null);
    } catch (error) {
      if (current.signal.aborted) return;
      console.warn('[discovery] request failed', error);
      setErrorKey(aiErrorKey(error));
      setPendingJobId(null);
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setIsTyping(false);
        setWaiting(null);
      }
    }
  };

  // Back in the app with the last word ours: the answer may be waiting on the server.
  const resume = useEffectEvent(() => {
    const last = initial?.messages[initial.messages.length - 1];
    if (initial && !initial.extracted && last?.role === 'user') void ask(initial.idea, initial.messages, initial.pendingJobId);
  });
  useEffect(() => {
    const timer = setTimeout(resume, 0);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, []);

  /** Sends a message; the first one is the idea itself. `kind: 'answers'` for a questionnaire. */
  const send = (text: string, kind?: DiscoveryMessage['kind']) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;
    if (messages.length === 0) {
      const first = startMessages(newId(), trimmed);
      setIdea(trimmed);
      setMessages(first);
      void ask(trimmed, first);
      return;
    }
    const next = [...messages, createMessage(newId(), 'user', trimmed, { kind })];
    setMessages(next);
    void ask(idea, next);
  };

  return {
    idea,
    messages,
    extracted,
    isTyping,
    waiting,
    errorKey,
    send,
    retry: () => void ask(idea, messages),
    dismissError: () => setErrorKey(null),
    updateExtracted: setExtracted,
    reset: () => {
      controller.current?.abort();
      setIdea('');
      setMessages([]);
      setExtracted(null);
      setPendingJobId(null);
      setErrorKey(null);
    },
  };
}
