import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors, header } from '@/lib/theme';

/** A link straight to a stage or to the Doctor still has the project's page under it. */
export const unstable_settings = { anchor: 'index' };

/**
 * A project: its page, each stage, and its Script Doctor, on a native stack. A
 * stage and the Doctor open each other: each is there once, so going back stays short.
 */
export default function ProjectLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ ...header, headerBackButtonDisplayMode: 'minimal', contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" options={{ title: '' }} />
      <Stack.Screen name="[stage]" options={{ title: '' }} dangerouslySingular />
      <Stack.Screen name="doctor" options={{ title: t('doctor.title') }} dangerouslySingular={() => 'doctor'} />
    </Stack>
  );
}
