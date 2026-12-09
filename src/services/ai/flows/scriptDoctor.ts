import 'server-only';
import { z, type MessageData, type Part } from 'genkit';
import { ai, pick } from '@/lib/genkit';
import { FLOW_CONTRACTS, type ChatMessage, type ChatPart, type InvalidToolRequest } from '../server/contracts';
import { SCRIPT_DOCTOR_SYSTEM, scriptDoctorContextMessage } from '../prompts/scriptDoctor';
import { SCRIPT_DOCTOR_TOOLS, validateToolInput } from '../server/toolSchemas';

/** Declared once. With returnToolRequests the tools are never run on the server. */
const doctorTools = SCRIPT_DOCTOR_TOOLS.map((tool) =>
  ai.dynamicTool({ name: tool.name, description: tool.description, inputSchema: tool.input, outputSchema: z.unknown() }),
);

const LEVEL = { simple: 'LOW', moderate: 'MEDIUM', complex: 'HIGH' } as const;
const FALLBACK_TEXT = "Je n'ai pas de réponse à proposer. Pouvez-vous préciser votre demande ?";

/** Keeps only the part fields the client stores and sends back (drops `custom`). */
export function toChatPart(part: Part): ChatPart | null {
  const out: ChatPart = {};
  if (part.text !== undefined) out.text = part.text;
  if (part.reasoning !== undefined) out.reasoning = part.reasoning;
  if (part.toolRequest) {
    out.toolRequest = { name: part.toolRequest.name, ref: part.toolRequest.ref, input: part.toolRequest.input };
  }
  if (part.toolResponse) {
    out.toolResponse = { name: part.toolResponse.name, ref: part.toolResponse.ref, output: part.toolResponse.output };
  }
  if (Object.keys(out).length === 0) return null;
  if (part.metadata) out.metadata = part.metadata;
  return out;
}

export const scriptDoctor = ai.defineFlow(
  { name: 'scriptDoctor', inputSchema: FLOW_CONTRACTS.scriptDoctor.input, outputSchema: FLOW_CONTRACTS.scriptDoctor.output },
  async ({ messages, context, activeStage, complexity }, { abortSignal }) => {
    const response = await ai.generate({
      ...pick('agent', LEVEL[complexity ?? 'moderate'], { includeThoughts: true }),
      system: SCRIPT_DOCTOR_SYSTEM,
      messages: [
        { role: 'user', content: [{ text: scriptDoctorContextMessage(context, activeStage) }] },
        ...(messages as MessageData[]),
      ],
      tools: doctorTools,
      returnToolRequests: true,
      abortSignal,
    });

    const content = (response.message?.content ?? []).map(toChatPart).filter((p): p is ChatPart => p !== null);
    if (!content.some((p) => p.text?.trim() || p.toolRequest)) content.push({ text: FALLBACK_TEXT });
    const message: ChatMessage = { role: 'model', content };

    const invalidToolRequests: InvalidToolRequest[] = [];
    for (const part of content) {
      if (!part.toolRequest) continue;
      const error = validateToolInput(part.toolRequest.name, part.toolRequest.input);
      if (error) invalidToolRequests.push({ name: part.toolRequest.name, ref: part.toolRequest.ref, error });
    }
    return { message, invalidToolRequests };
  },
);
