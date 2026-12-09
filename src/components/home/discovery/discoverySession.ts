import type { ExtractedData } from '@/types';
import type { DiscoveryTurn } from '@/services/ai/discovery';

export interface DiscoveryMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
}

/** The synthesis can be asked for once the assistant has had a real exchange. */
export const MIN_MESSAGES_FOR_SYNTHESIS = 3;

export const newMessage = (role: DiscoveryMessage['role'], content: string): DiscoveryMessage => ({
  id: crypto.randomUUID(),
  role,
  content,
});

/** The conversation as the discovery flow reads it: plain text turns, empty ones left out. */
export function toDiscoveryTurns(messages: DiscoveryMessage[]): DiscoveryTurn[] {
  return messages.filter((message) => message.content.trim() !== '').map(({ role, content }) => ({ role, text: content }));
}

/** A new conversation starts with the idea itself, as the user's first message. */
export function startMessages(idea: string): DiscoveryMessage[] {
  return [newMessage('user', idea)];
}

export const SYNTHESIS_FIELDS = ['format', 'genre', 'tone', 'logline', 'synopsis'] as const;
export type SynthesisField = (typeof SYNTHESIS_FIELDS)[number];

const isMetadataField = (field: SynthesisField): field is 'format' | 'genre' | 'tone' => field === 'format' || field === 'genre' || field === 'tone';

export function readSynthesisField(data: ExtractedData, field: SynthesisField): string {
  return String((isMetadataField(field) ? data.metadata?.[field] : data[field]) ?? '');
}

/** A copy of the synthesis with one field changed (format, genre and tone live in metadata). */
export function writeSynthesisField(data: ExtractedData, field: SynthesisField, value: string): ExtractedData {
  if (!isMetadataField(field)) return { ...data, [field]: value };
  const metadata = (data.metadata ?? {}) as NonNullable<ExtractedData['metadata']>;
  return { ...data, metadata: { ...metadata, [field]: value } };
}
