import { useCallback } from 'react';
import { arrayUnion } from 'firebase/firestore';
import type { Project, ToastFn, WorkflowStage } from '../types';
import { updateProjectFields } from '../services/firebase/repo';
import { getErrorMessage } from '../lib/errorClassifier';
import { stageRegistry } from '../config/stageRegistry';
import { buildProjectContext, generateStage } from '../services/orchestration';
import type { ProjectContext } from '../types/stageContract';

interface UseStageLifecycleProps {
  currentProject: Project | null;
  /** Busy flag for stage work (`isTyping`). */
  setIsTyping: (val: boolean) => void;
  setIsRegenerating: (val: boolean) => void;
  isRegenerating: boolean;
  addToast: ToastFn;
  handleStageChange: (stage: WorkflowStage) => void;
  getProjectContext?: () => ProjectContext | null;
}

/**
 * « Valider et continuer » and « Régénérer ». Every generation goes through
 * generateStage (one run per stage, generate first, replace second).
 */
export function useStageLifecycle({
  currentProject,
  setIsTyping,
  setIsRegenerating,
  isRegenerating,
  addToast,
  handleStageChange,
  getProjectContext,
}: UseStageLifecycleProps) {
  const contextFor = useCallback(
    (project: Project): ProjectContext =>
      (project.id === currentProject?.id ? getProjectContext?.() : null) ||
      buildProjectContext(project.id, project.metadata, {}, project.stageAnalyses || {}),
    [currentProject?.id, getProjectContext],
  );

  /** Generates new content, then replaces the stage. On failure the stage is untouched. */
  const handleRegenerate = useCallback(async (stage: WorkflowStage) => {
    if (!currentProject || isRegenerating) return;
    setIsRegenerating(true);
    setIsTyping(true);
    try {
      await generateStage({ projectId: currentProject.id, stage, context: contextFor(currentProject), replace: true });
    } catch (error) {
      console.error(`[Regenerate] ${stage} failed:`, error);
      addToast(getErrorMessage(error), 'error');
    } finally {
      setIsRegenerating(false);
      setIsTyping(false);
    }
  }, [currentProject, isRegenerating, setIsRegenerating, setIsTyping, addToast, contextFor]);

  /** Generates a stage and replaces its content. Throws on failure (callers report it). */
  const triggerStageGeneration = useCallback(async (targetStage: WorkflowStage, project?: Project) => {
    const proj = project || currentProject;
    if (!proj) return;
    setIsTyping(true);
    try {
      await generateStage({ projectId: proj.id, stage: targetStage, context: contextFor(proj), replace: true });
    } finally {
      setIsTyping(false);
    }
  }, [currentProject, setIsTyping, contextFor]);

  const handleStageValidate = useCallback(async (stage: WorkflowStage) => {
    if (!currentProject) return;
    const allStageIds = stageRegistry.getAllIds();
    const nextStage = allStageIds[allStageIds.indexOf(stage) + 1];
    try {
      await updateProjectFields({
        id: currentProject.id,
        updates: { validatedStages: arrayUnion(stage), ...(nextStage ? { activeStage: nextStage } : {}) },
      });
    } catch (error) {
      console.error('[Validate]', error);
      addToast(getErrorMessage(error), 'error');
      return;
    }
    if (!nextStage) return;

    handleStageChange(nextStage);
    const nextState = currentProject.stageStates?.[nextStage];
    if (nextState && nextState !== 'empty') return; // never overwrite existing work
    // Generation runs in the background; auto-hydration joins the same run.
    triggerStageGeneration(nextStage, currentProject).catch((error) => {
      console.error(`[Validate] Generation failed for "${nextStage}":`, error);
      addToast(getErrorMessage(error), 'error');
    });
  }, [currentProject, handleStageChange, addToast, triggerStageGeneration]);

  return { handleRegenerate, handleStageValidate, triggerStageGeneration };
}
