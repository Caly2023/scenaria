import type { ExtractedData } from '@/types';
import { callFlow } from './client';

/** One visible turn of the discovery chat (plain text only). */
export interface DiscoveryTurn {
  role: 'user' | 'model';
  text: string;
}

export interface DiscoveryReply {
  /** The assistant's reply, in French. Never empty. */
  text: string;
  /** Set once the assistant judges the concept ready (the "Créer le projet" card). */
  extracted: ExtractedData | null;
}

/**
 * Sends the conversation to the `discoveryChat` flow. The server builds the
 * context from `idea`; `messages` are the visible turns only.
 * Throws `AiError` (see ./errors) on failure; never retries model errors.
 */
export async function discoveryChat(
  input: { idea: string; messages: DiscoveryTurn[] },
  options: { signal?: AbortSignal } = {},
): Promise<DiscoveryReply> {
  const reply = await callFlow('discoveryChat', { idea: input.idea, messages: input.messages }, options);
  return { text: reply.text, extracted: reply.extracted };
}
