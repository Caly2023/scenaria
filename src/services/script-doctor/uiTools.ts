import { type ToolHandler } from "./toolTypes";
import type { Question } from "../../types";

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

/** Shows the questionnaire under the answer; the answers come back as the next user message. */
export const askQuestions: ToolHandler = async (args, context) => {
  const { setDoctorMessages, botMsgId } = context;
  const questions = (args.questions as Question[] | undefined) ?? [];
  if (botMsgId && questions.length > 0) {
    setDoctorMessages((prev) => prev.map((m) => (m.id === botMsgId ? { ...m, questions } : m)));
  }
  return {
    success: true,
    shown: questions.length,
    note: "Questionnaire affiché. Termine par une courte introduction, sans répéter les questions, puis attends les réponses.",
  };
};
