import 'server-only';
import { z, type MessageData } from 'genkit';
import { ai, pick } from '@/lib/genkit';
import {
  DISCOVERY_QUESTION_LIMITS,
  DiscoveryQuestionSchema,
  FLOW_CONTRACTS,
  ProjectExtractionSchema,
  type DiscoveryQuestion,
  type ProjectExtraction,
} from '../server/contracts';
import {
  ASK_QUESTIONS_TOOL_NAME,
  DISCOVERY_EMPTY_TEXT,
  DISCOVERY_EXTRACTED_TEXT,
  DISCOVERY_QUESTIONS_TEXT,
  DISCOVERY_SYSTEM,
  EXTRACT_TOOL_NAME,
  discoveryIdeaMessage,
  discoveryQuestionsRecap,
} from '../prompts/discovery';

const extractTool = ai.dynamicTool({
  name: EXTRACT_TOOL_NAME,
  description:
    'À appeler seulement quand le concept est assez riche pour définir le projet (métadonnées, logline, synopsis, note d\'intention).',
  inputSchema: ProjectExtractionSchema,
  outputSchema: z.object({ success: z.boolean() }),
});

const askQuestionsTool = ai.dynamicTool({
  name: ASK_QUESTIONS_TOOL_NAME,
  description:
    "Pose tes questions à l'utilisateur sous forme de questionnaire : 1 à 5 questions, chacune avec 2 à 4 propositions de réponse courtes et concrètes.",
  inputSchema: z.object({
    questions: z.array(DiscoveryQuestionSchema).min(1).max(DISCOVERY_QUESTION_LIMITS.questions),
  }),
  outputSchema: z.object({ success: z.boolean() }),
});

/**
 * Keeps what can be shown from the model's questionnaire: trimmed, without
 * duplicate options, options cut at 4, questions with fewer than 2 options
 * dropped, at most 5 questions. Never throws: a bad questionnaire only means
 * the reply has no questions.
 */
export function normalizeQuestions(raw: unknown): DiscoveryQuestion[] {
  const list: unknown = (raw as { questions?: unknown } | null)?.questions;
  if (!Array.isArray(list)) return [];
  const questions: DiscoveryQuestion[] = [];
  for (const item of list as unknown[]) {
    const entry = (item ?? {}) as { question?: unknown; options?: unknown };
    const question = typeof entry.question === 'string' ? entry.question.trim() : '';
    const options: string[] = [];
    for (const option of Array.isArray(entry.options) ? (entry.options as unknown[]) : []) {
      const text = typeof option === 'string' ? option.trim() : '';
      if (text && !options.some((o) => o.toLowerCase() === text.toLowerCase())) options.push(text);
    }
    const parsed = DiscoveryQuestionSchema.safeParse({ question, options: options.slice(0, DISCOVERY_QUESTION_LIMITS.maxOptions) });
    if (parsed.success) questions.push(parsed.data);
    if (questions.length === DISCOVERY_QUESTION_LIMITS.questions) break;
  }
  return questions;
}

export const discoveryChat = ai.defineFlow(
  { name: 'discoveryChat', inputSchema: FLOW_CONTRACTS.discoveryChat.input, outputSchema: FLOW_CONTRACTS.discoveryChat.output },
  async ({ idea, messages }, { abortSignal }) => {
    const history: MessageData[] = messages.map((m) => ({
      role: m.role,
      content: [{ text: m.questions?.length ? `${m.text}\n\n${discoveryQuestionsRecap(m.questions)}` : m.text }],
    }));
    const response = await ai.generate({
      ...pick('agent', 'MEDIUM'),
      system: DISCOVERY_SYSTEM,
      messages: [{ role: 'user', content: [{ text: discoveryIdeaMessage(idea) }] }, ...history],
      tools: [extractTool, askQuestionsTool],
      returnToolRequests: true,
      abortSignal,
    });

    let extracted: ProjectExtraction | null = null;
    let questions: DiscoveryQuestion[] = [];
    for (const request of response.toolRequests) {
      const { name, input } = request.toolRequest;
      if (name === EXTRACT_TOOL_NAME) {
        const parsed = ProjectExtractionSchema.safeParse(input);
        if (parsed.success) extracted = parsed.data;
        else console.warn('[discoveryChat] extraction ignored: invalid tool input');
      } else if (name === ASK_QUESTIONS_TOOL_NAME) {
        questions = normalizeQuestions(input);
        if (questions.length === 0) console.warn('[discoveryChat] questionnaire ignored: invalid tool input');
      }
    }
    // Once the concept is extracted, the chat is over: no questionnaire.
    if (extracted) questions = [];
    const fallback = extracted ? DISCOVERY_EXTRACTED_TEXT : questions.length ? DISCOVERY_QUESTIONS_TEXT : DISCOVERY_EMPTY_TEXT;
    const text = response.text.trim() || fallback;
    return { text, extracted, questions };
  },
);
