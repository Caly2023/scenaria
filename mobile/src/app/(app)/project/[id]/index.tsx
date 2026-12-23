import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { STAGES } from '@shared/api';
import { colors, spacing, type } from '@/lib/theme';
import { IconButton } from '@/components/IconButton';
import { ListRow, ListSection } from '@/components/List';
import { MenuButton } from '@/components/MenuButton';
import { Page } from '@/components/Page';
import { useDoctor } from '@/features/doctor/useDoctor';
import { ProjectActions } from '@/features/projects/ProjectActions';
import { ProjectGate } from '@/features/projects/ProjectGate';
import { useProject, type Project } from '@/features/projects/data';
import { isKnownFormat } from '@/features/projects/model';

/** A project at a glance: its story in one line, the Script Doctor, and the six stages. */
export default function ProjectScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const live = useProject(id);
  const project = live.data;
  const [acting, setActing] = useState<Project | null>(null);

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: project ? project.title || t('common.untitled') : '',
          headerLeft: () => <MenuButton />,
          headerRight: project ? () => <IconButton icon="more" label={t('project.actions')} onPress={() => setActing(project)} /> : undefined,
        }}
      />
      <ProjectGate live={live}>{(current) => <Overview project={current} />}</ProjectGate>
      <ProjectActions project={acting} onClose={() => setActing(null)} onDelete={() => router.navigate('/')} />
    </View>
  );
}

function Overview({ project }: { project: Project }) {
  const { t } = useTranslation();
  const doctor = useDoctor(project.id);
  // « Auto »: the website's way of saying that no format was chosen.
  const format = isKnownFormat(project.format) ? t(`formats.${project.format}`) : project.format === 'Auto' ? '' : project.format;
  const about = [format, project.genre].filter(Boolean).join(' · ');

  return (
    <Page>
      {!!(project.logline || about) && (
        <View style={styles.summary}>
          {!!project.logline && (
            <Text style={styles.logline} selectable>
              {project.logline}
            </Text>
          )}
          {!!about && <Text style={styles.about}>{about}</Text>}
        </View>
      )}

      <ListSection>
        <ListRow
          icon="doctor"
          iconColor={colors.gold}
          title={t('doctor.title')}
          subtitle={doctor.change ? t('doctor.awaiting') : doctor.isTyping ? t('doctor.answering') : t('doctor.hint')}
          chevron
          onPress={() => router.push({ pathname: '/project/[id]/doctor', params: { id: project.id } })}
        />
      </ListSection>

      <ListSection title={t('project.stages')}>
        {STAGES.map(({ id: stage }) => {
          const isValidated = project.validatedStages.includes(stage);
          return (
            <ListRow
              key={stage}
              icon={isValidated ? 'check' : 'stage'}
              iconColor={isValidated ? colors.gold : undefined}
              iconLabel={isValidated ? t('project.validated') : undefined}
              title={t(`stages.${stage}`)}
              subtitle={t(`stageHints.${stage}`)}
              value={!isValidated && project.activeStage === stage ? t('project.current') : undefined}
              chevron
              onPress={() => router.push({ pathname: '/project/[id]/[stage]', params: { id: project.id, stage } })}
            />
          );
        })}
      </ListSection>
    </Page>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  summary: { gap: spacing.xs },
  logline: { ...type.body, color: colors.text },
  about: { ...type.subhead, color: colors.textTertiary },
});
