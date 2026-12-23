import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Button } from './Button';
import { ListRow, ListSection } from './List';
import { Sheet, useSheetLock } from './Sheet';

export interface EditableField {
  /** Unique name of the field, e.g. "logline". */
  id: string;
  label: string;
  value: string;
  multiline?: boolean;
  /** A list of choices instead of a text: saved as soon as one is tapped. */
  options?: { value: string; label: string }[];
  maxLength?: number;
  /** Cannot be saved empty. */
  required?: boolean;
}

interface FieldEditorProps {
  field: EditableField;
  onClose: () => void;
  onSave: (id: string, value: string) => void;
}

const TALL = ['92%'];

/** Edits one field at a time, in a sheet (same rule as the website). A long text gets a tall sheet. */
export function FieldSheet({ field, ...actions }: Omit<FieldEditorProps, 'field'> & { field: EditableField | null }) {
  return (
    <Sheet value={field} onClose={actions.onClose} snapPoints={(f) => (f.multiline ? TALL : undefined)}>
      {(f) => <FieldEditor key={f.id} field={f} {...actions} />}
    </Sheet>
  );
}

/** « Annuler » and « Enregistrer » sit above the text: the keyboard never covers them. */
export function FieldEditor({ field, onClose, onSave }: FieldEditorProps) {
  const { t } = useTranslation();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState(field.value);
  const value = draft.trim();
  const isChanged = value !== field.value.trim();
  const canSave = isChanged && !(field.required && !value);
  useSheetLock(isChanged);

  // The keyboard comes up once the sheet is open: asked earlier, Android ignores it.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 350);
    return () => clearTimeout(timer);
  }, []);

  const save = (next: string) => {
    onSave(field.id, next);
    onClose();
  };

  if (field.options) {
    return (
      <View style={styles.sheet}>
        <Text style={styles.heading} accessibilityRole="header">
          {field.label}
        </Text>
        <ListSection>
          {field.options.map((option) => (
            <ListRow key={option.value} title={option.label} selected={option.value === field.value} onPress={() => save(option.value)} />
          ))}
        </ListSection>
      </View>
    );
  }

  const text = (
    <TextInput
      ref={input}
      value={draft}
      onChangeText={setDraft}
      multiline={field.multiline}
      scrollEnabled={!field.multiline}
      maxLength={field.maxLength}
      returnKeyType={field.multiline ? undefined : 'done'}
      onSubmitEditing={field.multiline ? undefined : () => canSave && save(value)}
      accessibilityLabel={field.label}
      selectionColor={colors.gold}
      style={[styles.input, field.multiline && styles.multiline]}
    />
  );

  return (
    <View style={[styles.sheet, field.multiline && styles.tall]}>
      <View style={styles.bar}>
        <View style={styles.cancel}>
          <Button size="sm" variant="plain" label={t('common.cancel')} onPress={onClose} />
        </View>
        <Button size="sm" label={t('common.save')} disabled={!canSave} onPress={() => save(value)} />
      </View>
      <Text style={styles.heading} accessibilityRole="header">
        {field.label}
      </Text>
      {field.multiline ? (
        <ScrollView style={styles.scroll} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {text}
        </ScrollView>
      ) : (
        text
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // The sheet itself stays clear of the phone's bottom bar.
  sheet: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.md },
  tall: { flex: 1 },
  heading: { ...type.title, color: colors.text },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  // Its words line up with the title below, not its touch area.
  cancel: { marginLeft: -14 },
  scroll: { flex: 1 },
  input: { ...type.body, color: colors.text, backgroundColor: colors.control, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: 14 },
  multiline: { minHeight: 160, textAlignVertical: 'top' },
});
