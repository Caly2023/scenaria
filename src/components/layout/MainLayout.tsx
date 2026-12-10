import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { SquarePen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { Toast } from '@/types';
import { useDoctor, useProjectActions, useProjectData, useProjectUi } from '@/contexts/ProjectContext';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { Header } from '../header/Header';
import { ProjectHistorySidebar } from '../header/ProjectHistorySidebar';
import { ProjectDrawer } from '../project-drawer/ProjectDrawer';
import { SettingsDrawer } from '../settings/SettingsDrawer';
import { FormErrorBoundary } from '../ui/FormErrorBoundary';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ToastManager } from '../ui/ToastManager';
import { GlobalOverlay } from '../ui/GlobalOverlay';
import { IconButton } from '../ui/IconButton';
import { MenuButton } from '../ui/MenuButton';
import { HelpModal } from './HelpModal';
import { StageRail } from './StageRail';
import { MobileStageNav } from './MobileStageNav';
import { ScriptDoctorFAB } from './ScriptDoctorFAB';

type AccessibilitySettings = {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
};

interface MainLayoutProps {
  user: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    providerId?: string;
  };
  isMobile: boolean;
  isProjectDrawerOpen: boolean;
  isSettingsDrawerOpen: boolean;
  isHelpOpen: boolean;
  /** Read from the toast context now; kept so callers still compile. */
  toasts?: Toast[];
  accessibilitySettings: AccessibilitySettings;
  handleOpenDrawer: () => void;
  handleCloseDrawer: () => void;
  handleOpenSettings: () => void;
  handleCloseSettings: () => void;
  setAccessibilitySettings: (s: AccessibilitySettings) => void;
  setIsHelpOpen: (v: boolean) => void;
  handleLanguageChange: (language: string) => void;
  /** The light theme was removed; kept so callers still compile. */
  handleThemeChange?: (theme: 'dark' | 'light' | 'system') => void;
  handleProfileSave: (profile: { displayName: string; photoURL: string }) => Promise<void>;
  handleLogout: () => Promise<void>;
  theme?: 'dark' | 'light' | 'system';
  language: string;
  renderStage: () => React.ReactNode;
  ScriptDoctor: React.ComponentType<Record<string, unknown>>;
  isHistoryOpen: boolean;
  setIsHistoryOpen: (v: boolean) => void;
  /** No longer used (the onboarding was removed); kept so callers still compile. */
  isFirstTime?: boolean;
  setIsFirstTime?: (v: boolean) => void;
  setToasts?: React.Dispatch<React.SetStateAction<Toast[]>>;
}

