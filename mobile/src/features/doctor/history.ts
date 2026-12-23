import type { ChatMessage, ChatPart, Complexity, Question } from '@shared/api';
import { closePendingRequests } from '@shared/doctorTurns';

/** The Script Doctor's conversation model and how it becomes Genkit history (pure, tested). */

export interface DoctorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** User: the answers of a questionnaire (Markdown). */
  kind?: 'answers';
  /** Assistant: its questionnaire and suggested follow-ups. */
  questions?: Question[];
  suggestedActions?: string[];
  /** Assistant: the model and tool turns, sent back unchanged with the history. */
  turns?: ChatMessage[];
  status: 'pending' | 'done' | 'error' | 'awaiting';
  errorKey?: string;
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
  return history;
}

export function appendResponses(turns: ChatMessage[], responses: ChatPart[]): ChatMessage[] {
  if (responses.length === 0) return turns;
  const last = turns[turns.length - 1];
  if (last?.role === 'tool') return [...turns.slice(0, -1), { role: 'tool', content: [...last.content, ...responses] }];
  return [...turns, { role: 'tool', content: responses }];
}

