import type { ToolHandler } from "./toolTypes";
import type { ScriptDoctorToolName } from "../ai/server/toolSchemas";
import { fetchProjectState, syncMetadata, updateStageInsight, runProjectDiagnostics } from "./projectTools";
import { getStageStructure, researchContext, restructureStage } from "./structureTools";
import { fetchCharacterDetails, searchProjectContent } from "./contentTools";
import { updatePrimitives, executeMultiStageFix, addPrimitives, deletePrimitives } from "./primitiveTools";
import { updateAgentStatus, setSuggestedActions, askQuestions } from "./uiTools";
import { triggerStageGenerationHandler, approveStage } from "./workflowTools";
import { navigateToStage } from "./navigationTools";
import { undoLastAction } from "./safetyTools";
import { exportProjectDocument } from "./platformTools";

/** One handler per tool declared in services/ai/server/toolSchemas.ts (same names). */
export const scriptDoctorToolHandlers: Record<ScriptDoctorToolName, ToolHandler> = {
  // ── Perception ────────────────────────────────────────────────────────────
  fetch_project_state: fetchProjectState,
  get_stage_structure: getStageStructure,
  research_context: researchContext,
  fetch_character_details: fetchCharacterDetails,
  search_project_content: searchProjectContent,
  run_project_diagnostics: runProjectDiagnostics,

  // ── Mutation (CRUD) ───────────────────────────────────────────────────────
  sync_metadata: syncMetadata,
  update_primitives: updatePrimitives,
  execute_multi_stage_fix: executeMultiStageFix,
  add_primitives: addPrimitives,
  delete_primitives: deletePrimitives,
  restructure_stage: restructureStage,

  // ── Analysis & State ──────────────────────────────────────────────────────
  update_stage_insight: updateStageInsight,

  // ── UI Feedback ───────────────────────────────────────────────────────────
  update_agent_status: updateAgentStatus,
  set_suggested_actions: setSuggestedActions,
  ask_questions: askQuestions,

  // ── Workflow / Orchestration ──────────────────────────────────────────────
  trigger_stage_generation: triggerStageGenerationHandler,
  approve_stage: approveStage,

  // ── UI Navigation ─────────────────────────────────────────────────────────
  navigate_to_stage: navigateToStage,

  // ── Safety / Versioning ───────────────────────────────────────────────────
  undo_last_action: undoLastAction,

  // ── Platform ─────────────────────────────────────────────────────────────
  export_project_document: exportProjectDocument,
};

export * from "./toolTypes";


