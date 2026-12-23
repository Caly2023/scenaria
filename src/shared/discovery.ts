import type { DiscoveryTurn, Question } from './api';
import type { ExtractionDraft } from './newProject';

/** The discovery conversation (idea → questions → synthesis), shared by the web and mobile apps. */

export interface DiscoveryMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  /** Assistant turn: the questions of its questionnaire (absent in older sessions). */
  questions?: Question[];
  /** User turn sent from the questionnaire: Markdown, shown as such. */
  kind?: 'answers';
}

/** The synthesis can be asked for once the assistant has had a real exchange. */
export const MIN_MESSAGES_FOR_SYNTHESIS = 3;

export const createMessage = (
  id: string,
  role: DiscoveryMessage['role'],
  content: string,
  extra: Pick<DiscoveryMessage, 'questions' | 'kind'> = {},
): DiscoveryMessage => ({
  id,
  role,
  content,
  ...(extra.questions?.length ? { questions: extra.questions } : {}),
  ...(extra.kind ? { kind: extra.kind } : {}),
});

/** The most turns the server takes in one request (contracts.ts, `discoveryChat`). */
const MAX_TURNS = 100;

/**
 * The conversation as the discovery flow reads it: plain text turns, empty ones
 * left out. A very long one goes on without its oldest turns instead of being
 * refused: the idea is sent apart, so it is never lost.
 */
export function toDiscoveryTurns(messages: DiscoveryMessage[]): DiscoveryTurn[] {
  return messages
    .filter((message) => message.content.trim() !== '')
    .slice(-MAX_TURNS)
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
export function startMessages(id: string, idea: string): DiscoveryMessage[] {
  return [createMessage(id, 'user', idea)];
}

export const SYNTHESIS_FIELDS = ['format', 'genre', 'tone', 'logline', 'synopsis'] as const;
export type SynthesisField = (typeof SYNTHESIS_FIELDS)[number];

const isMetadataField = (field: SynthesisField): field is 'format' | 'genre' | 'tone' => field === 'format' || field === 'genre' || field === 'tone';

export function readSynthesisField(data: ExtractionDraft, field: SynthesisField): string {
  return String((isMetadataField(field) ? data.metadata?.[field] : data[field]) ?? '');
}

/** A copy of the synthesis with one field changed (format, genre and tone live in metadata). */
export function writeSynthesisField(data: ExtractionDraft, field: SynthesisField, value: string): ExtractionDraft {
  if (!isMetadataField(field)) return { ...data, [field]: value };
  const metadata = data.metadata ?? {};
  return { ...data, metadata: { ...metadata, [field]: value } };
}
