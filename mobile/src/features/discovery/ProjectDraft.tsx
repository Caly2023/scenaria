import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SYNTHESIS_FIELDS, readSynthesisField, writeSynthesisField, type SynthesisField } from '@shared/discovery';
import { TITLE_MAX, type ExtractionDraft } from '@shared/newProject';
import { colors, spacing, type } from '@/lib/theme';
import { Button } from '@/components/Button';
import { FieldSheet, type EditableField } from '@/components/FieldSheet';
import { ListRow, ListSection } from '@/components/List';
import { Dock } from '@/components/chat/Dock';
import { ErrorNotice } from '@/components/chat/ErrorNotice';
import { FORMATS, isKnownFormat } from '../projects/model';

interface ProjectDraftProps {
  draft: ExtractionDraft;
  onChange: (draft: ExtractionDraft) => void;
  isCreating: boolean;
}

/** The project as the assistant understood it, at the end of the conversation: each line can be corrected. */
export function ProjectDraft({ draft, onChange, isCreating }: ProjectDraftProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<'title' | SynthesisField | null>(null);

  const read = (field: 'title' | SynthesisField) => (field === 'title' ? (draft.metadata?.title ?? '') : readSynthesisField(draft, field));
  const display = (field: SynthesisField) => {
    const value = read(field);
    return field === 'format' && isKnownFormat(value) ? t(`formats.${value}`) : value;
  };
  const save = (field: string, value: string) =>
    onChange(field === 'title' ? { ...draft, metadata: { ...draft.metadata, title: value } } : writeSynthesisField(draft, field as SynthesisField, value));

  const field: EditableField | null = editing && {
    id: editing,
    label: t(`fields.${editing}`),
    value: read(editing),
    multiline: editing === 'logline' || editing === 'synopsis',
    options: editing === 'format' ? FORMATS.map((value) => ({ value, label: t(`formats.${value}`) })) : undefined,
    maxLength: editing === 'title' ? TITLE_MAX : undefined,
    required: editing === 'title',
  };

  return (
    <View style={styles.draft}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {t('discovery.ready')}
        </Text>
        <Text style={styles.hint}>{t('discovery.readyHint')}</Text>
      </View>
      <ListSection>
        <ListRow title={t('fields.title')} subtitle={read('title') || t('common.untitled')} chevron disabled={isCreating} onPress={() => setEditing('title')} />
        {SYNTHESIS_FIELDS.map((name) => (
          <ListRow key={name} title={t(`fields.${name}`)} subtitle={display(name) || t('discovery.missing')} chevron disabled={isCreating} onPress={() => setEditing(name)} />
        ))}
      </ListSection>
      <FieldSheet field={field} onClose={() => setEditing(null)} onSave={save} />
    </View>
  );
}

interface DraftActionsProps {
  onCreate: () => void;
  isCreating: boolean;
  hasFailed: boolean;
  /** Back to the conversation: the sheet is written again later. */
  onContinue: () => void;
}

/** In place of the message field while the sheet is there: create the project, or go on talking. */
export function DraftActions({ onCreate, isCreating, hasFailed, onContinue }: DraftActionsProps) {
  const { t } = useTranslation();
  return (
    <Dock>
      {hasFailed && <ErrorNotice message={t('discovery.createFailed')} />}
      <View style={styles.actions}>
        <Button size="lg" label={t('discovery.create')} loading={isCreating} onPress={onCreate} />
        <Button variant="plain" label={t('discovery.continue')} disabled={isCreating} onPress={onContinue} />
      </View>
    </Dock>
  );
}

const styles = StyleSheet.create({
  draft: { gap: spacing.lg },
  header: { gap: spacing.xs },
  title: { ...type.title, color: colors.text },
  hint: { ...type.subhead, color: colors.textSecondary },
  // Lines up with the rows above.
  actions: { gap: spacing.xs, paddingHorizontal: spacing.xs },
});
