import type { ContentPrimitive } from "./stageContract";
import type { Project, WorkflowStage } from "./index";
import type { ChatMessage, ChatPart } from "../services/ai/server/contracts";

export type { ChatMessage, ChatPart };

type ScriptDoctorRole = "user" | "assistant" | "tool" | "model";

export interface ScriptDoctorMessage {
  id: string;
  role: ScriptDoctorRole;
  content: string;
  status?: string;
  thinking?: string;
  reasoning?: string;
  suggested_actions?: string[];
  active_tool?: string;
  timestamp: number;
  /**
   * Model and tool turns produced while answering, exactly as Genkit returned
   * them (thought signatures included). Sent back unchanged with the history.
   */
  turns?: ChatMessage[];
}

export interface ToolCall {
  name: string;
  args?: Record<string, unknown>;
  ref?: string;
}

export interface ToolResult {
  success: boolean;
  data?: unknown;
  error?: string;
  error_code?: number;
  [key: string]: unknown;
}

export interface UseScriptDoctorProps {
  currentProject: Project | null;
  activeStage: WorkflowStage;
  stageContents: Record<string, ContentPrimitive[]>;
  addToast: (msg: string, type: "error" | "info" | "success") => void;
  setRefiningBlockId: (id: string | null) => void;
  setLastUpdatedPrimitiveId?: (id: string | null) => void;
  handleStageAnalyze: (stage: WorkflowStage) => Promise<void>;
  /** Optional: allows the agent to navigate the UI to a specific stage */
  handleStageChange?: (stage: WorkflowStage) => void;
  /** Optional: allows the agent to trigger AI generation for a stage */
  triggerStageGeneration?: (stage: WorkflowStage) => Promise<void>;
}
