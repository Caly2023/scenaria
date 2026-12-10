import { type ToolHandler } from "./toolTypes";
import { telemetryService } from "../telemetryService";
import { type WorkflowStage } from "../../types";

/**
 * trigger_stage_generation
 * Déclenche la génération IA d'une étape complète via le pipeline Genkit/agent existant.
 * L'agent peut ainsi initier la création de contenu pour n'importe quelle étape
 * sans intervention manuelle de l'utilisateur.
 */
export const triggerStageGenerationHandler: ToolHandler = async (args, context) => {
  const { currentProject, stageContents } = context;
  const stage = args.stage as WorkflowStage;
  const force = (args.force as boolean | undefined) ?? false;

  const hasContent = (stageContents[stage] || []).length > 0
    || (currentProject.stageStates?.[stage] ?? "empty") !== "empty";
  if (hasContent && !force) {
    return { success: false, error: `L'étape « ${stage} » a déjà du contenu. Utilisez force=true pour la régénérer.` };
  }

  telemetryService.setStatus("trigger_stage_generation", "🚀", `Generating ${stage}...`);
  try {
    if (context.triggerStageGeneration) {
      await context.triggerStageGeneration(stage);
    } else {
      // Generate first, replace second: a failure leaves the stage untouched.
      const { buildProjectContext, generateStage } = await import("../orchestration");
      await generateStage({
        projectId: currentProject.id,
        stage,
        context: buildProjectContext(currentProject.id, currentProject.metadata, stageContents, currentProject.stageAnalyses || {}),
        replace: true,
      });
    }
    telemetryService.setStatus("trigger_stage_generation", "✅", `${stage} generated.`);
    return { success: true, stage };
  } catch (error: unknown) {
    const { getErrorMessage } = await import("../../lib/errorClassifier");
    const message = getErrorMessage(error);
    telemetryService.setStatus("trigger_stage_generation", "❌", `Generation failed for ${stage}: ${message}`);
    return { success: false, error: message };
  }
};

/**
 * approve_stage
 * Valide formellement une étape et déclenche l'activation de l'étape suivante.
 * Met à jour validatedStages + activeStage dans Firestore via le service RTK.
 */
export const approveStage: ToolHandler = async (args, context) => {
  const { currentProject, triggerStageGeneration: triggerFn, handleStageChange } = context;
  const stage = (args.stage as string | undefined) as WorkflowStage ?? "";

  if (!stage) return { success: false, error: "stage argument is required" };

  telemetryService.setStatus("approve_stage", "✅", `Approving stage: ${stage}...`);

  const { arrayUnion } = await import("firebase/firestore");
  const { firebaseRepo } = await import("../firebaseService");
  const { stageRegistry } = await import("../../config/stageRegistry");

  try {
    const allStageIds = stageRegistry.getAllIds();
    const currentIndex = allStageIds.indexOf(stage);
    if (currentIndex === -1) {
      return { success: false, error: `Invalid stage: ${stage}` };
    }
    const nextStage = allStageIds[currentIndex + 1] as WorkflowStage | undefined;

    // One atomic write: state, validated list (arrayUnion) and next stage.
    await firebaseRepo.updateProjectFields({
      id: currentProject.id,
      updates: {
        [`stageStates.${stage}`]: "good",
        validatedStages: arrayUnion(stage),
        ...(nextStage ? { activeStage: nextStage } : {}),
      },
    });

    if (nextStage) {
      handleStageChange?.(nextStage);
      // Never overwrite work already in the next stage.
      const nextState = currentProject.stageStates?.[nextStage];
      if (triggerFn && (!nextState || nextState === "empty")) {
        await triggerFn(nextStage);
      }
      telemetryService.setStatus("approve_stage", "✅", `${stage} → ${nextStage}`);
      return { success: true, approved_stage: stage, next_stage: nextStage };
    }

    telemetryService.setStatus("approve_stage", "✅", `${stage} is the final stage.`);
    return { success: true, approved_stage: stage, next_stage: null };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
};
