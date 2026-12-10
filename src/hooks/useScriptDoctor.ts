import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import type { ChatMessage, ChatPart, ScriptDoctorMessage, ToolCall, UseScriptDoctorProps } from "../types/scriptDoctor";
import type { Complexity } from "../services/ai/server/contracts";
import type { FlowWaiting } from "../services/ai/client";
import {
  buildHistory,
  classifyComplexity,
  closePendingRequests,
  toolResponsePart,
} from "../utils/scriptDoctorUtils";
import { classifyError } from "../lib/errorClassifier";
import { useScriptDoctorTools } from "./useScriptDoctorTools";

/** Tools that require explicit user confirmation before execution. */
const SENSITIVE_TOOLS: ReadonlySet<string> = new Set([
  "update_primitives",
  "execute_multi_stage_fix",
  "add_primitives",
  "delete_primitives",
  "restructure_stage",
  "sync_metadata",
  "trigger_stage_generation",
  "approve_stage",
  "update_stage_insight",
  "undo_last_action",
]);

/** Approvals still to collect for a paused answer. */
interface PausedState {
  botMsgId: string;
  queue: ToolCall[];
}

/** Adds response parts to the trailing tool turn (or a new one). */
function appendResponses(turns: ChatMessage[], responses: ChatPart[]): ChatMessage[] {
  if (responses.length === 0) return turns;
  const last = turns[turns.length - 1];
  if (last?.role === "tool") return [...turns.slice(0, -1), { role: "tool", content: [...last.content, ...responses] }];
  return [...turns, { role: "tool", content: responses }];
}

