import { useTranslation } from 'react-i18next';
import type { FlowWaiting } from '@/services/ai/client';
import { TypingDots } from './TypingDots';

/**
 * The assistant is answering: the three dots, and a line when the answer is
 * late because of the network (offline, connection lost).
 */
export function AiWaiting({ waiting, label }: { waiting: FlowWaiting | null; label: string }) {
  const { t } = useTranslation();
  if (!waiting) return <TypingDots label={label} />;
  const line = waiting === 'offline' ? t('network.offlineWaiting') : t('network.reconnecting');
  return (
    <div className="flex items-center gap-3 text-subhead text-white/55">
      <TypingDots label={line} className="flex-shrink-0" />
      <span aria-hidden>{line}</span>
    </div>
  );
}
