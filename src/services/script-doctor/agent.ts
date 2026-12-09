import type { ChatMessage, ChatPart, Complexity, FlowOutput, InvalidToolRequest } from "../ai/server/contracts";
import type { ToolCall } from "../../types/scriptDoctor";
import type { WorkflowStage } from "../../types";
import { toolCallsOf, textOf, toolResponsePart } from "../../utils/scriptDoctorUtils";

/**
 * SCRIPT DOCTOR LOOP (client side; tools write to Firestore with the user's credentials).
 *
 * Each iteration sends the history to the `scriptDoctor` flow, runs the tools
 * the model asked for and sends their results back, until the model answers
 * with text, a sensitive tool needs approval, or MAX_ITERATIONS is reached.
 * Every tool request is always answered (result, validation error, loop guard
 * or, after a pause, approval/cancellation), so the history stays valid.
 */

export const MAX_ITERATIONS = 4;

const MUTATION_TOOLS = new Set(["add_primitives", "update_primitives", "delete_primitives", "execute_multi_stage_fix", "restructure_stage"]);

export type DoctorLoopResult =
  /** The model answered with text. `turns` are the model/tool turns produced by this run. */
  | { status: "done"; text: string; turns: ChatMessage[] }
  /**
   * A sensitive tool needs approval. The last turn is the model turn with the
   * requests; `completed` holds the responses of the tools already run in that
   * turn; `pending` must each be approved or cancelled before resuming.
   */
  | { status: "paused"; turns: ChatMessage[]; completed: ChatPart[]; pending: ToolCall[] }
  | { status: "max_iterations"; text: string; turns: ChatMessage[] };

export interface DoctorLoopDeps {
  history: ChatMessage[];
  context: string;
  activeStage: WorkflowStage;
  complexity: Complexity;
  callModel: (input: {
    messages: ChatMessage[];
    context: string;
    activeStage: WorkflowStage;
    complexity: Complexity;
  }) => Promise<FlowOutput<"scriptDoctor">>;
  isSensitive: (name: string) => boolean;
  executeTool: (call: ToolCall) => Promise<unknown>;
  onThought?: (thought: string) => void;
  /** Called after each completed model + tool exchange. */
  onTurns?: (turns: ChatMessage[]) => void;
}

function invalidResponse(call: ToolCall, invalid: InvalidToolRequest): ChatPart {
  return toolResponsePart(call, { success: false, error: `Arguments invalides : ${invalid.error}` });
}

export async function runDoctorLoop(deps: DoctorLoopDeps): Promise<DoctorLoopResult> {
  const produced: ChatMessage[] = [];
  const executedMutations = new Set<string>();

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    const { message, invalidToolRequests } = await deps.callModel({
      messages: [...deps.history, ...produced],
      context: deps.context,
      activeStage: deps.activeStage,
      complexity: deps.complexity,
    });
    produced.push(message);

    const thought = message.content.map((p) => p.reasoning ?? "").join("\n").trim();
    if (thought) deps.onThought?.(thought);

    const calls = toolCallsOf(message);
    if (calls.length === 0) return { status: "done", text: textOf(message), turns: produced };

    const responses: ChatPart[] = [];
    const pending: ToolCall[] = [];
    for (const call of calls) {
      const invalid = invalidToolRequests.find((r) => (r.ref ?? r.name) === (call.ref ?? call.name));
      if (invalid) {
        responses.push(invalidResponse(call, invalid));
      } else if (MUTATION_TOOLS.has(call.name) && executedMutations.has(call.name)) {
        responses.push(
          toolResponsePart(call, {
            success: false,
            error: "Boucle détectée : cet outil a déjà été appelé. N'appelle plus d'outil et donne ta réponse finale.",
          }),
        );
      } else if (deps.isSensitive(call.name)) {
        pending.push(call);
      } else {
        responses.push(toolResponsePart(call, withStopDirective(call, await deps.executeTool(call))));
        if (MUTATION_TOOLS.has(call.name)) executedMutations.add(call.name);
      }
    }

    if (pending.length > 0) return { status: "paused", turns: produced, completed: responses, pending };

    produced.push({ role: "tool", content: responses });
    deps.onTurns?.([message, { role: "tool", content: responses }]);
  }

  return {
    status: "max_iterations",
    text: "J'ai atteint la limite d'étapes pour cette demande. Dites-moi comment poursuivre.",
    turns: produced,
  };
}

/** Adds a stop directive to a successful mutation result so the model ends its turn. */
export function withStopDirective(call: ToolCall, result: unknown): unknown {
  if (!MUTATION_TOOLS.has(call.name)) return result;
  if ((result as { success?: unknown } | null)?.success === false) return result;
  return {
    ...(typeof result === "object" && result !== null ? result : { result }),
    _SYSTEM_DIRECTIVE_: "ACTION SUCCESSFUL. DO NOT CALL ANY MORE TOOLS. Provide your final markdown response to the user and stop.",
  };
}
