import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Sheet } from './Sheet';
import { Button } from './Button';
import { TextArea, TextField } from './TextField';
import { ListGroup, ListRow } from './ListGroup';
import { InlineAlert } from './InlineAlert';

export interface EditableField {
  /** Unique name of the field, e.g. "logline". */
  id: string;
  label: string;
  value: string;
  multiline?: boolean;
  /** A choice list instead of a text field: saved as soon as a choice is tapped. */
  options?: { value: string; label: string }[];
  maxLength?: number;
  /** Cannot be saved empty. */
  required?: boolean;
}

interface FieldEditorSheetProps {
  field: EditableField | null;
  onClose: () => void;
  onSave: (id: string, value: string) => void | Promise<void>;
}

/** Edits one field at a time (the iOS Settings pattern), "Enregistrer" in the footer. */
export function FieldEditorSheet({ field, onClose, onSave }: FieldEditorSheetProps) {
  return field ? <FieldEditor key={field.id} field={field} onClose={onClose} onSave={onSave} /> : null;
}

function FieldEditor({ field, onClose, onSave }: { field: EditableField; onClose: () => void; onSave: FieldEditorSheetProps['onSave'] }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(field.value);
  const [isSaving, setIsSaving] = useState(false);
  const [hasError, setHasError] = useState(false);

  const save = async (value: string) => {
    setIsSaving(true);
    setHasError(false);
    try {
      await onSave(field.id, value.trim());
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
      setHasError(true);
    } finally {
      setIsSaving(false);
    }
  };

  const tooLong = !!field.maxLength && draft.length > field.maxLength;
  const isInvalid = tooLong || (!!field.required && !draft.trim());
  const footer = field.options ? undefined : (
    <Button size="lg" fullWidth isLoading={isSaving} disabled={draft.trim() === field.value.trim() || isInvalid} onClick={() => save(draft)}>
      {t('common.save')}
    </Button>
  );

  return (
    <Sheet isOpen onClose={onClose} title={field.label} size={field.multiline ? 'tall' : 'auto'} isBusy={isSaving} footer={footer}>
      <div className="space-y-4 pt-1">
        {hasError && <InlineAlert message={t('common.saveFailed')} />}
        {field.options ? (
          <ListGroup>
            {field.options.map((option) => (
              <ListRow
                key={option.value}
                title={option.label}
                chevron={false}
                current={option.value === field.value}
                disabled={isSaving}
                trailing={option.value === field.value ? <Check className="h-5 w-5 text-gold" strokeWidth={2.25} /> : undefined}
                onClick={() => save(option.value)}
              />
            ))}
          </ListGroup>
        ) : field.multiline ? (
          <TextArea label={field.label} value={draft} onChange={(e) => setDraft(e.target.value)} rows={10} maxCount={field.maxLength} autoFocus />
        ) : (
          <TextField
            label={field.label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxCount={field.maxLength}
            autoFocus
            enterKeyHint="done"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isInvalid && draft.trim() !== field.value.trim()) void save(draft);
            }}
          />
        )}
      </div>
    </Sheet>
  );
}
