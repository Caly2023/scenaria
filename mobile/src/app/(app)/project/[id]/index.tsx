import { StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams, useNavigation } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { Button, FieldGroup, Host, Icon, Row, Spacer, Text as UIText } from '@expo/ui';
import { useTranslation } from 'react-i18next';
import { STAGES, type StageName } from '@shared/api';
import { colors, spacing, type } from '@/lib/theme';
import { IconButton } from '@/components/IconButton';
import { ICONS } from '@/components/NativeIcon';
import { useProject } from '@/features/projects/data';

/** A project at a glance: its logline, the Script Doctor, and the six stages. */
export default function ProjectScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { data: project, loading } = useProject(id);

  const header = (
    <Stack.Screen
      options={{
        title: project?.title || '',
        headerLeft: () => (
          <IconButton icon="menu" label={t('drawer.openMenu')} onPress={() => navigation.getParent()?.dispatch(DrawerActions.openDrawer())} />
        ),
        headerRight: () => <IconButton icon="newIdea" label={t('drawer.newIdea')} onPress={() => router.navigate('/')} />,
      }}
    />
  );

  if (!project) {
    return (
      <View style={styles.center}>
        {header}
        {!loading && <Text style={styles.muted}>{t('project.notFound')}</Text>}
      </View>
    );
  }

  const openStage = (stage: StageName) => router.push({ pathname: '/project/[id]/[stage]', params: { id: project.id, stage } });
  const stageStatus = (stage: StageName) =>
    project.validatedStages.includes(stage) ? t('project.ready') : project.activeStage === stage ? t('project.current') : '';

  return (
    <View style={styles.screen}>
      {header}
      <Host style={{ flex: 1 }}>
        <FieldGroup>
          {!!project.logline && (
            <FieldGroup.Section>
              <UIText textStyle={{ color: colors.text, fontSize: 17, lineHeight: 24 }}>{project.logline}</UIText>
              {!!(project.format || project.genre) && (
                <UIText textStyle={{ color: colors.textTertiary, fontSize: 13 }}>{[project.format, project.genre].filter(Boolean).join(' · ')}</UIText>
              )}
            </FieldGroup.Section>
          )}
          <FieldGroup.Section>
            <Button variant="text" onPress={() => router.push({ pathname: '/project/[id]/doctor', params: { id: project.id } })}>
              <Row spacing={12} alignment="center">
                <Icon name={ICONS.doctor} size={20} color={colors.gold} />
                <UIText textStyle={{ color: colors.text, fontSize: 17 }}>{t('project.doctor')}</UIText>
                <Spacer />
                <Icon name={ICONS.chevron} size={14} color={colors.textTertiary} />
              </Row>
            </Button>
          </FieldGroup.Section>
          <FieldGroup.Section title={t('project.stages')}>
            {STAGES.map(({ id: stage }) => (
              <Button key={stage} variant="text" onPress={() => openStage(stage)}>
                <Row spacing={12} alignment="center">
                  <Icon name={project.validatedStages.includes(stage) ? ICONS.check : ICONS.stage} size={20} color={project.validatedStages.includes(stage) ? colors.gold : colors.textSecondary} />
                  <UIText textStyle={{ color: colors.text, fontSize: 17 }}>{t(`stages.${stage}`)}</UIText>
                  <Spacer />
                  <UIText textStyle={{ color: colors.textTertiary, fontSize: 15 }}>{stageStatus(stage)}</UIText>
                  <Icon name={ICONS.chevron} size={14} color={colors.textTertiary} />
                </Row>
              </Button>
            ))}
          </FieldGroup.Section>
        </FieldGroup>
      </Host>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background },
  muted: { ...type.body, color: colors.textSecondary, textAlign: 'center' },
});
