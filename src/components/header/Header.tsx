import React, { useState } from 'react';
import { 
  ChevronDown, 
  RefreshCw,
  Sparkles,
  Check,
  ShieldCheck,
  Loader2
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useProject } from '@/contexts/ProjectContext';
import { triggerHaptic } from '@/lib/haptics';

// Sub-components
import { ConfirmationModal } from '../ui/ConfirmationModal';
import { Wordmark } from '../ui/Wordmark';
import { Avatar } from '../ui/Avatar';

interface HeaderProps {
  isCompact?: boolean;
  accessibilitySettings: { highContrast: boolean; largeText: boolean; reducedMotion: boolean };
  onAccessibilityChange: (settings: HeaderProps['accessibilitySettings']) => void;
  onSettingsClick: () => void;
  onInfoClick: () => void;
  onTitleClick: () => void;
  isTitleOpen: boolean;
  isHistoryOpen: boolean;
  setIsHistoryOpen: (v: boolean) => void;
  user: {
    displayName: string | null;
    photoURL: string | null;
  } | null;
}

export function Header({ 
  isCompact,
  onSettingsClick,
  onTitleClick,
  isTitleOpen,
  setIsHistoryOpen,
  user
}: HeaderProps) {
  const project = useProject();
  const { currentProject, syncStatus } = project;

  const { t } = useTranslation();
  const projectName = currentProject?.metadata?.title || t('common.untitledProject');
  
  const [isValidating, setIsValidating] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const {
    activeStage,
    handleStageValidate,
    handleStageAnalyze,
    isTyping,
    hydrationState
  } = project;

  const insight = currentProject?.stageAnalyses?.[activeStage];
  const isReady = insight
    ? ('isReady' in insight ? !!insight.isReady : (insight.issues ? insight.issues.length === 0 : false))
    : false;

  const isGenerating = isTyping || (hydrationState.isHydrating && hydrationState.hydratingStage === activeStage);

  const handleVerifier = async () => {
    setIsValidating(true);
    triggerHaptic('light');
    try {
      await handleStageAnalyze(activeStage);
    } finally {
      setIsValidating(false);
    }
  };

  const handleNext = () => {
    triggerHaptic('medium');
    setShowConfirmModal(true);
  };

  return (
    <>
      <header 
        className={cn(
          "bg-background/80 backdrop-blur-md border-b z-50 transition-colors duration-300 flex-shrink-0 w-full overflow-hidden max-md:sticky max-md:top-0",
          currentProject ? "border-white/5" : "border-transparent"
        )}
        style={{ paddingTop: 'var(--header-top-padding)' }}
      >
        <div className={cn(
          "flex items-center justify-between gap-2 pl-2 pr-3 md:px-6 w-full relative",
          isCompact ? "h-[52px] md:h-14" : "h-[52px] md:h-16"
        )}>
          {/* Left — menu + brand or project name */}
          <div className="flex items-center gap-1 md:gap-4 min-w-0 flex-1">
            {/* Menu (mobile) */}
            <button 
              onClick={() => { triggerHaptic('light'); setIsHistoryOpen(true); }}
              aria-label={t('common.openMenu')}
              className="md:hidden w-11 h-11 rounded-full active:bg-white/10 transition-colors flex items-center justify-center border-none flex-shrink-0"
            >
              <div className="flex flex-col items-start gap-[5px]">
                <span className="h-[2px] w-5 rounded-full bg-white/85" />
                <span className="h-[2px] w-3 rounded-full bg-white/85" />
              </div>
            </button>

            {!currentProject ? (
              <button 
                onClick={() => setIsHistoryOpen(true)}
                className="flex items-center border-none bg-transparent p-0 active:opacity-70 transition-opacity"
              >
                <Wordmark className="text-[15px] md:text-[17px]" />
              </button>
            ) : (
              <button
                onClick={() => { triggerHaptic('light'); onTitleClick(); }}
                className="flex items-center gap-1 min-w-0 border-none bg-transparent p-0 text-left active:opacity-70 transition-opacity"
              >
                <span className="text-[17px] md:text-sm font-semibold tracking-tight text-white truncate md:max-w-[240px]">{projectName}</span>
                <ChevronDown className={cn("w-4 h-4 text-white/40 flex-shrink-0 transition-transform duration-300", isTitleOpen && "rotate-180 text-white")} />
              </button>
            )}
          </div>

          {/* Right */}
          <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
            {/* Profile shortcut (mobile, home) */}
            {!currentProject && (
              <button
                onClick={() => { triggerHaptic('light'); onSettingsClick(); }}
                aria-label={t('common.settings')}
                className="md:hidden w-11 h-11 flex items-center justify-center rounded-full border-none bg-transparent active:opacity-70"
              >
                <Avatar name={user?.displayName} photoURL={user?.photoURL} size={32} />
              </button>
            )}

            {!currentProject && (
              <button className="hidden md:flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#004a77]/30 text-[#c2e7ff] text-[14px] font-medium hover:bg-[#004a77]/50 transition-all border-none">
                <Sparkles className="w-4 h-4" />
                <span>Passez à S C E N A R I A Pro</span>
              </button>
            )}

            {currentProject && (
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                <RefreshCw className={cn("w-3.5 h-3.5", syncStatus === 'syncing' ? "animate-spin text-white" : "text-white/20")} />
                <span className="text-[10px] uppercase tracking-widest font-bold text-white/20">
                  {syncStatus === 'synced' ? t('common.synced') : t('common.syncing')}
                </span>
              </div>
            )}

            {/* Mobile Actions */}
            {currentProject && (
              <div className="flex md:hidden items-center gap-1">
                <button
                  onClick={handleVerifier}
                  disabled={isValidating || isGenerating}
                  aria-label={t('common.check')}
                  className={cn(
                    "w-11 h-11 rounded-full flex items-center justify-center border-none bg-transparent active:bg-white/10 transition-colors disabled:opacity-40",
                    isReady ? "text-green-400" : "text-amber-400"
                  )}
                >
                  {isValidating ? (
                    <Loader2 className="w-[22px] h-[22px] animate-spin" />
                  ) : isReady ? (
                    <Check className="w-[22px] h-[22px]" strokeWidth={2.25} />
                  ) : (
                    <ShieldCheck className="w-[22px] h-[22px]" strokeWidth={1.75} />
                  )}
                </button>
                <button
                  onClick={handleNext}
                  disabled={isGenerating}
                  className="h-9 px-4 rounded-full bg-white text-black text-[15px] font-semibold active:opacity-80 transition-opacity disabled:opacity-40 border-none"
                >
                  {t('common.next')}
                </button>
              </div>
            )}

            <button 
              className="hidden md:flex w-10 h-10 rounded-full hover:bg-white/5 items-center justify-center transition-all border-none text-white/70"
            >
              <div className="grid grid-cols-2 gap-0.5 opacity-60">
                <div className="w-1.5 h-1.5 rounded-[1px] border border-current" />
                <div className="w-1.5 h-1.5 rounded-[1px] border border-current" />
                <div className="w-1.5 h-1.5 rounded-[1px] border border-current" />
                <div className="w-1.5 h-1.5 rounded-[1px] border border-current" />
              </div>
            </button>

            <button 
              onClick={onSettingsClick}
              className="hidden md:flex w-8 h-8 rounded-full border-none items-center justify-center hover:opacity-90 transition-all overflow-hidden"
            >
              <Avatar name={user?.displayName} photoURL={user?.photoURL} size={32} />
            </button>
          </div>
        </div>
      </header>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={() => {
          handleStageValidate(activeStage);
          setShowConfirmModal(false);
        }}
        title={isReady ? t('common.continuePrompt', { defaultValue: 'Continuer ?' }) : t('common.nextStepPrompt', { defaultValue: 'Passer à l\'étape suivante ?' })}
        description={
          <>
            {!isReady && <span className="text-amber-500/80 block mb-2">{t('common.notValidatedYet', { defaultValue: "Note : Cette étape n'a pas encore été validée." })}</span>}
            {t('common.lockStageDescription', { 
              defaultValue: "Cette action verrouille l'étape {{stage}} et génère la prochaine.",
              stage: t(`stages.${activeStage}.label`, { defaultValue: activeStage })
            })}
          </>
        }
        confirmLabel={isReady ? t('common.continue', { defaultValue: 'Continuer' }) : t('common.continueAnyway', { defaultValue: 'Continuer quand même' })}
      />
    </>
  );
}
