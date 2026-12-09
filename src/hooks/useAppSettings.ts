import { useState, useEffect, useCallback } from 'react';
import i18n, { LANGUAGE_STORAGE_KEY } from '../i18n';

type ThemeMode = 'dark' | 'light' | 'system';

type AccessibilitySettings = {
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
};

export function useAppSettings() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const savedTheme = localStorage.getItem('scenaria_theme');
    return savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'system' ? savedTheme : 'dark';
  });

  const [language, setLanguage] = useState(() => {
    return i18n.resolvedLanguage || 'fr';
  });

  const [accessibilitySettings, setAccessibilitySettings] = useState<AccessibilitySettings>(() => {
    if (typeof window === 'undefined') return { highContrast: false, largeText: false, reducedMotion: false };
    const saved = localStorage.getItem('scenaria_accessibility');
    if (!saved) return { highContrast: false, largeText: false, reducedMotion: false };
    try {
      return JSON.parse(saved) as AccessibilitySettings;
    } catch {
      return { highContrast: false, largeText: false, reducedMotion: false };
    }
  });

  // Apply Theme
  useEffect(() => {
    localStorage.setItem('scenaria_theme', theme);
    const mediaQuery = window.matchMedia('(prefers-color-scheme: light)');
    const applyTheme = () => {
      const resolvedTheme = theme === 'system' ? (mediaQuery.matches ? 'light' : 'dark') : theme;
      document.documentElement.dataset.theme = resolvedTheme;
    };
    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [theme]);

  // Apply Language (the detector stores it under LANGUAGE_STORAGE_KEY).
  useEffect(() => {
    if (i18n.resolvedLanguage !== language) void i18n.changeLanguage(language);
    else localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }, [language]);

  // Apply Accessibility
  useEffect(() => {
    localStorage.setItem('scenaria_accessibility', JSON.stringify(accessibilitySettings));
    document.body.classList.toggle('accessibility-high-contrast', accessibilitySettings.highContrast);
    document.body.classList.toggle('accessibility-large-text', accessibilitySettings.largeText);
    document.body.classList.toggle('accessibility-reduced-motion', accessibilitySettings.reducedMotion);
  }, [accessibilitySettings]);

  // No confirmation toast: the change is visible at once.
  const handleLanguageChange = useCallback((nextLanguage: string) => setLanguage(nextLanguage), []);
  const handleThemeChange = useCallback((nextTheme: ThemeMode) => setTheme(nextTheme), []);

  return {
    theme,
    setTheme,
    language,
    setLanguage,
    accessibilitySettings,
    setAccessibilitySettings,
    handleLanguageChange,
    handleThemeChange,
  };
}
