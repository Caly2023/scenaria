import { useTranslation } from 'react-i18next';
import { TypingDots } from '../ui/TypingDots';
import type { FlowWaiting } from '@/services/ai/client';

const TOOLS = [
  'research_context', 'get_stage_structure', 'fetch_character_details', 'search_project_content', 'update_primitives',
  'execute_multi_stage_fix', 'sync_metadata', 'add_primitives', 'delete_primitives', 'fetch_project_state',
];

/** The Doctor is answering: three dots and one line saying what it does. */
export function DoctorStatus({ activeTool, isHeavyThinking, waiting = null }: { activeTool: string | null; isHeavyThinking: boolean; waiting?: FlowWaiting | null }) {
  const { t } = useTranslation();
  const line = waiting === 'offline' ? t('network.offlineWaiting') : waiting === 'reconnecting' ? t('network.reconnecting') : activeTool && TOOLS.includes(activeTool) ? t(`doctor.tools.${activeTool}`) : isHeavyThinking ? t('doctor.thinkingDeep') : t('doctor.thinking');
  return (
    <div className="flex items-center gap-3 text-subhead text-white/55">
      <TypingDots label={line} />
      <span aria-hidden>{line}</span>
    </div>
  );
}
