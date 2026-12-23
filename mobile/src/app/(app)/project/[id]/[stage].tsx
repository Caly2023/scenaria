import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isStageName } from '@shared/api';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Markdown } from '@/components/Markdown';
import { usePrimitives } from '@/features/projects/data';

/** One stage, read on the phone: each block (a character, a sequence, a shot…) in order. */
export default function StageScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id: string; stage: string }>();
  const stage = isStageName(params.stage) ? params.stage : 'Project Brief';
  const { data: blocks, loading } = usePrimitives(params.id, stage);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t(`stages.${stage}`), headerLargeTitleEnabled: true }} />
      <FlatList
        data={blocks}
        keyExtractor={(block) => block.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.list}
        ListEmptyComponent={loading ? undefined : <Text style={styles.empty}>{t('project.empty')}</Text>}
        renderItem={({ item }) => (
          <View style={styles.block}>
            {!!item.title && (
              <Text style={styles.title} accessibilityRole="header">
                {item.title}
              </Text>
            )}
            {!!item.content && <Markdown content={item.content} />}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, gap: spacing.lg },
  block: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  title: { ...type.title, color: colors.text },
  empty: { ...type.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xxl },
});
