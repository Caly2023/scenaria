import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Redirect, Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { isStageName, type StageName } from '@shared/api';
import { useIsOffline } from '@/lib/network';
import { colors, radius, spacing, type } from '@/lib/theme';
import { IconButton } from '@/components/IconButton';
import { Markdown } from '@/components/Markdown';
import { Loading, Message, usePageStyle } from '@/components/Page';
import { useStageBlocks } from '@/features/projects/data';

/** One stage, read on the phone: each block (a character, a sequence, a shot…) in order. */
export default function StageScreen() {
  const { id, stage } = useLocalSearchParams<{ id: string; stage: string }>();
  if (!isStageName(stage)) return <Redirect href={{ pathname: '/project/[id]', params: { id } }} />;
  return <Stage projectId={id} stage={stage} />;
}

function Stage({ projectId, stage }: { projectId: string; stage: StageName }) {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  const pageStyle = usePageStyle();
  const { data: blocks, loading, error, retry } = useStageBlocks(projectId, stage);
  const askDoctor = () => router.push({ pathname: '/project/[id]/doctor', params: { id: projectId, stage } });

  const content = () => {
    if (loading) return <Loading />;
    if (blocks.length > 0) {
      return (
        <FlatList
          data={blocks}
          keyExtractor={(block) => block.id}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[pageStyle, styles.list]}
          renderItem={({ item }) => (
            <View style={styles.block}>
              {!!item.title && (
                <Text style={styles.title} accessibilityRole="header" selectable>
                  {item.title}
                </Text>
              )}
              {!!item.content && <Markdown content={item.content} />}
            </View>
          )}
        />
      );
    }
    if (error) return <Message text={t('stage.failed')} action={t('common.retry')} onAction={retry} />;
    if (isOffline) return <Message text={t('stage.offline')} />;
    return <Message text={t('stage.empty')} action={t('stage.askDoctor')} onAction={askDoctor} />;
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: t(`stages.${stage}`),
          headerRight: () => <IconButton icon="doctor" color={colors.gold} label={t('stage.askDoctor')} onPress={askDoctor} />,
        }}
      />
      {content()}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { gap: spacing.lg },
  block: { backgroundColor: colors.group, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  title: { ...type.title, color: colors.text },
});
