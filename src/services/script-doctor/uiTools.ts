import { type ToolHandler } from "./toolTypes";

export const updateAgentStatus: ToolHandler = async (args, context) => {
  const { setAiStatus, setDoctorMessages, botMsgId } = context;
  const status = (args.status as string | undefined) ?? "Thinking...";
  setAiStatus(status);
  if (botMsgId) {
    setDoctorMessages((prev) =>
      prev.map((m) => (m.id === botMsgId ? { ...m, status } : m))
    );
  }
  return { success: true };
};

export const setSuggestedActions: ToolHandler = async (args, context) => {
  const { setDoctorMessages, botMsgId } = context;
  const actions = ((args.actions as unknown[] | undefined) as string[]) ?? [];
  if (botMsgId) {
    setDoctorMessages((prev) =>
      prev.map((m) => (m.id === botMsgId ? { ...m, suggested_actions: actions } : m))
    );
  }
  return { success: true };
};
