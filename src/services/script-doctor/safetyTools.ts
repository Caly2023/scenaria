import { type ToolHandler } from "./toolTypes";
import { telemetryService } from "../telemetryService";

/**
 * undo_last_action
 * Annule la dernière mutation Firestore enregistrée par l'agent dans l'historique d'actions.
 * Utilise un stack en mémoire (actionHistory) pour retrouver la dernière action
 * et dispatche un revert via RTK Query.
 */

// In-process action history stack (keyed by project id)
const actionHistoryStack: Map<string, Array<{
  type: string;
  collectionName?: string;
  docId?: string;
  previousData?: Record<string, unknown>;
  projectId: string;
  timestamp: number;
}>> = new Map();

/**
 * registerAction — used internally by other tool handlers to log reversible actions.
 * Call this after each successful write to enable undo.
 */
export function registerUndoableAction(
  projectId: string,
  type: string,
  payload: {
    collectionName?: string;
    docId?: string;
    previousData?: Record<string, unknown>;
  }
) {
  if (!actionHistoryStack.has(projectId)) {
    actionHistoryStack.set(projectId, []);
  }
  const stack = actionHistoryStack.get(projectId)!;
  stack.push({ type, projectId, timestamp: Date.now(), ...payload });

  // Keep stack bounded (last 20 actions)
  if (stack.length > 20) stack.shift();
}

export const undoLastAction: ToolHandler = async (_args, context) => {
  const { currentProject, addToast, t } = context;

  telemetryService.setStatus("undo_last_action", "↩️", `Reverting last action...`);

  const stack = actionHistoryStack.get(currentProject.id);
  if (!stack || stack.length === 0) {
    return { success: false, error: "No reversible actions in history." };
  }

  const lastAction = stack.pop()!;

  const { store } = await import("../../store");
  const { firebaseService } = await import("../firebaseService");

  try {
    if (lastAction.type === "update" && lastAction.collectionName && lastAction.docId && lastAction.previousData) {
      await store.dispatch(
        firebaseService.endpoints.updateSubcollectionDoc.initiate({
          projectId: lastAction.projectId,
          collectionName: lastAction.collectionName,
          docId: lastAction.docId,
          data: lastAction.previousData,
        })
      ).unwrap();

    } else if (lastAction.type === "add" && lastAction.collectionName && lastAction.docId) {
      await store.dispatch(
        firebaseService.endpoints.deleteSubcollectionDoc.initiate({
          projectId: lastAction.projectId,
          collectionName: lastAction.collectionName,
          docId: lastAction.docId,
        })
      ).unwrap();

    } else if (lastAction.type === "delete" && lastAction.collectionName && lastAction.docId && lastAction.previousData) {
      await store.dispatch(
        firebaseService.endpoints.setSubcollectionDoc.initiate({
          projectId: lastAction.projectId,
          collectionName: lastAction.collectionName,
          docId: lastAction.docId,
          data: lastAction.previousData,
        })
      ).unwrap();
    } else {
      return { success: false, error: `Cannot revert action of type: ${lastAction.type}` };
    }

    addToast(`↩️ ${t("common.actionReverted")}`, "info");
    telemetryService.setStatus("undo_last_action", "✅", `Action reverted.`);
    return { success: true, reverted: lastAction.type, timestamp: lastAction.timestamp };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return { success: false, error: message };
  }
};
