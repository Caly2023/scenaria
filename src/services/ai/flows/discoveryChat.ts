import 'server-only';
import { z, type MessageData } from 'genkit';
import { ai, pick } from '@/lib/genkit';
import { FLOW_CONTRACTS, ProjectExtractionSchema, type ProjectExtraction } from '../server/contracts';
import {
  DISCOVERY_EMPTY_TEXT,
  DISCOVERY_EXTRACTED_TEXT,
  DISCOVERY_SYSTEM,
  EXTRACT_TOOL_NAME,
  discoveryIdeaMessage,
} from '../prompts/discovery';

const extractTool = ai.dynamicTool({
  name: EXTRACT_TOOL_NAME,
  description:
    'À appeler seulement quand le concept est assez riche pour définir le projet (métadonnées, logline, synopsis, note d\'intention).',
  inputSchema: ProjectExtractionSchema,
  outputSchema: z.object({ success: z.boolean() }),
});

export const discoveryChat = ai.defineFlow(
  { name: 'discoveryChat', inputSchema: FLOW_CONTRACTS.discoveryChat.input, outputSchema: FLOW_CONTRACTS.discoveryChat.output },
  async ({ idea, messages }, { abortSignal }) => {
    const history: MessageData[] = messages.map((m) => ({ role: m.role, content: [{ text: m.text }] }));
    const response = await ai.generate({
      ...pick('agent', 'MEDIUM'),
      system: DISCOVERY_SYSTEM,
      messages: [{ role: 'user', content: [{ text: discoveryIdeaMessage(idea) }] }, ...history],
      tools: [extractTool],
      returnToolRequests: true,
      abortSignal,
    });

    let extracted: ProjectExtraction | null = null;
    for (const request of response.toolRequests) {
      if (request.toolRequest.name !== EXTRACT_TOOL_NAME) continue;
      const parsed = ProjectExtractionSchema.safeParse(request.toolRequest.input);
      if (parsed.success) extracted = parsed.data;
      else console.warn('[discoveryChat] extraction ignored: invalid tool input');
    }
    const text = response.text.trim() || (extracted ? DISCOVERY_EXTRACTED_TEXT : DISCOVERY_EMPTY_TEXT);
    return { text, extracted };
  },
);
