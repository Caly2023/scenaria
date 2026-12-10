import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { useProjectData } from '@/contexts/ProjectContext';
import { Wordmark } from '../ui/Wordmark';
import { Avatar } from '../ui/Avatar';
import { MenuButton } from '../ui/MenuButton';
import { StageActions } from '../stages/StageActions';

interface HeaderProps {
  isMobile: boolean;
  onTitleClick: () => void;
  isTitleOpen: boolean;
  onSettingsClick: () => void;
  onMenuClick: () => void;
  user: { displayName: string | null; photoURL: string | null } | null;
}

/** Top bar: menu, brand or project name, then the stage actions (phones) or the profile (desktop). */
export function Header({ isMobile, onTitleClick, isTitleOpen, onSettingsClick, onMenuClick, user }: HeaderProps) {
  const { t } = useTranslation();
  const { currentProject, activeStage } = useProjectData();
  const projectName = currentProject?.metadata?.title || t('common.untitledProject');

  const avatar = (
    <button
      type="button"
      onClick={() => {
        triggerHaptic('light');
        onSettingsClick();
      }}
      aria-label={t('common.settings')}
      title={t('common.settings')}
      className="flex h-11 w-11 items-center justify-center rounded-full border-none bg-transparent active:opacity-70"
    >
      <Avatar name={user?.displayName} photoURL={user?.photoURL} size={32} />
    </button>
  );

  return (
    <header
      className={cn(
        'z-50 w-full flex-shrink-0 border-b bg-background/80 backdrop-blur-md max-md:sticky max-md:top-0',
        currentProject ? 'border-white/5' : 'border-transparent',
      )}
      style={{ paddingTop: 'var(--header-top-padding)' }}
    >
      <div className="flex h-[52px] w-full items-center justify-between gap-2 pl-1 pr-2 md:h-16 md:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-1 md:gap-4">
          {isMobile && <MenuButton onClick={onMenuClick} />}
          {currentProject ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onTitleClick();
              }}
              aria-haspopup="dialog"
              aria-expanded={isTitleOpen}
              className="flex min-w-0 items-center gap-1 border-none bg-transparent p-0 text-left transition-opacity active:opacity-70"
            >
              <span className="truncate text-body font-semibold tracking-tight text-white md:max-w-[320px] md:text-base">{projectName}</span>
              <ChevronDown className={cn('h-4 w-4 flex-shrink-0 text-white/40 transition-transform', isTitleOpen && 'rotate-180')} />
            </button>
          ) : (
            <Wordmark className="px-1 text-subhead md:text-body" />
          )}
        </div>

        <div className="flex flex-shrink-0 items-center gap-1">
          {currentProject && isMobile ? <StageActions stageId={activeStage} layout="header" /> : avatar}
        </div>
      </div>
    </header>
  );
}
