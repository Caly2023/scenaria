import { useTranslation } from 'react-i18next';
import { Button } from './Button';

interface ErrorScreenProps {
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
  details?: string;
}

/** A full-screen problem: what happened, in one sentence, and the one thing to do. */
function ErrorScreen({ title, message, actionLabel, onAction, details }: ErrorScreenProps) {
  return (
    <main className="flex min-h-dvh w-full items-center justify-center bg-background p-6">
      <div className="w-full max-w-md space-y-6 text-center">
        <img src="/logo.png" alt="" className="mx-auto h-14 w-14 rounded-2xl opacity-80" />
        <div className="space-y-3">
          <h1 className="text-[1.75rem] font-semibold leading-tight tracking-tight text-white">{title}</h1>
          <p className="text-body leading-relaxed text-white/60">{message}</p>
        </div>
        {details && (
          <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-2xl bg-white/[0.05] p-4 text-left font-mono text-caption text-white/50">{details}</pre>
        )}
        <Button size="lg" fullWidth onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    </main>
  );
}

export function NotFoundPage({ onBackHome }: { onBackHome?: () => void }) {
  const { t } = useTranslation();
  return (
    <ErrorScreen
      title={t('errors.notFound.title')}
      message={t('errors.notFound.message')}
      actionLabel={t('errors.notFound.action')}
      onAction={onBackHome ?? (() => window.location.assign('/'))}
    />
  );
}

export function ConnectionErrorPage({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <ErrorScreen
      title={t('errors.connection.title')}
      message={t('errors.connection.message')}
      actionLabel={t('common.retry')}
      onAction={onRetry ?? (() => window.location.reload())}
    />
  );
}

export function BugPage({ error, onReload }: { error?: Error; onReload?: () => void }) {
  const { t } = useTranslation();
  return (
    <ErrorScreen
      title={t('errors.bug.title')}
      message={t('errors.bug.message')}
      actionLabel={t('errors.bug.action')}
      onAction={onReload ?? (() => window.location.reload())}
      details={error?.message}
    />
  );
}
