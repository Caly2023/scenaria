import { useEffect, useState } from 'react';
import { Share } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sheet } from './Sheet';
import { Button } from './Button';
import { Wordmark } from './Wordmark';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISSED_KEY = 'scenaria_pwa_prompt_dismissed_until';
const isIOSDevice = () => typeof window !== 'undefined' && /iphone|ipad|ipod/i.test(window.navigator.userAgent);

/** How long a calm moment must last before the suggestion shows. */
const CALM_DELAY = 4000;

/**
 * Phones, in the browser: suggests adding the app to the home screen, at most
 * once a day, and only at a calm moment (`ready`: a project is open, nothing
 * else on screen), never over the first conversation with the assistant.
 */
export function PWAInstallPrompt({ ready }: { ready: boolean }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [isEligible, setIsEligible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS] = useState(isIOSDevice);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone;
    const dismissedUntil = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    if (isStandalone || window.innerWidth >= 768 || Date.now() < dismissedUntil) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setIsEligible(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    // iOS has no install event: the sheet explains the Share menu instead.
    const timer = isIOSDevice() ? setTimeout(() => setIsEligible(true), 0) : undefined;
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  // Opens once the moment has stayed calm for a few seconds.
  useEffect(() => {
    if (!isEligible || !ready || isOpen) return;
    const timer = setTimeout(() => setIsOpen(true), CALM_DELAY);
    return () => clearTimeout(timer);
  }, [isEligible, ready, isOpen]);

  const later = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    setIsEligible(false);
    setIsOpen(false);
  };

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      setIsEligible(false);
      setIsOpen(false);
    }
  };

  return (
    <Sheet
      isOpen={isOpen}
      onClose={later}
      title={<Wordmark className="text-subhead" />}
      size="auto"
      footer={
        <div className="flex flex-col gap-2">
          {!isIOS && deferredPrompt && (
            <Button size="lg" fullWidth onClick={install}>
              {t('pwa.install')}
            </Button>
          )}
          <Button size="lg" variant="plain" fullWidth onClick={later}>
            {t('pwa.later')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-4 pb-2 text-center">
        <img src="/logo.png" alt="" className="h-16 w-16 rounded-[20px]" />
        <p className="text-body leading-relaxed text-white/70">{t('pwa.description')}</p>
        {isIOS && (
          <p className="flex items-start gap-3 rounded-2xl bg-white/[0.05] p-4 text-left text-subhead text-white/70">
            <Share className="mt-0.5 h-5 w-5 flex-shrink-0 text-white" />
            {t('pwa.iosHint')}
          </p>
        )}
      </div>
    </Sheet>
  );
}
