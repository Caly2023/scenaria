import { useWindowDimensions } from 'react-native';
import { Drawer } from 'expo-router/drawer';
import { getFocusedRouteNameFromRoute } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';
import { colors, header } from '@/lib/theme';
import { MenuButton } from '@/components/MenuButton';
import { ProjectsDrawer } from '@/features/projects/ProjectsDrawer';

/**
 * The signed-in app, laid out like ChatGPT: a drawer with « Nouvelle idée »
 * and the projects, the current conversation in the middle.
 */
export default function AppLayout() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  return (
    <Drawer
      drawerContent={(props) => <ProjectsDrawer {...props} />}
      screenOptions={({ route }) => ({
        ...header,
        headerLeft: () => <MenuButton />,
        drawerType: 'slide',
        drawerStyle: { backgroundColor: colors.surface, width: Math.min(width * 0.82, 360) },
        overlayColor: 'rgba(0,0,0,0.5)',
        overlayAccessibilityLabel: t('drawer.closeMenu'),
        // Inside a project, a swipe from the edge goes back one page: the menu must not take it.
        swipeEnabled: (getFocusedRouteNameFromRoute(route) ?? 'index') === 'index',
        sceneStyle: { backgroundColor: colors.background },
      })}
    >
      <Drawer.Screen name="index" options={{ title: 'Scenaria' }} />
      <Drawer.Screen name="project/[id]" options={{ headerShown: false }} />
    </Drawer>
  );
}
