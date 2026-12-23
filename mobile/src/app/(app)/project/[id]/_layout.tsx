import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors } from '@/lib/theme';

/** A project: its overview, each stage, and its Script Doctor, pushed on a native stack. */
export default function ProjectLayout() {
  const { t } = useTranslation();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: '' }} />
      <Stack.Screen name="[stage]" />
      <Stack.Screen name="doctor" options={{ title: t('doctor.title') }} />
    </Stack>
  );
}
