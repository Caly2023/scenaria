import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { type StageAnalysis } from '@/types/stageContract';
import type { WorkflowStage } from '@/types';
import { useIsMobile } from '@/hooks/useIsMobile';
import { Primitive } from '../primitive/Primitive';
import { Button } from '../ui/Button';
import { StageActions } from './StageActions';

interface StepLayoutProps {
  stageId: WorkflowStage;
  insight?: Partial<StageAnalysis> & { content?: string };
  isGenerating?: boolean;
  onApplyFix?: (prompt: string) => void;
  children: React.ReactNode;
}

/** The stage's last analysis as markdown: evaluation, issues, recommendations. */
function insightMarkdown(insight: NonNullable<StepLayoutProps['insight']>, t: TFunction): string {
  const evaluation = insight.evaluation ?? insight.content ?? '';
  if (!insight.issues && !insight.recommendations) return evaluation;
  const list = (items: string[] | undefined) => (items?.length ? items.map((item) => `- ${item}`).join('\n') : `*${t('common.none')}*`);
  return `${evaluation}\n\n**${t('stage.issues')}**\n\n${list(insight.issues)}\n\n**${t('stage.recommendations')}**\n\n${list(insight.recommendations)}`;
}

/** A stage screen: title (desktop), the AI analysis, the content, then "Vérifier / Suivant" (desktop). */
export function StepLayout({ stageId, insight, isGenerating = false, onApplyFix, children }: StepLayoutProps) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  return (
    <div className="flex w-full flex-1 flex-col gap-8 pb-12 md:gap-10 md:pb-8">
      {/* On phones the stage name is in the bottom pill. */}
      {!isMobile && (
        <header className="space-y-3 pt-4 text-center">
          <h1 className="text-[2rem] font-semibold leading-tight tracking-tight text-white">{t(`stages.${stageId}.title`)}</h1>
          <p className="mx-auto max-w-2xl text-body leading-relaxed text-white/55">{t(`stages.${stageId}.subtitle`)}</p>
        </header>
      )}

      {insight && (
        <section className="space-y-4">
          <Primitive id={`insight-${stageId}`} title={t('stage.analysis')} content={insightMarkdown(insight, t)} variant="insight" isGenerating={isGenerating} />
          {insight.suggestedPrompt && onApplyFix && (
            <Button variant="secondary" onClick={() => onApplyFix(insight.suggestedPrompt!)} disabled={isGenerating}>
              {t('stage.improveWithDoctor')}
            </Button>
          )}
        </section>
      )}

      <div className="flex-1 space-y-8">{children}</div>

      {!isMobile && <StageActions stageId={stageId} layout="bar" />}
    </div>
  );
}
