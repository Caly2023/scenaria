import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import type { RootState } from '@/store';
import { setSession, clearSession } from '@/store/discoverySlice';
import type { ExtractedData } from '@/types';
import { discoveryChat } from '@/services/ai/discovery';
import { aiErrorKey } from '@/services/ai/errors';
import { newMessage, startMessages, toDiscoveryTurns, type DiscoveryMessage } from './discoverySession';

/**
 * The discovery chat for one idea: the conversation, the synthesis once the
 * assistant has it, and the draft kept in the store so a reload resumes it.
 */
export function useDiscoverySession(idea: string) {
  const dispatch = useDispatch();
  const { i18n } = useTranslation();
  const persisted = useSelector((state: RootState) => state.discovery.sessions[idea.substring(0, 50)]);
  // Read once: the store follows this hook, never the other way round.
  const [initial] = useState(() => persisted);

  const [messages, setMessages] = useState<DiscoveryMessage[]>(() => initial?.messages ?? startMessages(idea));
  const [extracted, setExtracted] = useState<ExtractedData | null>(initial?.extractedData ?? null);
  const [isTyping, setIsTyping] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);

  const ask = async (conversation: DiscoveryMessage[]) => {
    controller.current?.abort();
    const current = new AbortController();
    controller.current = current;
    setIsTyping(true);
    setErrorKey(null);
    try {
      const language = i18n.resolvedLanguage?.startsWith('en') ? 'en' : 'fr';
      const reply = await discoveryChat({ idea, language, messages: toDiscoveryTurns(conversation) }, { signal: current.signal });
      if (current.signal.aborted) return;
      setMessages([...conversation, newMessage('model', reply.text, { questions: reply.questions })]);
      if (reply.extracted) setExtracted(reply.extracted);
    } catch (error) {
      if (current.signal.aborted) return;
      console.error('[Discovery] request failed:', error);
      setErrorKey(aiErrorKey(error));
    } finally {
      if (controller.current === current) {
        controller.current = null;
        setIsTyping(false);
      }
    }
  };

  // A new idea gets its first answer right away; a resumed one waits for the
  // user, unless the last word was theirs (the answer never came).
  const start = useEffectEvent(() => {
    const last = messages[messages.length - 1];
    if (!extracted && last?.role === 'user') void ask(messages);
  });
  useEffect(() => {
    const timer = setTimeout(start, 0);
    return () => {
      clearTimeout(timer);
      controller.current?.abort();
    };
  }, []);

  useEffect(() => {
    dispatch(setSession({ idea, messages, extractedData: extracted }));
  }, [dispatch, idea, messages, extracted]);

  /** Sends a user message; `kind: 'answers'` for the questionnaire's answers. */
  const send = (text: string, kind?: DiscoveryMessage['kind']) => {
    if (!text.trim() || isTyping) return;
    const next = [...messages, newMessage('user', text.trim(), { kind })];
    setMessages(next);
    void ask(next);
  };

  return {
    messages,
    extracted,
    isTyping,
    errorKey,
    send,
    retry: () => void ask(messages),
    dismissError: () => setErrorKey(null),
    updateExtracted: setExtracted,
    discard: () => {
      controller.current?.abort();
      dispatch(clearSession(idea));
    },
  };
}
