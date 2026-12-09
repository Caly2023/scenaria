import { useCallback } from 'react';
import { Project, WorkflowStage } from '../types';
import { useUpdateProjectFieldsMutation } from '../services/firebaseService';
import { getErrorMessage } from '../lib/errorClassifier';
import { stageRegistry } from '../config/stageRegistry';
import { buildProjectContext, generateStage } from '../services/orchestration';
import { ProjectContext } from '../types/stageContract';

interface UseStageLifecycleProps {
  currentProject: Project | null;
  setIsTyping: (val: boolean) => void;
  setSyncStatus: (status: 'synced' | 'syncing' | 'error') => void;
  setIsHeavyThinking: (val: boolean) => void;
  setIsRegenerating: (val: boolean) => void;
  isRegenerating: boolean;
  addToast: (msg: string, type: 'error' | 'info' | 'success') => void;
  handleStageChange: (stage: WorkflowStage) => void;
  getProjectContext?: () => ProjectContext | null;
  /** No longer used: regeneration goes through generateStage(). Kept so callers compile. */
  hydrationState?: {
    resetHydration?: (stage: WorkflowStage) => void;
  };
}

export function useStageLifecycle({
  currentProject,
  setIsTyping,
  setSyncStatus,
  setIsHeavyThinking,
  setIsRegenerating,
  isRegenerating,
  addToast,
  handleStageChange,
  getProjectContext,
}: UseStageLifecycleProps) {
  const [updateFields] = useUpdateProjectFieldsMutation();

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
    setIsHeavyThinking(true);
    try {
      await generateStage({ projectId: currentProject.id, stage, context: contextFor(currentProject), replace: true });
    } catch (error) {
      console.error(`[Regenerate] ${stage} failed:`, error);
      addToast(getErrorMessage(error), 'error');
    } finally {
      setIsRegenerating(false);
      setIsTyping(false);
      setIsHeavyThinking(false);
    }
  }, [currentProject, isRegenerating, setIsRegenerating, setIsTyping, setIsHeavyThinking, addToast, contextFor]);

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
    setSyncStatus('syncing');
    try {
      const allStageIds = stageRegistry.getAllIds();
      const nextStage = allStageIds[allStageIds.indexOf(stage) + 1];
      const updates: Record<string, unknown> = {
        validatedStages: Array.from(new Set([...(currentProject.validatedStages || []), stage])),
      };
      if (nextStage) updates.activeStage = nextStage;

      await updateFields({ id: currentProject.id, updates }).unwrap();
      setSyncStatus('synced');

      if (nextStage) {
        handleStageChange(nextStage);
        const nextState = currentProject.stageStates?.[nextStage];
        if (nextState && nextState !== 'empty') return; // never overwrite existing work
        // Generation runs in the background; auto-hydration joins the same run.
        triggerStageGeneration(nextStage, currentProject).catch((error) => {
          console.error(`[Validate] Generation failed for "${nextStage}":`, error);
          addToast(getErrorMessage(error), 'error');
        });
      }
    } catch (error) {
      console.error(error);
      addToast(getErrorMessage(error), 'error');
      setSyncStatus('error');
    }
  }, [currentProject, setSyncStatus, updateFields, handleStageChange, addToast, triggerStageGeneration]);

  return { handleRegenerate, handleStageValidate, triggerStageGeneration };
}
