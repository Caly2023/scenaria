import type { ChatMessage, ChatPart, ToolCall } from './api';

/** Pure helpers over Genkit turns, shared by the Script Doctor of the web and mobile apps. */

/** A tool response part echoing the request's ref, as Genkit expects. */
export function toolResponsePart(call: ToolCall, output: unknown): ChatPart {
  return {
    toolResponse: {
      name: call.name,
      ...(call.ref ? { ref: call.ref } : {}),
      output: typeof output === 'object' && output !== null ? output : { result: output },
    },
  };
}

/** Tool requests of a model turn. */
export function toolCallsOf(message: ChatMessage): ToolCall[] {
  return message.content.flatMap((part) =>
    part.toolRequest
      ? [{
          name: part.toolRequest.name,
          args: (part.toolRequest.input as Record<string, unknown> | undefined) ?? {},
          ref: part.toolRequest.ref,
        }]
      : [],
  );
}

/** Visible text of a model turn. */
export function textOf(message: ChatMessage): string {
  return message.content.map((p) => p.text ?? '').join('').trim();
}

/**
 * Appends a tool turn answering every tool request of the last model turn
 * that has no response yet (cancelled), so the history is always valid.
 */
export function closePendingRequests(turns: ChatMessage[], reason = "Annulé par l'utilisateur."): ChatMessage[] {
  const lastModelIndex = turns.map((t) => t.role).lastIndexOf('model');
  if (lastModelIndex === -1) return turns;
  const answered = new Set(
    turns
      .slice(lastModelIndex + 1)
      .flatMap((t) => t.content)
      .map((p) => p.toolResponse?.ref ?? p.toolResponse?.name)
      .filter(Boolean),
  );
  const missing = toolCallsOf(turns[lastModelIndex]).filter((call) => !answered.has(call.ref ?? call.name));
  if (missing.length === 0) return turns;
  const responses = missing.map((call) => toolResponsePart(call, { success: false, cancelled: true, error: reason }));
  const after = turns.slice(lastModelIndex + 1);
  const lastTool = after.length > 0 && after[after.length - 1].role === 'tool' ? after[after.length - 1] : null;
  if (lastTool) {
    return [...turns.slice(0, -1), { role: 'tool', content: [...lastTool.content, ...responses] }];
  }
  return [...turns, { role: 'tool', content: responses }];
}
