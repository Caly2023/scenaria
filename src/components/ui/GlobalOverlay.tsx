import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import type { WorkflowStage } from '@/types';
import { Spinner } from './Spinner';

interface GlobalOverlayProps {
  isTyping: boolean;
  isHydrating: boolean;
  hydratingStage?: WorkflowStage | null;
  refiningBlockId?: string | null;
}

/** While the AI rewrites a whole stage, the stage waits behind one quiet line. */
export function GlobalOverlay({ isTyping, isHydrating, hydratingStage, refiningBlockId }: GlobalOverlayProps) {
  const { t } = useTranslation();
  const isShown = (isTyping || isHydrating) && !refiningBlockId;
  const label = isHydrating && hydratingStage ? t(`stages.${hydratingStage}.generating`) : t('generation.working');

  return (
    <AnimatePresence>
      {isShown && (
        <motion.div
          key="global-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[150] flex flex-col items-center justify-center gap-4 bg-background/75 px-8 text-center backdrop-blur-sm"
        >
          <Spinner size={28} className="text-white/70" />
          <p className="text-body text-white/80">{label}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
