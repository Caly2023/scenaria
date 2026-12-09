import type { WorkflowStage } from '../../types';
import type { PersistResult, ProjectContext } from '../../types/stageContract';
import { runAgentAction } from './agentDispatcher';
import { persistAgentOutput } from './outputPersister';

/**
 * ONE way to generate a stage, shared by "Valider et continuer",
 * "Régénérer", auto-hydration and the Script Doctor's trigger_stage_generation.
 *
 * - Generates first and replaces second: a failed generation never deletes the
 *   existing content (persistAgentOutput clears only when there is new content).
 * - One generation per `projectId:stage` at a time: a second caller gets the
 *   promise of the run already in flight (no duplicate content, no double cost).
 * - Throws on failure, including when the agent produced no content.
 */

const inFlight = new Map<string, Promise<PersistResult>>();

const keyOf = (projectId: string, stage: WorkflowStage) => `${projectId}:${stage}`;

export function isStageGenerating(projectId: string, stage: WorkflowStage): boolean {
  return inFlight.has(keyOf(projectId, stage));
}

export function generateStage(args: {
  projectId: string;
  stage: WorkflowStage;
  context: ProjectContext;
  /** Replace the stage's current primitives (Regenerate). Default: append. */
  replace?: boolean;
}): Promise<PersistResult> {
  const key = keyOf(args.projectId, args.stage);
  const running = inFlight.get(key);
  if (running) return running;

  const run = (async () => {
    const output = await runAgentAction({ action: 'generate', stage: args.stage }, args.context, []);
    if (output.content.length === 0) {
      throw new Error(`L'IA n'a produit aucun contenu pour « ${args.stage} ». Réessayez.`);
    }
    const result = await persistAgentOutput(args.projectId, args.stage, output, { replaceAll: args.replace ?? false });
    if (!result.success) throw new Error(result.error || `Enregistrement impossible pour « ${args.stage} ».`);
    return result;
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, run);
  return run;
}
