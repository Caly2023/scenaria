import type { ContentPrimitive } from "../types/stageContract";
import type React from "react";
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { stageRegistry } from "../config/stageRegistry";
import { contextAssembler } from "../services/context";
import {
  type Project,
  type WorkflowStage,
} from "../types";
import { type ScriptDoctorMessage, type ToolCall, type ToolResult } from "../types/scriptDoctor";

interface UseScriptDoctorToolsProps {
  currentProject: Project | null;
  stageContents: Record<string, ContentPrimitive[]>;
  addToast: (msg: string, type: "error" | "info" | "success") => void;
  setRefiningBlockId: (id: string | null) => void;
  setLastUpdatedPrimitiveId?: (id: string | null) => void;
  handleStageAnalyze: (stage: WorkflowStage) => Promise<void>;
  setActiveTool: (name: string | null) => void;
  setAiStatus: (status: string | null) => void;
  setDoctorMessages: React.Dispatch<React.SetStateAction<ScriptDoctorMessage[]>>;
  /** Optional: allows the agent to navigate the UI to a specific stage */
  handleStageChange?: (stage: WorkflowStage) => void;
  /** Optional: allows the agent to trigger AI generation for a stage */
  triggerStageGeneration?: (stage: WorkflowStage) => Promise<void>;
}

export function useScriptDoctorTools({
  currentProject,
  stageContents,
  addToast,
  setRefiningBlockId,
  setLastUpdatedPrimitiveId,
  handleStageAnalyze,
  setActiveTool,
  setAiStatus,
  setDoctorMessages,
  handleStageChange,
  triggerStageGeneration,
}: UseScriptDoctorToolsProps) {
  const { t } = useTranslation();
  // The stage registry is static, so the map is computed once.
  const subcollectionMap = useMemo(() => stageRegistry.getSubcollectionMap(), []);

  // Memoized so that executeToolCall keeps a stable identity between renders.
  const { characters, locations } = useMemo(() => {
    const storyBiblePrims = stageContents["Story Bible"] || [];
    return {
      characters: storyBiblePrims.filter(p => p.primitiveType === "character"),
      locations: storyBiblePrims.filter(p => p.primitiveType === "location"),
    };
  }, [stageContents]);

  const executeToolCall = useCallback(async (
    initialCall: ToolCall,
    initialRetryAttempt: number = 0,
    botMsgId?: string | null,
  ): Promise<ToolResult> => {
   const run = async (call: ToolCall, retryAttempt: number): Promise<ToolResult> => {
    const { name, args = {} } = call;
    setActiveTool(name);

    if (!currentProject) {
      return { success: false, error: "No active project", error_code: 0 };
    }

    try {
      const contextPayload = {
        currentProject,
        stageContents,
        characters,
        locations,
        subcollectionMap,
        addToast,
        setRefiningBlockId,
        setLastUpdatedPrimitiveId,
        handleStageAnalyze,
        setAiStatus,
        setDoctorMessages,
        botMsgId,
        t,
        handleStageChange,
        triggerStageGeneration,
      };

      const { scriptDoctorToolHandlers } = await import("../services/script-doctor");

      if (Object.prototype.hasOwnProperty.call(scriptDoctorToolHandlers, name)) {
        return await scriptDoctorToolHandlers[name as keyof typeof scriptDoctorToolHandlers](args, contextPayload);
      }
      
      return { success: false, error: `Unknown tool: ${name}` };
    } catch (error: unknown) {
      console.error(`[ScriptDoctor] Tool ${name} failed:`, error);
      const { classifyError } = await import("../lib/errorClassifier");
      const classification = classifyError(error);
      if (retryAttempt < 1 && classification.type === "NotFoundError") {
        await contextAssembler.hydrateFullIdMap(currentProject.id);
        return run(call, retryAttempt + 1);
      }
      return { success: false, error: classification.userMessage, error_code: 0 };
    }
   };
   return run(initialCall, initialRetryAttempt);
  }, [
    currentProject, stageContents, characters, locations, subcollectionMap,
    addToast, setRefiningBlockId, setLastUpdatedPrimitiveId, handleStageAnalyze,
    setActiveTool, setAiStatus, setDoctorMessages, t, handleStageChange, triggerStageGeneration
  ]);

  return { executeToolCall };
}

