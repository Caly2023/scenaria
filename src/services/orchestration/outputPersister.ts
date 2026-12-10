import { firebaseRepo } from '../firebaseService';
import type { AgentOutput, ContentPrimitive, PersistResult } from '../../types/stageContract';
import { stageRegistry } from '../../config/stageRegistry';
import { telemetryService } from '../telemetryService';
import { stripUndefined, isTemporaryId, mapPrimitiveToDb } from '../../utils/primitiveUtils';

/** The rules accept only strings in `title` and `content`: never write an object there. */
function asText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value === undefined || value === null) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value as string | number | boolean | bigint);
}

function toDoc(projectId: string, stageName: string, prim: ContentPrimitive, index: number): Record<string, unknown> {
  return stripUndefined(mapPrimitiveToDb(stageName, {
    title: asText(prim.title),
    content: asText(prim.content),
    order: typeof prim.order === 'number' ? prim.order : index,
    primitiveType: prim.primitiveType,
    projectId,
    agentGenerated: prim.agentGenerated ?? true,
    agentVersion: prim.agentVersion ?? '3.0',
    visualPrompt: prim.visualPrompt,
    referencePrompts: prim.referencePrompts,
    // Extras are written at the root by mapPrimitiveToDb; core fields above always win.
    metadata: prim.metadata,
  }));
}

/**
 * Persists an AgentOutput in order: analysis, then content, then state.
 *
 * - `analysisOnly` writes the analysis and the state and never touches the
 *   primitives (an evaluation must not overwrite edits made meanwhile).
 * - `replaceAll` replaces the stage in one pass: the new documents are written
 *   first and the old ones deleted after, so a failure never empties the stage.
 *   With no new content nothing is replaced.
 * - Otherwise primitives with a real id are created or merged (upsert), the
 *   others are added.
 */
export async function persistAgentOutput(
  projectId: string,
  stageName: string,
  output: AgentOutput,
  options: { replaceAll?: boolean; analysisOnly?: boolean } = {}
): Promise<PersistResult> {
  const primitiveIds: string[] = [];

  try {
    telemetryService.setStatus('persist_analysis', '📊', `Writing analysis for ${stageName}...`);
    await firebaseRepo.updateProjectField({
      id: projectId,
      field: `stageAnalyses.${stageName}`,
      content: { ...output.analysis, updatedAt: output.analysis.updatedAt || Date.now() },
    });

    const stageDef = stageRegistry.has(stageName) ? stageRegistry.get(stageName) : undefined;
    if (stageDef && output.content.length > 0 && !options.analysisOnly) {
      telemetryService.setStatus('persist_content', '📡', `Writing content for ${stageName}...`);
      const { collectionName } = stageDef;
      const docs = output.content.map((prim, i) => toDoc(projectId, stageName, prim, i));

      if (options.replaceAll) {
        primitiveIds.push(...(await firebaseRepo.replaceSubcollection({ projectId, collectionName, docs })));
      } else {
        const ids = await Promise.all(
          output.content.map(async (prim, i) => {
            if (prim.id && !isTemporaryId(prim.id)) {
              await firebaseRepo.updateSubcollectionDoc({ projectId, collectionName, docId: prim.id, data: docs[i], upsert: true });
              return prim.id;
            }
            return firebaseRepo.addSubcollectionDoc({ projectId, collectionName, data: docs[i] });
          }),
        );
        primitiveIds.push(...ids);
      }
      telemetryService.invalidateStage(stageName);
    }

    telemetryService.setStatus('persist_state', '✅', `State: ${output.state} for ${stageName}`);
    await firebaseRepo.updateProjectField({ id: projectId, field: `stageStates.${stageName}`, content: output.state });

    return { success: true, primitiveIds };
  } catch (error: unknown) {
    const { classifyError } = await import('../../lib/errorClassifier');
    const classification = classifyError(error);
    telemetryService.setStatus('Error', '❌', `Persist failed for ${stageName}: ${classification.type}`);
    return { success: false, primitiveIds, error: classification.userMessage };
  }
}
