import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { accountName, useAuthUser } from '@/lib/auth';
import { tick } from '@/lib/haptics';
import { useIsOffline } from '@/lib/network';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { NativeIcon } from '@/components/NativeIcon';
import { Loading } from '@/components/Page';
import { ProjectActions } from './ProjectActions';
import { useProjects, type Project } from './data';
import { openProject } from './openProject';

/** The menu: a new idea, the projects (press and hold to rename or delete one), the account. */
export function ProjectsDrawer({ navigation }: DrawerContentComponentProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useAuthUser();
  const isOffline = useIsOffline();
  const pathname = usePathname();
  const { data: projects, loading, error, retry } = useProjects(user?.uid);
  const [acting, setActing] = useState<Project | null>(null);

  const isCurrent = ({ id }: Project) => pathname === `/project/${id}` || pathname.startsWith(`/project/${id}/`);
  const go = (open: () => void) => {
    tick();
    navigation.closeDrawer();
    open();
  };
  const showActions = (project: Project) => {
    tick();
    setActing(project);
  };

  return (
    <View style={[styles.drawer, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: pathname === '/' }}
        onPress={() => go(() => router.navigate('/'))}
        style={({ pressed }) => [styles.row, styles.newIdea, pathname === '/' && styles.current, pressed && styles.pressed]}
      >
        <NativeIcon name="newIdea" size={20} color={colors.text} />
        <Text style={styles.newIdeaText}>{t('drawer.newIdea')}</Text>
      </Pressable>

      <Text style={styles.section} accessibilityRole="header">
        {t('drawer.projects')}
      </Text>
      <FlatList
        data={projects}
        keyExtractor={(project) => project.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loading ? (
            <Loading />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{error ? t('drawer.failed') : t('drawer.empty')}</Text>
              {!!error && <Button size="sm" variant="secondary" label={t('common.retry')} onPress={retry} />}
            </View>
          )
        }
        renderItem={({ item: project }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: isCurrent(project) }}
            accessibilityActions={[{ name: 'actions', label: t('drawer.actions') }]}
            onAccessibilityAction={() => showActions(project)}
            onPress={() => go(() => openProject(project.id))}
            onLongPress={() => showActions(project)}
            style={({ pressed }) => [styles.row, styles.project, isCurrent(project) && styles.current, pressed && styles.pressed]}
          >
            <Text style={styles.projectTitle} numberOfLines={1}>
              {project.title || t('common.untitled')}
            </Text>
            {!!project.logline && (
              <Text style={styles.projectLogline} numberOfLines={1}>
                {project.logline}
              </Text>
            )}
          </Pressable>
        )}
      />

      {isOffline && (
        <View style={styles.offline} accessible accessibilityLiveRegion="polite">
          <NativeIcon name="offline" size={16} color={colors.textSecondary} />
          <Text style={styles.offlineText}>{t('drawer.offline')}</Text>
        </View>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('drawer.settings')}
        onPress={() => go(() => router.navigate('/settings'))}
        style={({ pressed }) => [styles.row, styles.account, pressed && styles.pressed]}
      >
        <Avatar name={accountName(user)} photo={user?.photoURL} />
        <Text style={styles.accountName} numberOfLines={1}>
          {accountName(user) || t('drawer.settings')}
        </Text>
        <NativeIcon name="settings" size={20} color={colors.textSecondary} />
      </Pressable>

      <ProjectActions
        project={acting}
        onClose={() => setActing(null)}
        onDelete={(project) => {
          if (isCurrent(project)) router.navigate('/');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  drawer: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.sm },
  row: { paddingHorizontal: spacing.md, borderRadius: radius.md },
  current: { backgroundColor: colors.control },
  pressed: { opacity: 0.6 },
  newIdea: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  newIdeaText: { ...type.body, color: colors.text, fontWeight: '600' },
  section: { ...type.subhead, color: colors.textTertiary, marginTop: spacing.lg, marginBottom: spacing.xs, paddingHorizontal: spacing.md },
  list: { flex: 1 },
  listContent: { flexGrow: 1, paddingBottom: spacing.md },
  project: { minHeight: 48, justifyContent: 'center', paddingVertical: spacing.sm },
  projectTitle: { ...type.body, color: colors.text },
  projectLogline: { ...type.caption, color: colors.textTertiary },
  empty: { gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  emptyText: { ...type.subhead, color: colors.textTertiary },
  offline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  offlineText: { ...type.caption, color: colors.textSecondary, flex: 1 },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56 },
  accountName: { ...type.subhead, color: colors.text, flex: 1 },
});
