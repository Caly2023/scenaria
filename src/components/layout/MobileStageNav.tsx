import { useState } from 'react';
import { Bot, Check, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { stageRegistry } from '@/config/stageRegistry';
import { useDoctor, useProjectActions, useProjectData } from '@/contexts/ProjectContext';
import { Sheet } from '../ui/Sheet';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { isStageUnlocked } from '../stages/stageProgress';

const stages = stageRegistry.getAll();
const stageIds = stages.map((stage) => stage.id);

/** Phones: a floating pill with the current stage (opens the stage list) and the Script Doctor. */
export function MobileStageNav({ isVisible }: { isVisible: boolean }) {
  const { t } = useTranslation();
  const { activeStage, currentProject, isTyping } = useProjectData();
  const { handleStageChange } = useProjectActions();
  const { handleOpenDoctor, isHeavyThinking } = useDoctor();
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const active = stages.find((stage) => stage.id === activeStage) ?? stages[0];
  const ActiveIcon = active.icon;
  const isBusy = isTyping || isHeavyThinking;

  const tab = 'flex h-[52px] min-w-[128px] flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full border-none bg-transparent px-4 text-white/80 transition-colors active:bg-white/10';

  return (
    <>
      <nav
        aria-label={t('common.stages')}
        aria-hidden={!isVisible || undefined}
        inert={!isVisible || undefined}
        className={cn(
          'fixed left-1/2 z-[100] -translate-x-1/2 transition-[opacity,transform] duration-300 motion-reduce:transition-none',
          isVisible ? 'opacity-100' : 'pointer-events-none translate-y-24 opacity-0',
        )}
        style={{ bottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-center rounded-full border border-white/10 bg-[#1a1a1a]/90 p-1 shadow-[0_12px_32px_rgba(0,0,0,0.5)] backdrop-blur-2xl">
          <button
            type="button"
            className={tab}
            aria-haspopup="dialog"
            onClick={() => {
              triggerHaptic('light');
              setIsPickerOpen(true);
            }}
          >
            <ActiveIcon className="h-5 w-5" strokeWidth={1.75} />
            <span className="max-w-[120px] truncate text-caption font-medium">{t(`stages.${active.id}.label`)}</span>
          </button>
          <span aria-hidden className="h-6 w-px bg-white/10" />
          <button
            type="button"
            className={tab}
            onClick={() => {
              triggerHaptic('medium');
              handleOpenDoctor();
            }}
          >
            <span className="relative">
              <Bot className="h-5 w-5" strokeWidth={1.75} />
              {isBusy && <span aria-hidden className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-white" />}
            </span>
            <span className="text-caption font-medium">{t('common.scriptDoctor')}</span>
          </button>
        </div>
      </nav>

      <Sheet isOpen={isPickerOpen} onClose={() => setIsPickerOpen(false)} title={t('common.steps')} size="auto">
        <ListGroup>
          {stages.map((stage, index) => {
            const isActive = stage.id === activeStage;
            const isLocked = !isStageUnlocked(currentProject, stageIds, index);
            return (
              <ListRow
                key={stage.id}
                leading={<stage.icon className="h-[22px] w-[22px] text-white/75" strokeWidth={1.75} />}
                title={t(`stages.${stage.id}.label`)}
                current={isActive}
                disabled={isLocked}
                chevron={false}
                trailing={
                  isActive ? <Check className="h-5 w-5 text-white" strokeWidth={2.25} /> : isLocked ? <Lock className="h-4 w-4 text-white/40" /> : undefined
                }
                onClick={() => {
                  setIsPickerOpen(false);
                  handleStageChange(stage.id);
                }}
              />
            );
          })}
        </ListGroup>
      </Sheet>
    </>
  );
}
