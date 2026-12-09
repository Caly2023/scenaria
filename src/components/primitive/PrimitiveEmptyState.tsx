import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/Button';

/** An empty section: one sentence and one action, which generates this section only. */
export function PrimitiveEmptyState({ isGenerating, onGenerate }: { isGenerating: boolean; onGenerate: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl bg-white/[0.03] p-4 md:flex-row md:items-center md:justify-between md:p-5">
      <p className="text-subhead text-white/55">{t('primitive.emptyHint')}</p>
      <Button variant="secondary" icon={Sparkles} isLoading={isGenerating} onClick={onGenerate} className="flex-shrink-0">
        {t('primitive.generate')}
      </Button>
    </div>
  );
}
