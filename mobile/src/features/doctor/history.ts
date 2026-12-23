import type { aiErrorKey } from '@shared/aiErrors';
import type { ChatMessage, ChatPart, Complexity, Question, StageName, ToolCall } from '@shared/api';
import { closePendingRequests, unansweredRequests } from '@shared/doctorTurns';

/** The Script Doctor's conversation model and how it becomes Genkit history (pure, tested). */

export interface DoctorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** User: the answers of a questionnaire (Markdown). */
  kind?: 'answers';
  /** Assistant: its questionnaire, suggested follow-ups, and a stage worth opening. */
  questions?: Question[];
  suggestedActions?: string[];
  showStage?: StageName;
  /** Assistant: the model and tool turns, sent back unchanged with the history. */
  turns?: ChatMessage[];
  /**
   * Assistant: `pending` while the answer is written (even if the app is closed
   * meanwhile), `awaiting` while a change needs the user's approval.
   */
  status: 'pending' | 'done' | 'error' | 'awaiting';
  errorKey?: ReturnType<typeof aiErrorKey>;
  /** Assistant: what it was asked about, and the saved answer to look for after a restart. */
  stage?: StageName;
  complexity?: Complexity;
  jobId?: string;
}

/** Simple requests think less (faster, cheaper); changes think more. */
export function classifyComplexity(content: string): Complexity {
  const lower = content.toLowerCase();
  const words = content.split(/\s+/).filter(Boolean).length;
  const complex = ['réécri', 'corrige', 'restructure', 'crée', 'écri', 'développe', 'supprime', 'ajoute', 'modifie', 'rewrite', 'fix', 'create', 'write', 'delete', 'add', 'change', 'update'];
  if (complex.some((k) => lower.includes(k)) || words > 30) return 'complex';
  if (lower.includes('?') || words > 10) return 'moderate';
  return 'simple';
}

/** The conversation as Genkit messages: user text, then each answer's stored turns. */
export function buildHistory(messages: DoctorMessage[]): ChatMessage[] {
  const history: ChatMessage[] = [];
  for (const m of messages) {
    if (m.role === 'user') history.push({ role: 'user', content: [{ text: m.content }] });
    else if (m.turns?.length) history.push(...closePendingRequests(m.turns));
    else if (m.content && m.status === 'done') history.push({ role: 'model', content: [{ text: m.content }] });
  }
  while (history.length > 0 && history[0].role !== 'user') history.shift();
  return capHistory(history);
}

/**
 * The server takes at most 200 turns and 2 MB, and a run adds up to eight. The
 * oldest exchanges are left out, always whole; the last one always stays.
 */
export function capHistory(history: ChatMessage[], maxTurns = 160, maxChars = 900_000): ChatMessage[] {
  const sizes = history.map((turn) => JSON.stringify(turn).length);
  let chars = sizes.reduce((sum, size) => sum + size, 0);
  let start = 0;
  while (history.length - start > maxTurns || chars > maxChars) {
    const next = history.findIndex((turn, i) => i > start && turn.role === 'user');
    if (next === -1) break;
    for (let i = start; i < next; i++) chars -= sizes[i];
    start = next;
  }
  return history.slice(start);
}

export function appendResponses(turns: ChatMessage[], responses: ChatPart[]): ChatMessage[] {
  if (responses.length === 0) return turns;
  const last = turns[turns.length - 1];
  if (last?.role === 'tool') return [...turns.slice(0, -1), { role: 'tool', content: [...last.content, ...responses] }];
  return [...turns, { role: 'tool', content: responses }];
}

/** The change waiting for the user's approval, if any (several are asked one after the other). */
export function changeToApprove(message: DoctorMessage | undefined): ToolCall | null {
  if (message?.status !== 'awaiting') return null;
  return unansweredRequests(message.turns ?? [])[0] ?? null;
}

/**
 * A conversation read back from the device. Only its last answer can still be
 * open: an unanswered change is asked again, anything else picks up where it was.
 */
export function restoreMessages(saved: unknown): DoctorMessage[] {
  if (!Array.isArray(saved)) return [];
  const messages = saved.filter((m): m is DoctorMessage => typeof m?.id === 'string' && typeof m.content === 'string');
  return messages.map((m, i) => {
    if (m.role === 'user' || m.status === 'done') return m;
    if (i < messages.length - 1) return { ...m, status: 'done', errorKey: undefined, jobId: undefined };
    if (m.status === 'error') return m;
    return { ...m, status: unansweredRequests(m.turns ?? []).length > 0 ? 'awaiting' : 'pending' };
  });
}
