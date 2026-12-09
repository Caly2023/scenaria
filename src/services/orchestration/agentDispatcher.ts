import type { AgentOutput, ContentPrimitive, OrchestratorAction, OrchestratorDecision, ProjectContext } from '../../types/stageContract';
import type { WorkflowStage } from '../../types';
import { agentRegistry } from '../../agents/agentRegistry';

/** An explicit agent action: the caller decides the action and the stage. */
export interface AgentAction {
  action: OrchestratorAction;
  stage: WorkflowStage;
  primitiveId?: string;
  instruction?: string;
}

/**
 * Runs one agent action. Throws when the agent fails (AiError from the flows).
 *
 * - `generate`: new content for the stage (the caller persists it).
 * - `update`: rewrites one primitive; a primitive id is required.
 * - `evaluate`: analysis only. The returned `content` is empty, so persisting
 *   the output never rewrites the stage's primitives (no lost concurrent edits).
 */
export async function runAgentAction(
  request: AgentAction,
  context: ProjectContext,
  currentContent: ContentPrimitive[],
): Promise<AgentOutput> {
  const agent = await agentRegistry.get(request.stage);
  if (!agent) throw new Error(`Aucun agent pour l'étape « ${request.stage} ».`);

  switch (request.action) {
    case 'generate':
      return agent.generate(context);
    case 'update':
      if (!request.primitiveId) {
        throw new Error("Choisissez le bloc à modifier, ou utilisez « Régénérer » pour toute l'étape.");
      }
      return agent.updatePrimitive(request.primitiveId, request.instruction ?? '', currentContent, context);
    case 'evaluate':
    default:
      return { ...(await agent.evaluate(currentContent, context)), content: [] };
  }
}

/** Compatibility wrapper: same as runAgentAction with the decision's action and stage. */
export function dispatchToAgent(
  decision: OrchestratorDecision,
  context: ProjectContext,
  currentContent: ContentPrimitive[],
): Promise<AgentOutput> {
  return runAgentAction(
    {
      action: decision.action,
      stage: decision.targetStage,
      primitiveId: decision.targetPrimitiveId,
      instruction: decision.instruction,
    },
    context,
    currentContent,
  );
}