export function useScriptDoctor({
  currentProject,
  activeStage,
  stageContents = {},
  addToast,
  setRefiningBlockId,
  setLastUpdatedPrimitiveId,
  handleStageAnalyze,
  handleStageChange,
  triggerStageGeneration,
}: UseScriptDoctorProps) {
  const [isDoctorOpen, setIsDoctorOpen] = useState(false);
  const [doctorMessages, setDoctorMessages] = useState<ScriptDoctorMessage[]>([]);
  const [isDoctorTyping, setIsDoctorTyping] = useState(false);
  const [isHeavyThinking, setIsHeavyThinking] = useState(false);
  const [activeTool, setActiveTool] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  /** Why the answer is late (offline, connection lost); the loop keeps going once the network is back. */
  const [networkWaiting, setNetworkWaiting] = useState<FlowWaiting | null>(null);
  const [pendingToolCall, setPendingToolCall] = useState<{ call: ToolCall; botMsgId: string } | null>(null);
  const messagesRef = useRef<ScriptDoctorMessage[]>([]);
  const pausedRef = useRef<PausedState | null>(null);
  const typingRef = useRef(false);

  useEffect(() => {
    messagesRef.current = doctorMessages;
  }, [doctorMessages]);

  /** Updates the messages and the ref together, so the next read is current. */
  const updateMessages = useCallback((fn: (prev: ScriptDoctorMessage[]) => ScriptDoctorMessage[]) => {
    messagesRef.current = fn(messagesRef.current);
    setDoctorMessages((prev) => fn(prev));
  }, []);

  const updateMessage = useCallback(
    (id: string, fn: (m: ScriptDoctorMessage) => ScriptDoctorMessage) =>
      updateMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m))),
    [updateMessages],
  );

  const { executeToolCall } = useScriptDoctorTools({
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
  });

  const finish = useCallback(() => {
    typingRef.current = false;
    setIsDoctorTyping(false);
    setIsHeavyThinking(false);
    setActiveTool(null);
    setAiStatus(null);
    setNetworkWaiting(null);
  }, []);

  const runLoop = useCallback(async (botMsgId: string, complexity: Complexity) => {
    if (!currentProject) return;
    try {
      const [{ runDoctorLoop }, { contextAssembler }, { geminiService }] = await Promise.all([
        import("../services/script-doctor/agent"),
        import("../services/context"),
        import("../services/geminiService"),
      ]);
      const payload = await contextAssembler.buildPromptPayload(currentProject.id, activeStage);
      const result = await runDoctorLoop({
        history: buildHistory(messagesRef.current),
        context: contextAssembler.formatPrompt(payload, ""),
        activeStage,
        complexity,
        callModel: ({ messages, context, activeStage: stage, complexity: level }) =>
          geminiService.scriptDoctorAgent(messages, context, stage, level, { onWaiting: setNetworkWaiting }),
        isSensitive: (name) => SENSITIVE_TOOLS.has(name),
        executeTool: (call) => executeToolCall(call, 0, botMsgId),
        onThought: (thought) =>
          updateMessage(botMsgId, (m) => ({ ...m, reasoning: (m.reasoning ? m.reasoning + "\n" : "") + thought })),
      });

      if (result.status === "paused") {
        const [first, ...rest] = result.pending;
        pausedRef.current = { botMsgId, queue: rest };
        updateMessage(botMsgId, (m) => ({
          ...m,
          status: "⏳ Awaiting Approval...",
          turns: appendResponses([...(m.turns ?? []), ...result.turns], result.completed),
        }));
        setPendingToolCall({ call: first, botMsgId });
        setAiStatus(`Waiting for approval: ${first.name}`);
        setActiveTool(null);
        return;
      }

      updateMessage(botMsgId, (m) => ({
        ...m,
        content: result.text,
        status: result.status === "max_iterations" ? "⚠️ Max Iterations" : "✅ Done",
        turns: [...(m.turns ?? []), ...result.turns],
      }));
      finish();
    } catch (error: unknown) {
      console.error("[ScriptDoctor] Agent failed:", error);
      updateMessage(botMsgId, (m) => ({
        ...m,
        content: `Error: ${classifyError(error).userMessage}`,
        status: "❌ Error",
        suggested_actions: ["Retry"],
      }));
      finish();
    }
  }, [currentProject, activeStage, executeToolCall, updateMessage, finish]);

  /** Answers every pending request as cancelled, so the history stays valid. */
  const cancelPending = useCallback(() => {
    const paused = pausedRef.current;
    if (!paused) return;
    pausedRef.current = null;
    setPendingToolCall(null);
    updateMessage(paused.botMsgId, (m) => ({
      ...m,
      status: "🚫 Cancelled",
      content: "Opération annulée.",
      turns: m.turns ? closePendingRequests(m.turns) : m.turns,
    }));
    finish();
  }, [updateMessage, finish]);

  const handleDoctorMessage = useCallback(async (content: string, kind?: ScriptDoctorMessage["kind"]) => {
    if (!currentProject) return;
    if (pausedRef.current) cancelPending();
    else if (typingRef.current) return;

    let resolvedContent = content;
    try {
      if (content.startsWith("{")) {
        const parsed = JSON.parse(content) as { type?: string; msgId?: string; action?: string } | null;
        if (parsed?.type === "apply_suggestion") {
          const referencedMsg = messagesRef.current.find((m) => m.id === parsed.msgId);
          const extra = referencedMsg ? `\nContext: ${referencedMsg.content}` : "";
          resolvedContent = `Apply suggestion: ${parsed.action}${extra}. Use tools directly.`;
        }
      }
    } catch {
      /* plain text */
    }

    const complexity = classifyComplexity(resolvedContent);
    typingRef.current = true;
    setIsHeavyThinking(complexity === "complex");
    setIsDoctorTyping(true);

    const botMsgId = crypto.randomUUID();
    updateMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", content: resolvedContent, timestamp: Date.now(), ...(kind ? { kind } : {}) },
      {
        id: botMsgId,
        role: "assistant",
        content: "...",
        status: complexity === "complex" ? "🧠 Initializing Deep Analysis..." : "📡 Connecting...",
        timestamp: Date.now(),
      },
    ]);
    await runLoop(botMsgId, complexity);
  }, [currentProject, cancelPending, updateMessages, runLoop]);

  const handleConfirmTool = useCallback(async () => {
    const paused = pausedRef.current;
    if (!pendingToolCall || !paused || !currentProject) return;
    const { call, botMsgId } = pendingToolCall;
    setPendingToolCall(null);
    setAiStatus(`Executing: ${call.name}...`);

    const { withStopDirective } = await import("../services/script-doctor/agent");
    const result = await executeToolCall(call, 0, botMsgId);
    updateMessage(botMsgId, (m) => ({
      ...m,
      turns: appendResponses(m.turns ?? [], [toolResponsePart(call, withStopDirective(call, result))]),
    }));

    const [next, ...rest] = paused.queue;
    if (next) {
      pausedRef.current = { botMsgId, queue: rest };
      setPendingToolCall({ call: next, botMsgId });
      setAiStatus(`Waiting for approval: ${next.name}`);
      return;
    }
    pausedRef.current = null;
    updateMessage(botMsgId, (m) => ({ ...m, status: "⚙️ Resuming..." }));
    await runLoop(botMsgId, "moderate");
  }, [pendingToolCall, currentProject, executeToolCall, updateMessage, runLoop]);

  const handleCancelTool = useCallback(() => {
    if (pendingToolCall) cancelPending();
  }, [pendingToolCall, cancelPending]);

  return useMemo(() => ({
    isDoctorOpen,
    setIsDoctorOpen,
    doctorMessages,
    setDoctorMessages,
    isDoctorTyping,
    isHeavyThinking,
    activeTool,
    aiStatus,
    networkWaiting,
    handleDoctorMessage,
    pendingToolCall,
    handleConfirmTool,
    handleCancelTool,
  }), [
    isDoctorOpen,
    doctorMessages,
    isDoctorTyping,
    isHeavyThinking,
    activeTool,
    aiStatus,
    networkWaiting,
    pendingToolCall,
    handleDoctorMessage,
    handleConfirmTool,
    handleCancelTool,
  ]);
}
