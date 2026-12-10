import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ExtractedData } from '@/types';
import { ListGroup, ListRow } from '../../ui/ListGroup';
import { Button } from '../../ui/Button';
import { InlineAlert } from '../../ui/InlineAlert';
import { FieldEditorSheet, type EditableField } from '../../ui/FieldEditorSheet';
import { readSynthesisField, SYNTHESIS_FIELDS, writeSynthesisField, type SynthesisField } from './discoverySession';

export const FORMAT_OPTIONS = ['Short Film', 'Feature', 'Series'] as const;

interface SynthesisReviewProps {
  data: ExtractedData;
  onChange: (data: ExtractedData) => void;
  onCreate: () => void;
  isCreating: boolean;
  error: string | null;
  onDismissError: () => void;
}

/** The « Créer le projet » card: the assistant's synthesis, each field editable on its own. */
export function SynthesisReview({ data, onChange, onCreate, isCreating, error, onDismissError }: SynthesisReviewProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<SynthesisField | null>(null);

  const label = (field: SynthesisField) => t(`discovery.fields.${field}`);
  const display = (field: SynthesisField) => {
    const value = readSynthesisField(data, field);
    if (field === 'format' && (FORMAT_OPTIONS as readonly string[]).includes(value)) return t(`formats.${value}`);
    return value;
  };

  const field: EditableField | null = editing && {
    id: editing,
    label: label(editing),
    value: readSynthesisField(data, editing),
    multiline: editing === 'logline' || editing === 'synopsis',
    options: editing === 'format' ? FORMAT_OPTIONS.map((value) => ({ value, label: t(`formats.${value}`) })) : undefined,
  };

  return (
    <section className="space-y-6 border-t border-white/[0.08] pt-8" aria-labelledby="synthesis-title">
      <div className="flex items-start gap-3">
        <Check className="mt-1 h-6 w-6 flex-shrink-0 text-green-400" strokeWidth={2.5} />
        <div>
          <h2 id="synthesis-title" className="text-title2 font-semibold tracking-tight text-white">
            {t('common.synthesisReady')}
          </h2>
          <p className="mt-1 text-subhead leading-snug text-white/50">{t('common.synthesisReadyDesc')}</p>
        </div>
      </div>

      <ListGroup>
        {SYNTHESIS_FIELDS.map((name) => (
          <ListRow key={name} title={label(name)} subtitle={display(name) || t('discovery.empty')} onClick={() => setEditing(name)} disabled={isCreating} />
        ))}
      </ListGroup>

      {error && <InlineAlert title={t('common.creationFailed')} message={error} onDismiss={onDismissError} />}

      <Button size="lg" fullWidth isLoading={isCreating} onClick={onCreate}>
        {isCreating ? t('common.creatingProject') : t('common.createProject')}
        {!isCreating && <ArrowRight className="h-5 w-5" />}
      </Button>

      <FieldEditorSheet
        field={field}
        onClose={() => setEditing(null)}
        onSave={(id, value) => onChange(writeSynthesisField(data, id as SynthesisField, value))}
      />
    </section>
  );
}
