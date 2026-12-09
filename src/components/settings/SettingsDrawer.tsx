import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { Sheet } from '../ui/Sheet';

// Sub-components
import { ProfileSection } from './ProfileSection';
import { LanguageSection } from './LanguageSection';
import { ThemeSection } from './ThemeSection';
import { AccessibilitySection } from './AccessibilitySection';
import { SettingsMenu } from './SettingsMenu';
import { SessionSection } from './SessionSection';

type ThemeMode = 'dark' | 'light' | 'system';

interface AccessibilitySettings {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
}

interface SettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    providerId?: string;
  };
  theme: ThemeMode;
  language: string;
  accessibilitySettings: AccessibilitySettings;
  onThemeChange: (theme: ThemeMode) => void;
  onLanguageChange: (language: string) => void;
  onAccessibilityChange: (settings: AccessibilitySettings) => void;
  onSaveProfile: (profile: { displayName: string; photoURL: string }) => Promise<void>;
  onLogout: () => Promise<void>;
}

type SettingsSection = 'menu' | 'profile' | 'language' | 'theme' | 'accessibility' | 'session';

export function SettingsDrawer({
  isOpen,
  onClose,
  user,
  theme,
  language,
  accessibilitySettings,
  onThemeChange,
  onLanguageChange,
  onAccessibilityChange,
  onSaveProfile,
  onLogout,
}: SettingsDrawerProps) {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState(user.displayName ?? '');
  const [photoURL, setPhotoURL] = useState(user.photoURL ?? '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSection>('menu');

  // Reset the form each time the drawer opens (during render, not in an
  // effect, so saving the profile does not send the user back to the menu).
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setDisplayName(user.displayName ?? '');
      setPhotoURL(user.photoURL ?? '');
      setActiveSection('menu');
    }
  }


  const hasProfileChanges = useMemo(
    () => displayName !== (user.displayName ?? '') || photoURL !== (user.photoURL ?? ''),
    [displayName, photoURL, user.displayName, user.photoURL],
  );

  const canSaveProfile = displayName.trim().length > 0 && hasProfileChanges;
  const currentLanguage = language || 'fr';

  const handleToggleAccessibility = (key: keyof AccessibilitySettings) => {
    onAccessibilityChange({
      ...accessibilitySettings,
      [key]: !accessibilitySettings[key],
    });
  };

  const handleSaveProfile = async () => {
    if (!canSaveProfile) return;
    setIsSavingProfile(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim(),
        photoURL: photoURL.trim(),
      });
      setActiveSection('menu');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await onLogout();
      onClose();
    } finally {
      setIsLoggingOut(false);
    }
  };


  const renderSection = () => {
    switch (activeSection) {
      case 'profile':
        return (
          <ProfileSection
            displayName={displayName}
            setDisplayName={setDisplayName}
            photoURL={photoURL}
            setPhotoURL={setPhotoURL}
            email={user.email}
            providerId={user.providerId}
            isSaving={isSavingProfile}
            canSave={canSaveProfile}
            onSave={handleSaveProfile}
          />
        );
      case 'language':
        return (
          <LanguageSection
            currentLanguage={currentLanguage}
            onLanguageChange={onLanguageChange}
            onBack={() => setActiveSection('menu')}
          />
        );
      case 'theme':
        return (
          <ThemeSection
            theme={theme}
            onThemeChange={onThemeChange}
            onBack={() => setActiveSection('menu')}
          />
        );
      case 'accessibility':
        return (
          <AccessibilitySection
            settings={accessibilitySettings}
            onToggle={handleToggleAccessibility}
          />
        );
      case 'session':
        return (
          <SessionSection
            isLoggingOut={isLoggingOut}
            onLogout={handleLogout}
          />
        );
      default:
        return null;
    }
  };

  const sectionTitles: Record<SettingsSection, string> = {
    menu: t('common.settings'),
    profile: 'Profil',
    language: 'Langue',
    theme: 'Apparence',
    accessibility: 'Accessibilité',
    session: 'Session',
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={sectionTitles[activeSection]}
      onBack={activeSection === 'menu' ? undefined : () => setActiveSection('menu')}
      isBusy={isSavingProfile || isLoggingOut}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activeSection}
          initial={{ x: 16, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -16, opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {activeSection === 'menu' ? (
            <SettingsMenu
              user={user}
              theme={theme}
              currentLanguage={currentLanguage}
              onSectionSelect={setActiveSection}
            />
          ) : (
            renderSection()
          )}
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}
