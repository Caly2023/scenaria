import { useEffect, useRef } from 'react';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { stageRegistry } from '@/config/stageRegistry';
import { useProjectActions, useProjectData } from '@/contexts/ProjectContext';
import { isStageUnlocked } from '../stages/stageProgress';

const stages = stageRegistry.getAll();
const stageIds = stages.map((stage) => stage.id);

/** Desktop: the six stages as a vertical rail of icons (names as tooltips). */
export function StageRail() {
  const { t } = useTranslation();
  const { activeStage, currentProject } = useProjectData();
  const { handleStageChange } = useProjectActions();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    navRef.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' });
  }, [activeStage]);

  return (
    <nav ref={navRef} aria-label={t('common.stages')} className="no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto py-2">
      {stages.map((stage, index) => {
        const Icon = stage.icon;
        const isActive = activeStage === stage.id;
        const isLocked = !isStageUnlocked(currentProject, stageIds, index);
        const label = t(`stages.${stage.id}.label`);
        return (
          <button
            key={stage.id}
            type="button"
            disabled={isLocked}
            aria-current={isActive ? 'step' : undefined}
            aria-label={isLocked ? `${label} (${t('stage.locked')})` : label}
            title={label}
            onClick={() => {
              triggerHaptic('light');
              handleStageChange(stage.id);
            }}
            className={cn(
              'relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl border-none transition-colors',
              isActive ? 'bg-white text-black' : 'bg-transparent text-white/55 md:hover:bg-white/5 md:hover:text-white',
              isLocked && 'cursor-not-allowed text-white/20 md:hover:bg-transparent md:hover:text-white/20',
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={1.75} />
            {isLocked && <Lock className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5" />}
          </button>
        );
      })}
    </nav>
  );
}
