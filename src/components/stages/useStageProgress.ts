import { useState } from 'react';
import { useProject } from '@/contexts/ProjectContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { stageRegistry } from '@/config/stageRegistry';
import { triggerHaptic } from '@/lib/haptics';
import type { WorkflowStage } from '@/types';
import { isStageReady } from './stageProgress';

/** "Vérifier" and "Suivant" for a stage: one logic for the phone header and the desktop bar. */
export function useStageProgress(stageId: WorkflowStage) {
  const { currentProject, handleStageValidate, handleStageAnalyze, isTyping, hydrationState } = useProject();
  const isOnline = useOnlineStatus();
  const [isChecking, setIsChecking] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const ids = stageRegistry.getAllIds();
  const isReady = isStageReady(currentProject?.stageAnalyses?.[stageId]);
  const isGenerating = isTyping || (hydrationState.isHydrating && hydrationState.hydratingStage === stageId);

  const check = async () => {
    if (isChecking) return;
    setIsChecking(true);
    try {
      await handleStageAnalyze(stageId);
    } finally {
      setIsChecking(false);
    }
  };

  return {
    isReady,
    isChecking,
    isGenerating,
    isOnline,
    isLastStage: ids.indexOf(stageId) === ids.length - 1,
    check,
    isConfirmOpen,
    requestNext: () => {
      triggerHaptic('medium');
      setIsConfirmOpen(true);
    },
    closeConfirm: () => setIsConfirmOpen(false),
    confirmNext: () => handleStageValidate(stageId),
  };
}
