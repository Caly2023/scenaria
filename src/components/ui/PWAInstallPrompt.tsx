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

/** Phones, in the browser: suggests adding the app to the home screen, at most once a day. */
export function PWAInstallPrompt() {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS] = useState(isIOSDevice);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone;
    const dismissedUntil = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    if (isStandalone || window.innerWidth >= 768 || Date.now() < dismissedUntil) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      clearTimeout(timer);
      timer = setTimeout(() => setIsOpen(true), 2000);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    // iOS has no install event: the sheet explains the Share menu instead.
    if (isIOSDevice()) timer = setTimeout(() => setIsOpen(true), 3000);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      clearTimeout(timer);
    };
  }, []);

  const later = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    setIsOpen(false);
  };

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === 'accepted') setIsOpen(false);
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
