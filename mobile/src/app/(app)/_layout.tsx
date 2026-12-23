import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { Drawer, DrawerContentScrollView, type DrawerContentComponentProps } from 'expo-router/drawer';
import { DrawerActions } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { useAuthUser } from '@/lib/auth';
import { useIsOffline } from '@/lib/network';
import { colors, radius, spacing, type } from '@/lib/theme';
import { IconButton } from '@/components/IconButton';
import { NativeIcon } from '@/components/NativeIcon';
import { useProjects } from '@/features/projects/data';

/**
 * The signed-in app, laid out like ChatGPT: a drawer with « Nouvelle idée »
 * and the projects, the current conversation in the middle.
 */
export default function AppLayout() {
  const { t } = useTranslation();
  return (
    <Drawer
      drawerContent={(props) => <ProjectsDrawer {...props} />}
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '600' },
        headerTitleAlign: 'center',
        drawerType: 'slide',
        drawerStyle: { backgroundColor: colors.surface, width: '82%' },
        overlayColor: 'rgba(0,0,0,0.5)',
        sceneStyle: { backgroundColor: colors.background },
        headerLeft: () => (
          <IconButton icon="menu" label={t('drawer.openMenu')} onPress={() => navigation.dispatch(DrawerActions.openDrawer())} />
        ),
        headerRight: () => <IconButton icon="newIdea" label={t('drawer.newIdea')} onPress={() => router.navigate('/')} />,
      })}
    >
      <Drawer.Screen name="index" options={{ title: 'Scenaria' }} />
      <Drawer.Screen name="project/[id]" options={{ headerShown: false }} />
    </Drawer>
  );
}

function ProjectsDrawer(props: DrawerContentComponentProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useAuthUser();
  const offline = useIsOffline();
  const pathname = usePathname();
  const { data: projects, loading } = useProjects(user?.uid);

  const go = (href: Parameters<typeof router.navigate>[0]) => {
    void Haptics.selectionAsync();
    props.navigation.closeDrawer();
    router.navigate(href);
  };

  const name = user?.displayName || user?.email || '';

  return (
    <View style={[styles.drawer, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.sm }]}>
      <Row icon="newIdea" label={t('drawer.newIdea')} active={pathname === '/'} onPress={() => go('/')} />

      <Text style={styles.section} accessibilityRole="header">
        {t('drawer.projects')}
      </Text>
      <DrawerContentScrollView {...props} contentContainerStyle={styles.list} scrollIndicatorInsets={{ right: 1 }}>
        {!loading && projects.length === 0 && <Text style={styles.empty}>{t('drawer.empty')}</Text>}
        {projects.map((project) => {
          const href = `/project/${project.id}`;
          const active = pathname.startsWith(href);
          return (
            <Pressable
              key={project.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => go({ pathname: '/project/[id]', params: { id: project.id } })}
              style={({ pressed }) => [styles.project, active && styles.projectActive, pressed && styles.pressed]}
            >
              <Text style={styles.projectTitle} numberOfLines={1}>
                {project.title || t('common.untitled')}
              </Text>
              {!!project.logline && (
                <Text style={styles.projectSub} numberOfLines={1}>
                  {project.logline}
                </Text>
              )}
            </Pressable>
          );
        })}
      </DrawerContentScrollView>

      {offline && (
        <View style={styles.offline} accessibilityLiveRegion="polite">
          <NativeIcon name="offline" size={16} color={colors.textSecondary} />
          <Text style={styles.offlineText}>{t('network.offlineBanner')}</Text>
        </View>
      )}
      <Pressable accessibilityRole="button" accessibilityLabel={t('drawer.settings')} onPress={() => go('/settings')} style={({ pressed }) => [styles.account, pressed && styles.pressed]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(name[0] ?? '?').toUpperCase()}</Text>
        </View>
        <Text style={styles.accountName} numberOfLines={1}>
          {name}
        </Text>
        <NativeIcon name="settings" size={20} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

function Row({ icon, label, active, onPress }: { icon: 'newIdea'; label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, active && styles.projectActive, pressed && styles.pressed]}>
      <NativeIcon name={icon} size={20} color={colors.text} />
      <Text style={styles.rowText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawer: { flex: 1, backgroundColor: colors.surface, paddingHorizontal: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, minHeight: 48, borderRadius: radius.md },
  rowText: { ...type.body, color: colors.text, fontWeight: '600' },
  section: { ...type.caption, color: colors.textTertiary, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: spacing.lg, marginBottom: spacing.xs, paddingHorizontal: spacing.md },
  list: { paddingTop: 0, paddingHorizontal: 0 },
  empty: { ...type.subhead, color: colors.textTertiary, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  project: { paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.md },
  projectActive: { backgroundColor: 'rgba(255,255,255,0.08)' },
  pressed: { opacity: 0.6 },
  projectTitle: { ...type.body, color: colors.text },
  projectSub: { ...type.caption, color: colors.textTertiary, marginTop: 2 },
  offline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  offlineText: { ...type.caption, color: colors.textSecondary, flex: 1 },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.gold, fontWeight: '700' },
  accountName: { ...type.subhead, color: colors.text, flex: 1 },
});
