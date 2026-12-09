import { useEffect, useRef, useCallback, useState } from 'react';
import { WorkflowStage, Project, HydrationState } from '../types';
import { buildProjectContext, generateStage } from '../services/orchestration';
import { stageRegistry } from '../config/stageRegistry';
import { getErrorMessage } from '../lib/errorClassifier';

interface UseAutoHydrationProps {
  activeStage: WorkflowStage;
  currentProject: Project | null;
  stageContents: Record<string, import('../types/stageContract').ContentPrimitive[]>;
  addToast: (message: string, type: 'success' | 'error' | 'info') => void;
  isStageLoading: boolean;
  /** Unused (kept so ProjectContext compiles until it stops passing it). */
  onStageAnalyze?: (stage: WorkflowStage) => Promise<void>;
}

// Stages already handled this browser session (filled, generated, or failed:
// a failure is shown once and the user can use « Régénérer »).
function sessionKey(projectId: string) {
  return `scenaria_hydration_${projectId}`;
}

function getChecked(projectId: string): Set<string> {
  try {
    const raw = sessionStorage.getItem(sessionKey(projectId));
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function markChecked(projectId: string, key: string, checked: boolean) {
  try {
    const set = getChecked(projectId);
    if (checked) set.add(key);
    else set.delete(key);
    sessionStorage.setItem(sessionKey(projectId), JSON.stringify([...set]));
  } catch {
    // storage unavailable or full: worst case the stage is checked again
  }
}

/**
 * Generates the active stage when it is empty and its prerequisites have
 * content. Shares in-flight runs with « Valider » and « Régénérer »
 * (generateStage), shows real errors, and never toasts success.
 */
export function useAutoHydration({
  activeStage,
  currentProject,
  stageContents,
  addToast,
  isStageLoading,
}: UseAutoHydrationProps): HydrationState {
  const [hydrationState, setHydrationState] = useState<HydrationState>({
    isHydrating: false,
    hydratingStage: null,
    hydratingLabel: null,
  });
  const latest = useRef({ currentProject, stageContents });
  useEffect(() => {
    latest.current = { currentProject, stageContents };
  }, [currentProject, stageContents]);

  useEffect(() => {
    if (!currentProject || isStageLoading) return;
    const def = stageRegistry.get(activeStage);
    if (!def?.hydrationLabel) return;

    const projectId = currentProject.id;
    const key = `${projectId}:${activeStage}`;
    if (getChecked(projectId).has(key)) return;

    // Let cached content arrive before deciding the stage is empty.
    const timer = setTimeout(() => {
      const { currentProject: project, stageContents: contents } = latest.current;
      if (!project || project.id !== projectId) return;
      if ((contents[activeStage] || []).length > 0) {
        markChecked(projectId, key, true);
        return;
      }
      if (def.requires.some((stage) => (contents[stage] || []).length === 0)) return;

      markChecked(projectId, key, true);
      setHydrationState({ isHydrating: true, hydratingStage: activeStage, hydratingLabel: def.hydrationLabel ?? null });
      generateStage({
        projectId,
        stage: activeStage,
        context: buildProjectContext(projectId, project.metadata, contents, project.stageAnalyses || {}),
      })
        .catch((error) => {
          console.error(`[AutoHydration] ${activeStage} failed:`, error);
          addToast(getErrorMessage(error), 'error');
        })
        .finally(() => setHydrationState({ isHydrating: false, hydratingStage: null, hydratingLabel: null }));
    }, 600);

    return () => clearTimeout(timer);
  }, [activeStage, currentProject, addToast, isStageLoading]);

  const resetHydration = useCallback((stage: WorkflowStage) => {
    if (currentProject) markChecked(currentProject.id, `${currentProject.id}:${stage}`, false);
  }, [currentProject]);

  return { ...hydrationState, resetHydration };
}
