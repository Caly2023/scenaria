import { Check, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { WorkflowStage } from '@/types';
import { Button } from '../ui/Button';
import { IconButton } from '../ui/IconButton';
import { Spinner } from '../ui/Spinner';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { useStageProgress } from './useStageProgress';

interface StageActionsProps {
  stageId: WorkflowStage;
  /** header: compact pair in the phone header. bar: the desktop bar under the stage. */
  layout: 'header' | 'bar';
}

/** Check the stage, then go to the next one (after a confirmation). */
export function StageActions({ stageId, layout }: StageActionsProps) {
  const { t } = useTranslation();
  const progress = useStageProgress(stageId);
  const { isReady, isChecking, isGenerating, isOnline } = progress;
  const stageLabel = t(`stages.${stageId}.label`);
  const checkLabel = isOnline ? t('stage.check') : t('common.offline');

  const dialog = (
    <ConfirmDialog
      isOpen={progress.isConfirmOpen}
      onClose={progress.closeConfirm}
      onConfirm={progress.confirmNext}
      title={isReady ? t('stage.confirmReadyTitle') : t('stage.confirmTitle')}
      description={
        <>
          {!isReady && <span className="mb-2 block">{t('stage.notValidated')}</span>}
          {t(progress.isLastStage ? 'stage.lockLastDescription' : 'stage.lockDescription', { stage: stageLabel })}
        </>
      }
      confirmLabel={isReady ? t('stage.continue') : t('stage.continueAnyway')}
    />
  );

  const statusIcon = isChecking ? (
    <Spinner size={22} />
  ) : isReady ? (
    <Check className="h-[22px] w-[22px]" strokeWidth={2.25} />
  ) : (
    <ShieldCheck className="h-[22px] w-[22px]" strokeWidth={1.75} />
  );

  if (layout === 'header') {
    return (
      <div className="flex items-center gap-1">
        <IconButton
          label={checkLabel}
          onClick={progress.check}
          disabled={isChecking || isGenerating || !isOnline}
          className={isReady ? 'text-green-400' : 'text-amber-400'}
        >
          {statusIcon}
        </IconButton>
        <Button size="sm" onClick={progress.requestNext} disabled={isGenerating}>
          {t('stage.next')}
        </Button>
        {dialog}
      </div>
    );
  }

  return (
    <div className="sticky bottom-6 z-30 flex items-center justify-between gap-4 rounded-[28px] border border-white/10 bg-[#111111]/95 py-3 pl-6 pr-3 backdrop-blur-xl">
      <p className={cn('flex min-w-0 items-center gap-2 text-subhead font-medium', isReady ? 'text-green-400' : 'text-white/50')}>
        {isReady && <Check className="h-4 w-4 flex-shrink-0" strokeWidth={2.5} />}
        <span className="truncate">{isReady ? t('stage.ready') : t('stage.notReady')}</span>
      </p>
      <div className="flex flex-shrink-0 items-center gap-2">
        <Button
          variant="secondary"
          icon={isReady ? Check : ShieldCheck}
          isLoading={isChecking}
          onClick={progress.check}
          disabled={isGenerating || !isOnline}
        >
          {isChecking ? t('stage.checking') : checkLabel}
        </Button>
        <Button onClick={progress.requestNext} disabled={isGenerating}>
          {t(`stages.${stageId}.validateLabel`)}
        </Button>
      </div>
      {dialog}
    </div>
  );
}
