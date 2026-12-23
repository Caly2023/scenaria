import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ToolCall } from '@shared/api';
import { toPlainText } from '@/lib/markdown';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Button } from '@/components/Button';
import { useStageBlocks } from '../projects/data';
import { isKnownFormat } from '../projects/model';
import { describeChange } from './change';

const SHOWN = 3;
const isLong = (text: string) => text.length > 140 || text.split('\n').length > 3;

/** The Doctor wants to change the project: what, where, the new text, and the user decides. */
export function ChangeCard({ projectId, call, onApprove, onRefuse }: { projectId: string; call: ToolCall; onApprove: () => void; onRefuse: () => void }) {
  const { t } = useTranslation();
  const { data: blocks } = useStageBlocks(projectId, describeChange(call, []).stage ?? 'Project Brief');
  const { kind, stage, items } = describeChange(call, blocks);
  const [isOpen, setIsOpen] = useState(false);
  const canOpen = items.length > SHOWN || items.some(({ text }) => isLong(text));
  const read = (text: string) => (isOpen ? toPlainText(text) : toPlainText(text).replace(/\s*\n\s*/g, ' '));
  const isDelete = kind === 'delete_primitives';

  return (
    <View style={styles.card}>
      <Text style={styles.sentence} accessibilityRole="header">
        {t(`doctor.confirm.${kind}`, { count: items.length, stage: stage ? t(`stages.${stage}`) : '' })}
      </Text>
      {(isOpen ? items : items.slice(0, SHOWN)).map(({ name, field, text }, i) => (
        <View key={i} style={styles.item}>
          <Text style={styles.name}>{field ? t(`fields.${field}`) : name || t('common.untitled')}</Text>
          {!!text && (
            <Text style={styles.text} numberOfLines={isOpen ? undefined : SHOWN} selectable={isOpen}>
              {field === 'format' && isKnownFormat(text) ? t(`formats.${text}`) : read(text)}
            </Text>
          )}
        </View>
      ))}
      {canOpen && <Button size="sm" variant="secondary" label={isOpen ? t('common.less') : t('common.more')} onPress={() => setIsOpen(!isOpen)} />}
      <View style={styles.actions}>
        <Button variant={isDelete ? 'danger' : 'primary'} label={isDelete ? t('common.delete') : t('doctor.apply')} onPress={onApprove} />
        <Button variant="plain" label={t('doctor.refuse')} onPress={onRefuse} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.group, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  sentence: { ...type.body, color: colors.text, fontWeight: '600' },
  item: { borderLeftWidth: 2, borderLeftColor: colors.gold, paddingLeft: spacing.md, gap: 2 },
  name: { ...type.subhead, color: colors.text, fontWeight: '600' },
  text: { ...type.subhead, color: colors.textSecondary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
