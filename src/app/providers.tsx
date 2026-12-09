'use client';

import { useEffect } from 'react';
import { Provider } from 'react-redux';
import { MotionConfig } from 'motion/react';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from '@/store';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import i18n from '@/i18n';

/** Registers the service worker, even when the page finished loading before this ran. */
function useServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const register = () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => registration.update())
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
      <PersistGate loading={null} persistor={persistor}>
        {/* Animations follow the system "reduce motion" setting; the in-app
            setting forces it on inside the app shell (MainLayout). */}
        <MotionConfig reducedMotion="user">
          <ErrorBoundary>{children}</ErrorBoundary>
        </MotionConfig>
      </PersistGate>
    </Provider>
  );
}
