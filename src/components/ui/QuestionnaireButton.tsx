import { ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from './Button';

/** Under an assistant message: opens its questionnaire ("Répondre aux 3 questions"). */
export function QuestionnaireButton({ count, onOpen, disabled = false, className }: { count: number; onOpen: () => void; disabled?: boolean; className?: string }) {
  const { t } = useTranslation();
  return (
    <Button size="sm" variant="secondary" icon={ListChecks} aria-haspopup="dialog" disabled={disabled} onClick={onOpen} className={cn('!bg-gold/15 !text-gold', className)}>
      {count === 1 ? t('questionnaire.openOne') : t('questionnaire.openMany', { count })}
    </Button>
  );
}
