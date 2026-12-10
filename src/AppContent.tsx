import { useState, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "./hooks/useIsMobile";
import { FocusMode } from "./components/ui/FocusMode";
import { LoadingPage } from "./components/ui/LoadingPage";
import { ConnectionErrorPage, NotFoundPage } from "./components/ui/ErrorPages";
import { HomePage } from "./components/home/HomePage";
import { MainLayout } from "./components/layout/MainLayout";
import { StageRenderer } from "./components/stages/StageRenderer";
import { ScriptDoctor as ScriptDoctorComponent } from "./components/script-doctor/ScriptDoctor";
import { ttsService } from "./services/ttsService";
import { PWAInstallPrompt } from "./components/ui/PWAInstallPrompt";
import { LoginPage } from "./components/auth/LoginPage";
import { useDoctor, useProjectActions, useProjectData, useProjectUi } from "./contexts/ProjectContext";
import { useAuth } from "./contexts/AuthContext";
import { useToast, useToasts } from "./contexts/ToastContext";
import { errorMessage } from "./utils/actionUtils";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";
import { type ContentPrimitive } from "./types/stageContract";
import { stageRegistry } from "./config/stageRegistry";
import { isStageUnlocked } from "./lib/stageContent";
import { useAppSettings } from "./hooks/useAppSettings";

export function AppContent() {
  const { t } = useTranslation();
  const { user, profile, isAuthReady, isOffline, updateProfile, signOut } = useAuth();
  const connectionError = isAuthReady && !user && isOffline;
  const { addToast, setToasts } = useToast();
  const toasts = useToasts();
  const { currentProject, activeStage, isProjectLoading, isProjectNotFound, stageContents } = useProjectData();
  const { handleProjectExit, handleProjectCreate, handleStageChange, handleSubcollectionUpdate, handleAiMagic } = useProjectActions();
  const { handleToggleDoctor, isDoctorOpen } = useDoctor();
  const { isFocusMode, handleCloseFocus, focusedPrimitiveId, focusedStageId } = useProjectUi();

  const {
    theme, language, accessibilitySettings, setAccessibilitySettings,
    handleLanguageChange, handleThemeChange
  } = useAppSettings();

  const [isProjectDrawerOpen, setIsProjectDrawerOpen] = useState(false);
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isFirstTime, setIsFirstTime] = useState(!localStorage.getItem("scenaria_onboarded"));

  const isMobile = useIsMobile();

  const handleOpenDrawer = useCallback(() => setIsProjectDrawerOpen(true), []);
  const handleCloseDrawer = useCallback(() => setIsProjectDrawerOpen(false), []);
  const handleOpenSettings = useCallback(() => setIsSettingsDrawerOpen(true), []);
  const handleCloseSettings = useCallback(() => setIsSettingsDrawerOpen(false), []);

  useKeyboardShortcuts({
    onProjectSwitch: handleProjectExit, 
    onDoctorToggle: handleToggleDoctor, 
    onStageChange: handleStageChange, 
    activeStage, 
    stages: stageRegistry.getAllIds(), 
    onShowHelp: () => setIsHelpOpen(true),
    isStageUnlocked: (stage) => !!currentProject && isStageUnlocked(currentProject, stage),
  });

  const handleProfileSave = useCallback(async (changes: { displayName: string; photoURL: string }) => {
    try {
      await updateProfile(changes);
    } catch (error) {
      addToast(errorMessage(error), "error");
    }
  }, [updateProfile, addToast]);

  // Saves pending edits, signs out, wipes this account's local data and reloads on the login page.
  const handleLogout = useCallback(async () => {
    setIsSettingsDrawerOpen(false);
    try {
      await signOut();
    } catch (error) {
      addToast(errorMessage(error), "error");
    }
  }, [signOut, addToast]);

  // Offline: one notice. Back online: it goes away at once (it no longer says the truth).
  useEffect(() => {
    const notice = t("notifications.offlineNotice");
    if (isOffline) addToast(notice, "info");
    else setToasts((prev) => prev.filter((toast) => toast.message !== notice));
  }, [isOffline, addToast, setToasts, t]);

  const [isTtsPlaying, setIsTtsPlaying] = useState(false);
  const handleTts = useCallback((id: string, text: string) => {
    if (isTtsPlaying) {
      ttsService.cancel();
      setIsTtsPlaying(false);
    } else {
      setIsTtsPlaying(true);
      ttsService.speak(text, id, currentProject?.metadata?.languages || [], () => setIsTtsPlaying(false));
    }
  }, [isTtsPlaying, currentProject]);

  if (!isAuthReady) return <LoadingPage />;
  // Removed full-screen offline block to allow using cached data
  if (connectionError && !user) return <ConnectionErrorPage onRetry={() => window.location.reload()} />;
  if (!user && !isOffline) return <LoginPage />;
  if (isProjectLoading && !isOffline) return <LoadingPage />;
  if (isProjectNotFound && !isOffline) return <NotFoundPage onBackHome={handleProjectExit} />;

  const renderStage = () => {
    if (!currentProject) {
      return (
        <HomePage
          onProjectCreate={handleProjectCreate}
          userDisplayName={user?.displayName || ''}
        />
      );
    }
    return <StageRenderer />;
  };

  return (
    <>
      <MainLayout
        user={profile ?? {
          displayName: t("notifications.offlineUserName"),
          email: null,
          photoURL: null,
        }}
        isMobile={isMobile}
        isProjectDrawerOpen={isProjectDrawerOpen}
        isSettingsDrawerOpen={isSettingsDrawerOpen}
        isHelpOpen={isHelpOpen}
        isFirstTime={isFirstTime}
        toasts={toasts}
        accessibilitySettings={accessibilitySettings}
        
        handleOpenDrawer={handleOpenDrawer}
        handleCloseDrawer={handleCloseDrawer}
        handleOpenSettings={handleOpenSettings}
        handleCloseSettings={handleCloseSettings}
        setAccessibilitySettings={setAccessibilitySettings}
        setIsHelpOpen={setIsHelpOpen}
        setIsFirstTime={setIsFirstTime}
        setToasts={setToasts}
        
        handleLanguageChange={handleLanguageChange}
        handleThemeChange={handleThemeChange}
        handleProfileSave={handleProfileSave}
        handleLogout={handleLogout}
        theme={theme}
        language={language}
        
        renderStage={renderStage}
        ScriptDoctor={ScriptDoctorComponent}
        isHistoryOpen={isHistoryOpen}
        setIsHistoryOpen={setIsHistoryOpen}
      />
      
      {isFocusMode && focusedPrimitiveId && focusedStageId && (
        <FocusMode
          isOpen={isFocusMode}
          onClose={handleCloseFocus}
          onContentChange={(c) => handleSubcollectionUpdate(stageRegistry.getCollectionName(focusedStageId), focusedPrimitiveId, { content: c })}
          onAiMagic={() => handleAiMagic(focusedPrimitiveId)}
          onTts={() => handleTts(focusedPrimitiveId, (stageContents[focusedStageId] || []).find((s: ContentPrimitive) => s.id === focusedPrimitiveId)?.content || "")}
          title={(stageContents[focusedStageId] || []).find((s: ContentPrimitive) => s.id === focusedPrimitiveId)?.title || "Element"}
          content={(stageContents[focusedStageId] || []).find((s: ContentPrimitive) => s.id === focusedPrimitiveId)?.content || ""}
        />
      )}

      <PWAInstallPrompt ready={!!currentProject && !isProjectLoading && !isFocusMode && !isProjectDrawerOpen && !isSettingsDrawerOpen && !isHelpOpen && !isHistoryOpen && !isDoctorOpen} />
    </>
  );
}
