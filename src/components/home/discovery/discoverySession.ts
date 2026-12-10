import type { DiscoveryQuestion, ExtractedData } from '@/types';
import type { DiscoveryTurn } from '@/services/ai/discovery';

export interface DiscoveryMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  /** Assistant turn: the questions of its questionnaire (absent in older sessions). */
  questions?: DiscoveryQuestion[];
  /** User turn sent from the questionnaire: Markdown, shown as such. */
  kind?: 'answers';
}

/** The synthesis can be asked for once the assistant has had a real exchange. */
export const MIN_MESSAGES_FOR_SYNTHESIS = 3;

export const newMessage = (
  role: DiscoveryMessage['role'],
  content: string,
  extra: Pick<DiscoveryMessage, 'questions' | 'kind'> = {},
): DiscoveryMessage => ({
  id: crypto.randomUUID(),
  role,
  content,
  ...(extra.questions?.length ? { questions: extra.questions } : {}),
  ...(extra.kind ? { kind: extra.kind } : {}),
});

/** The conversation as the discovery flow reads it: plain text turns, empty ones left out. */
export function toDiscoveryTurns(messages: DiscoveryMessage[]): DiscoveryTurn[] {
  return messages
    .filter((message) => message.content.trim() !== '')
    .map(({ role, content, questions }) => (role === 'model' && questions?.length ? { role, text: content, questions } : { role, text: content }));
}

/**
 * The assistant message whose questionnaire is still open: the last message,
 * from the assistant, with questions. Answering (or writing anything) closes it.
 */
export function openQuestionnaire(messages: DiscoveryMessage[]): DiscoveryMessage | null {
  const last = messages[messages.length - 1];
  return last?.role === 'model' && last.questions?.length ? last : null;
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
  const metadata = data.metadata ?? {};
  return { ...data, metadata: { ...metadata, [field]: value } };
}