export function MainLayout({
  user, isMobile, isProjectDrawerOpen, isSettingsDrawerOpen, isHelpOpen, accessibilitySettings,
  handleOpenDrawer, handleCloseDrawer, handleOpenSettings, handleCloseSettings, setAccessibilitySettings, setIsHelpOpen,
  handleLanguageChange, handleProfileSave, handleLogout, language,
  renderStage, ScriptDoctor, isHistoryOpen, setIsHistoryOpen,
}: MainLayoutProps) {
  const { t } = useTranslation();
  const { currentProject, activeStage, isTyping, hydrationState, projects } = useProjectData();
  const { handleProjectDelete, handleProjectSelect, handleProjectExit } = useProjectActions();
  const { isDoctorOpen, isHeavyThinking, handleOpenDoctor } = useDoctor();
  const { projectToDelete, refiningBlockId, handleCancelDelete, handleDeleteCurrentProject } = useProjectUi();

  const [isNavVisible, setIsNavVisible] = useState(true);
  const lastScrollY = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const currentProjectId = currentProject?.id ?? '';

  useKeyboardInset(isMobile);

  // On phones the page itself scrolls: the bottom bar steps aside while
  // reading down and comes back as soon as the user scrolls up.
  useEffect(() => {
    if (!isMobile) return;
    lastScrollY.current = window.scrollY;
    const handleScroll = () => {
      const y = Math.max(0, window.scrollY);
      const delta = y - lastScrollY.current;
      if (Math.abs(delta) < 8) return;
      setIsNavVisible(delta < 0 || y < 80);
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isMobile]);

  // A new stage or project opens at its top, like a new screen.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activeStage, currentProjectId]);

  return (
    <MotionConfig reducedMotion={accessibilitySettings.reducedMotion ? 'always' : 'user'}>
      <div className={cn('relative flex w-full flex-col bg-background font-sans md:flex-row', isMobile ? 'min-h-dvh' : 'h-dvh overflow-hidden')}>
        {!isMobile && (
          <aside className="flex h-full w-16 flex-shrink-0 flex-col items-center gap-2 border-r border-white/5 bg-background py-3">
            <MenuButton onClick={() => setIsHistoryOpen(true)} />
            <IconButton label={t('common.newStory')} onClick={handleProjectExit}>
              <SquarePen className="h-5 w-5" strokeWidth={1.75} />
            </IconButton>
            {currentProject && <StageRail />}
          </aside>
        )}

        <div className={cn('relative flex min-w-0 flex-1 flex-col', !isMobile && 'h-full')}>
          <Header
            isMobile={isMobile}
            onTitleClick={handleOpenDrawer}
            isTitleOpen={isProjectDrawerOpen}
            onSettingsClick={handleOpenSettings}
            onMenuClick={() => setIsHistoryOpen(true)}
            user={user}
          />

          {isMobile ? (
            // Phone: content flows in the page, which is what scrolls.
            <main className={cn('relative mx-auto flex w-full max-w-5xl flex-1 flex-col px-4', currentProject && 'pb-[calc(96px+env(safe-area-inset-bottom))]')}>
              {renderStage()}
            </main>
          ) : (
            // Desktop: an app shell between the side panels, with its own scroll.
            <main className="relative flex w-full flex-1 flex-col overflow-hidden">
              <div ref={scrollRef} className="relative h-full w-full overflow-y-auto">
                <div className="relative mx-auto flex h-full w-full max-w-5xl flex-col justify-start px-6 py-6">{renderStage()}</div>
              </div>
              <ScriptDoctorFAB isVisible={!!currentProject && !isDoctorOpen} isBusy={isTyping || isHeavyThinking} onOpen={handleOpenDoctor} />
            </main>
          )}
        </div>

        {!isMobile && (
          <div
            className={cn(
              'relative h-full flex-shrink-0 overflow-hidden border-l border-white/5 bg-background transition-[width] duration-300',
              isDoctorOpen ? 'w-[30%] min-w-[350px] max-w-[450px]' : 'w-0 min-w-0 border-none',
            )}
          >
            <div className="absolute right-0 top-0 h-full w-[30vw] min-w-[350px] max-w-[450px]" inert={!isDoctorOpen || undefined}>
              <ScriptDoctor />
            </div>
          </div>
        )}

        {isMobile && currentProject && <ScriptDoctor />}
        {isMobile && currentProject && <MobileStageNav isVisible={isNavVisible && !isDoctorOpen} />}

        <FormErrorBoundary>
          <ProjectDrawer isOpen={isProjectDrawerOpen} onClose={handleCloseDrawer} onDelete={handleDeleteCurrentProject} />
        </FormErrorBoundary>

        <SettingsDrawer
          isOpen={isSettingsDrawerOpen}
          onClose={handleCloseSettings}
          user={user}
          language={language}
          accessibilitySettings={accessibilitySettings}
          onLanguageChange={handleLanguageChange}
          onAccessibilityChange={setAccessibilitySettings}
          onSaveProfile={handleProfileSave}
          onLogout={handleLogout}
        />

        <ConfirmDialog
          isOpen={!!projectToDelete}
          onClose={handleCancelDelete}
          onConfirm={() => (projectToDelete ? handleProjectDelete(projectToDelete) : undefined)}
          title={t('project.deleteTitle')}
          description={t('project.deleteBody')}
          confirmLabel={t('common.delete')}
          variant="danger"
        />

        <ToastManager />
        <GlobalOverlay isTyping={isTyping} isHydrating={hydrationState.isHydrating} hydratingStage={hydrationState.hydratingStage} refiningBlockId={refiningBlockId} />
        <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

        <ProjectHistorySidebar
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          projects={projects}
          currentProjectId={currentProjectId}
          onProjectSelect={handleProjectSelect}
          onNewStory={handleProjectExit}
          onSettingsClick={handleOpenSettings}
          user={user}
        />
      </div>
    </MotionConfig>
  );
}
