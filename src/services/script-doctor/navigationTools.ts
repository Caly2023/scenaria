import { type ToolHandler } from "./toolTypes";
import { telemetryService } from "../telemetryService";
import { type WorkflowStage } from "../../types";

/**
 * navigate_to_stage
 * Pilote l'interface utilisateur pour naviguer vers une étape précise du workflow.
 * Permet à l'agent de "diriger l'écran" pendant qu'il explique son analyse dans le chat.
 */
export const navigateToStage: ToolHandler = async (args, context) => {
  const { handleStageChange, addToast } = context;
  const stage = (args.stage as string | undefined) as WorkflowStage ?? "";

  if (!stage) return { success: false, error: "stage argument is required" };

  telemetryService.setStatus("navigate_to_stage", "🧭", `Navigating to: ${stage}...`);

  if (!handleStageChange) {
    return {
      success: false,
      error: "Navigation handler not available in current context.",
    };
  }

  try {
    handleStageChange(stage);
    addToast(`🧭 Viewing: ${stage}`, "info");
    telemetryService.setStatus("navigate_to_stage", "✅", `UI navigated to ${stage}.`);
    return { success: true, navigated_to: stage };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
};

