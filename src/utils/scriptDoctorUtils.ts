import type { ChatMessage, ChatPart, ScriptDoctorMessage, ToolCall } from "../types/scriptDoctor";
import { mapPrimitiveToDb, stripUndefined } from "./primitiveUtils";

export function classifyComplexity(content: string): "simple" | "moderate" | "complex" {
  const lower = content.toLowerCase();
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  const complexKeywords = [
    "generate", "break down", "rewrite", "fix", "restructure", "create", "write", "develop",
    "analyze all", "full audit", "refaire", "modifier", "change", "delete", "remove", "add", "update",
    "génère", "réécri", "corrige", "restructure", "crée", "écri", "développe", "supprime", "ajoute",
  ];

  if (complexKeywords.some((kw) => lower.includes(kw)) || wordCount > 30) return "complex";
  if (lower.includes("?") || wordCount > 10) return "moderate";
  return "simple";
}

/** A tool response part echoing the request's ref, as Genkit expects. */
export function toolResponsePart(call: ToolCall, output: unknown): ChatPart {
  return {
    toolResponse: {
      name: call.name,
      ...(call.ref ? { ref: call.ref } : {}),
      output: typeof output === "object" && output !== null ? output : { result: output },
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
  return message.content.map((p) => p.text ?? "").join("").trim();
}

/**
 * Appends a tool turn answering every tool request of the last model turn
 * that has no response yet (cancelled), so the history is always valid.
 */
export function closePendingRequests(turns: ChatMessage[], reason = "Annulé par l'utilisateur."): ChatMessage[] {
  const lastModelIndex = turns.map((t) => t.role).lastIndexOf("model");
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
  const lastTool = after.length > 0 && after[after.length - 1].role === "tool" ? after[after.length - 1] : null;
  if (lastTool) {
    return [...turns.slice(0, -1), { role: "tool", content: [...lastTool.content, ...responses] }];
  }
  return [...turns, { role: "tool", content: responses }];
}

/**
 * The conversation as Genkit messages: user text, then the turns stored on
 * each answer, unchanged (no merging, so thought signatures stay in place).
 */
export function buildHistory(messages: ScriptDoctorMessage[]): ChatMessage[] {
  const history: ChatMessage[] = [];
  for (const msg of messages) {
    if (msg.role === "user") {
      history.push({ role: "user", content: [{ text: msg.content || "" }] });
    } else if (msg.turns?.length) {
      history.push(...closePendingRequests(msg.turns));
    } else if (msg.content && msg.content !== "..." && msg.status !== "❌ Error") {
      history.push({ role: "model", content: [{ text: msg.content }] });
    }
  }
  while (history.length > 0 && history[0].role !== "user") history.shift();
  return history;
}

/** `title`, `content`, `name` and `description` must be strings (Firestore rules): coerce anything else. */
export function asText(value: unknown): string {
  if (typeof value === "string") return value;
  return typeof value === "object" ? JSON.stringify(value) : String(value as string | number | boolean | bigint);
}

/**
 * The one way the Script Doctor turns primitive fields into a document: text
 * fields are strings, `id` and timestamps are dropped, and the shape goes
 * through `mapPrimitiveToDb` like every other writer.
 */
export function primitiveData(stage: string, fields: Record<string, unknown>): Record<string, unknown> {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = fields;
  for (const key of ["title", "content", "name", "description"] as const) {
    if (rest[key] !== undefined && rest[key] !== null) rest[key] = asText(rest[key]);
  }
  return stripUndefined(mapPrimitiveToDb(stage, rest));
}
