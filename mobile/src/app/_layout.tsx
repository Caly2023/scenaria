import '@/lib/i18n';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useTranslation } from 'react-i18next';
import { useAuthUser } from '@/lib/auth';
import { colors } from '@/lib/theme';
import { Message } from '@/components/Page';

void SplashScreen.preventAutoHideAsync();

/** A link straight to the settings still has the app under them. */
export const unstable_settings = { anchor: '(app)' };

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: colors.gold, background: colors.background, card: colors.background, text: colors.text, border: colors.border },
};

const screen = { flex: 1, backgroundColor: colors.background };

/**
 * Root: signed out, only the sign-in screen exists; signed in, the app
 * (drawer of projects and chats) and the settings sheet. The splash screen
 * stays until Firebase says whether a user is signed in (from the device,
 * offline too).
 */
export default function RootLayout() {
  const user = useAuthUser();
  const ready = user !== undefined;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={screen}>
      <KeyboardProvider>
        <ThemeProvider value={theme}>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
            <Stack.Protected guard={!user}>
              <Stack.Screen name="sign-in" />
            </Stack.Protected>
            <Stack.Protected guard={!!user}>
              <Stack.Screen name="(app)" />
              <Stack.Screen
                name="settings"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.75, 1],
                  sheetGrabberVisible: true,
                  contentStyle: { backgroundColor: colors.surfaceRaised },
                }}
              />
            </Stack.Protected>
          </Stack>
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/** A page could not be drawn: a plain sentence and a way out, not a frozen or closed app. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  useEffect(() => {
    console.warn('[app] a page crashed', error);
    void SplashScreen.hideAsync();
  }, [error]);
  return (
    <View style={screen}>
      <Message text={t('errors.crash')} action={t('common.retry')} onAction={() => void retry()} />
    </View>
  );
}
