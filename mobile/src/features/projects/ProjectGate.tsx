import type { ReactNode } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useIsOffline } from '@/lib/network';
import { Loading, Message } from '@/components/Page';
import type { useProject } from './data';
import { isRefused, type Project } from './model';

/** Shows a project's page once the project is there; otherwise says why it is not. */
export function ProjectGate({ live, children }: { live: ReturnType<typeof useProject>; children: (project: Project) => ReactNode }) {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  if (live.data) return children(live.data);
  if (live.loading) return <Loading />;
  if (isOffline) return <Message text={t('project.offline')} />;
  if (!live.error || isRefused(live.error)) return <Message text={t('project.notFound')} action={t('project.goHome')} onAction={() => router.dismissTo('/')} />;
  return <Message text={t('project.loadFailed')} action={t('common.retry')} onAction={live.retry} />;
}
