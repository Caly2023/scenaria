import type { ChatMessage, ScriptDoctorMessage } from "../types/scriptDoctor";
import { mapPrimitiveToDb, stripUndefined } from "./primitiveUtils";
import { closePendingRequests } from "../shared/doctorTurns";

export { closePendingRequests, textOf, toolCallsOf, toolResponsePart } from "../shared/doctorTurns";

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
