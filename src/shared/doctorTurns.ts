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
 * Tool requests of the last model turn that have no response yet, in order.
 * Gemini does not always give a `ref`: two calls to the same tool are then told
 * apart by counting, one response answering one request.
 */
export function unansweredRequests(turns: ChatMessage[]): ToolCall[] {
  const lastModelIndex = turns.map((t) => t.role).lastIndexOf('model');
  if (lastModelIndex === -1) return [];
  const answered = turns
    .slice(lastModelIndex + 1)
    .flatMap((t) => t.content)
    .flatMap((p) => (p.toolResponse ? [p.toolResponse.ref ?? p.toolResponse.name] : []));
  return toolCallsOf(turns[lastModelIndex]).filter((call) => {
    const index = answered.indexOf(call.ref ?? call.name);
    if (index === -1) return true;
    answered.splice(index, 1);
    return false;
  });
}

/**
 * Appends a tool turn answering every tool request of the last model turn
 * that has no response yet (cancelled), so the history is always valid.
 */
export function closePendingRequests(turns: ChatMessage[], reason = "Annulé par l'utilisateur."): ChatMessage[] {
  const missing = unansweredRequests(turns);
  if (missing.length === 0) return turns;
  const responses = missing.map((call) => toolResponsePart(call, { success: false, cancelled: true, error: reason }));
  const last = turns[turns.length - 1];
  if (last.role === 'tool') return [...turns.slice(0, -1), { role: 'tool', content: [...last.content, ...responses] }];
  return [...turns, { role: 'tool', content: responses }];
}
