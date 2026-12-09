import { ToolHandler } from "./toolTypes";
import { telemetryService } from "../telemetryService";
import { WorkflowStage } from "../../types";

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
  const { currentProject, addToast, triggerStageGeneration: triggerFn, handleStageChange } = context;
  const stage = (args.stage as string | undefined) as WorkflowStage ?? "";

  if (!stage) return { success: false, error: "stage argument is required" };

  telemetryService.setStatus("approve_stage", "✅", `Approving stage: ${stage}...`);

  const { store } = await import("../../store");
  const { firebaseService } = await import("../firebaseService");
  const { stageRegistry } = await import("../../config/stageRegistry");

  try {
    // 1. Update Stage State to 'good'
    await store.dispatch(
      firebaseService.endpoints.updateProjectField.initiate({
        id: currentProject.id,
        field: `stageStates.${stage}`,
        content: "good",
      })
    ).unwrap();

    // 2. Add to validatedStages (legacy support)
    const newValidatedStages = Array.from(
      new Set([...(currentProject.validatedStages || []), stage])
    );
    await store.dispatch(
      firebaseService.endpoints.updateProjectField.initiate({
        id: currentProject.id,
        field: "validatedStages",
        content: newValidatedStages,
      })
    ).unwrap();

    // 3. Advance to the next stage
    const allStageIds = stageRegistry.getAllIds();
    const currentIndex = allStageIds.indexOf(stage);
    
    if (currentIndex === -1) {
      return { success: false, error: `Invalid stage: ${stage}` };
    }

    const nextStage = allStageIds[currentIndex + 1] as WorkflowStage | undefined;

    if (nextStage) {
      await store.dispatch(
        firebaseService.endpoints.updateProjectField.initiate({
          id: currentProject.id,
          field: "activeStage",
          content: nextStage,
        })
      ).unwrap();
      if (handleStageChange) {
        handleStageChange(nextStage);
      }
      addToast(`✅ ${stage} approuvé. Passage à ${nextStage}.`, "success");
      if (triggerFn) {
        await triggerFn(nextStage);
      }
      telemetryService.setStatus("approve_stage", "✅", `${stage} → ${nextStage}`);
      return { success: true, approved_stage: stage, next_stage: nextStage };
    }

    addToast(`✅ ${stage} approuvé. Projet finalisé !`, "success");
    telemetryService.setStatus("approve_stage", "✅", `${stage} is the final stage.`);
    return { success: true, approved_stage: stage, next_stage: null };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
};
