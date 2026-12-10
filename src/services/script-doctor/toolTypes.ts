import type { TFunction } from 'i18next';
import type React from "react";
import { type WorkflowStage } from "../../types";
import { type ScriptDoctorMessage, type ToolResult } from "../../types/scriptDoctor";
import { type ContentPrimitive } from "../../types/stageContract";
import { type Project } from "../../types";

interface ScriptDoctorToolContext {
  currentProject: Project;
  stageContents: Record<string, ContentPrimitive[]>;
  characters: ContentPrimitive[];
  locations: ContentPrimitive[];
  subcollectionMap: Record<string, string>;
  addToast: (msg: string, type: "error" | "info" | "success") => void;
  setRefiningBlockId: (id: string | null) => void;
  setLastUpdatedPrimitiveId?: (id: string | null) => void;
  handleStageAnalyze: (stage: WorkflowStage) => Promise<void>;
  setAiStatus: (status: string | null) => void;
  setDoctorMessages: React.Dispatch<React.SetStateAction<ScriptDoctorMessage[]>>;
  botMsgId?: string | null;
  t: TFunction;
  handleStageChange?: (stage: WorkflowStage) => void;
  triggerStageGeneration?: (stage: WorkflowStage) => Promise<void>;
}

/** All tool handlers receive strongly-typed args — no `any` allowed. */
export type ToolHandler = (
  args: Record<string, unknown>,
  context: ScriptDoctorToolContext
) => Promise<ToolResult>;
