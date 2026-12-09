import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { signInWithGoogle } from '@/lib/firebase';
import { Button } from '../ui/Button';
import { InlineAlert } from '../ui/InlineAlert';
import { Wordmark } from '../ui/Wordmark';

const errorCode = (error: unknown) => (typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '');

export function LoginPage() {
  const { t } = useTranslation();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [hasError, setHasError] = useState(false);

  const signIn = async () => {
    setIsSigningIn(true);
    setHasError(false);
    try {
      await signInWithGoogle();
    } catch (error) {
      // Closing the Google window is a choice, not an error.
      if (errorCode(error) !== 'auth/popup-closed-by-user' && errorCode(error) !== 'auth/cancelled-popup-request') {
        console.error('Sign-in failed:', error);
        setHasError(true);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center bg-background px-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-10 text-center">
        <div className="flex flex-col items-center gap-5">
          <img src="/logo.png" alt="" className="h-20 w-20 object-contain" />
          <Wordmark className="text-title2" />
          <p className="max-w-xs text-subhead leading-relaxed text-white/60">{t('common.signIn')}</p>
        </div>
        <div className="w-full space-y-3">
          {hasError && <InlineAlert message={t('login.failed')} onDismiss={() => setHasError(false)} />}
          <Button size="lg" fullWidth icon={LogIn} isLoading={isSigningIn} onClick={signIn}>
            {t('common.signInWithGoogle')}
          </Button>
        </div>
      </div>
    </main>
  );
}
