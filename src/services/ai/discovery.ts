import type { ExtractedData } from '@/types';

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
 * Sends the conversation to the `discoveryChat` flow.
 * Throws `AiError` (see ./errors) on failure; never retries model errors.
 *
 * CONTRACT (implemented by the AI layer): signature and return shape are frozen.
 */
export async function discoveryChat(
  input: { idea: string; messages: DiscoveryTurn[] },
  options: { signal?: AbortSignal } = {},
): Promise<DiscoveryReply> {
  void input;
  void options;
  throw new Error('discoveryChat: not implemented yet');
}
