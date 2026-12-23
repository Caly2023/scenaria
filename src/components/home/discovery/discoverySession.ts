import { createMessage, startMessages as startShared, type DiscoveryMessage } from '@/shared/discovery';

/** The discovery conversation helpers live in src/shared/discovery.ts (shared with the mobile app). */
export {
  MIN_MESSAGES_FOR_SYNTHESIS,
  SYNTHESIS_FIELDS,
  openQuestionnaire,
  readSynthesisField,
  toDiscoveryTurns,
  writeSynthesisField,
  type DiscoveryMessage,
  type SynthesisField,
} from '@/shared/discovery';

export const newMessage = (role: DiscoveryMessage['role'], content: string, extra: Pick<DiscoveryMessage, 'questions' | 'kind'> = {}) =>
  createMessage(crypto.randomUUID(), role, content, extra);

/** A new conversation starts with the idea itself, as the user's first message. */
export const startMessages = (idea: string): DiscoveryMessage[] => startShared(crypto.randomUUID(), idea);
