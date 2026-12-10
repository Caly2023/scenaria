import type { Question, ExtractedData } from '@/types';
import { callFlow, type CallFlowOptions } from './client';

/** One visible turn of the discovery chat. */
export interface DiscoveryTurn {
  role: 'user' | 'model';
  text: string;
  /** The questionnaire of an assistant turn, sent back so the assistant remembers what it asked. */
  questions?: Question[];
}

export interface DiscoveryReply {
  /** The assistant's reply, in French. Never empty. */
  text: string;
  /** Set once the assistant judges the concept ready (the "Créer le projet" card). */
  extracted: ExtractedData | null;
  /** Questions to answer in the questionnaire sheet (empty when none). */
  questions: Question[];
}

/**
 * Sends the conversation to the `discoveryChat` flow. The server builds the
 * context from `idea`; `messages` are the visible turns only.
 * Throws `AiError` (see ./errors) on failure; never retries model errors.
 */
export async function discoveryChat(
  input: { idea: string; messages: DiscoveryTurn[]; language?: 'fr' | 'en' },
  options: CallFlowOptions = {},
): Promise<DiscoveryReply> {
  const reply = await callFlow('discoveryChat', { idea: input.idea, messages: input.messages, language: input.language }, options);
  // An older server (during a deploy) answers without questions.
  return { text: reply.text, extracted: reply.extracted, questions: reply.questions ?? [] };
}
