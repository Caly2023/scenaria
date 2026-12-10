'use client';

import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { MotionConfig } from 'motion/react';
import { store } from '@/store';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import i18n from '@/i18n';
import { warmUpOnDemandModules } from '@/lib/offlineWarmup';

/**
 * Registers the service worker in production builds only (in development it
 * would cache stale bundles), even when the page finished loading first.
 */
function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => registration.update())
        // Once the worker runs, every on-demand part is loaded once so it is cached for offline use.
        .then(() => navigator.serviceWorker.ready)
        .then(() => warmUpOnDemandModules())
        .catch((err) => console.warn('SW registration failed:', err));
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });

    // Back online: let the worker refresh its cache.
    const handleOnline = () => navigator.serviceWorker.controller?.postMessage({ type: 'REFRESH_CACHE' });
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('load', register);
      window.removeEventListener('online', handleOnline);
    };
  }, []);
}

/** Keeps <html lang> in step with the chosen language (screen readers, hyphenation). */
function useDocumentLanguage() {
  useEffect(() => {
    const apply = (lng: string) => {
      document.documentElement.lang = lng.startsWith('en') ? 'en' : 'fr';
    };
    apply(i18n.resolvedLanguage || i18n.language || 'fr');
    i18n.on('languageChanged', apply);
    return () => i18n.off('languageChanged', apply);
  }, []);
}

export function Providers({ children }: { children: React.ReactNode }) {
  useServiceWorker();
  useDocumentLanguage();

  return (
    <Provider store={store}>
      {/* Animations follow the system "reduce motion" setting; the in-app
          setting forces it on inside the app shell (MainLayout). */}
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>{children}</ErrorBoundary>
      </MotionConfig>
    </Provider>
  );
}
