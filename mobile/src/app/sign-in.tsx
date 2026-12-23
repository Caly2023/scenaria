import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { SignInCancelled, isAppleSignInAvailable, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { tick } from '@/lib/haptics';
import { network } from '@/lib/network';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Button } from '@/components/Button';
import { ErrorNotice } from '@/components/chat/ErrorNotice';

/** Sign in with Google, or with Apple on iPhone (Apple requires it next to Google). */
export default function SignInScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState<'apple' | 'google' | null>(null);
  const [errorKey, setErrorKey] = useState<'auth.offline' | 'auth.failed' | null>(null);

  useEffect(() => {
    void isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const run = async (provider: 'apple' | 'google', signIn: () => Promise<void>) => {
    if (busy) return;
    setBusy(provider);
    setErrorKey(null);
    try {
      await signIn();
    } catch (error) {
      if (!(error instanceof SignInCancelled)) {
        console.warn('[sign-in] failed', error);
        setErrorKey(network.isOffline() ? 'auth.offline' : 'auth.failed');
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      alwaysBounceVertical={false}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 80, paddingBottom: insets.bottom + spacing.xl }]}
    >
      <View style={styles.brand}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors />
        <Text style={styles.wordmark} accessibilityRole="header" accessibilityLabel="Scenaria" adjustsFontSizeToFit numberOfLines={1}>
          SCENAR<Text style={styles.gold}>IA</Text>
        </Text>
        <Text style={styles.tagline}>{t('auth.tagline')}</Text>
      </View>

      <View style={styles.actions}>
        {errorKey && <ErrorNotice message={t(errorKey)} />}
        {appleAvailable && (
          <View pointerEvents={busy ? 'none' : 'auto'} style={busy && styles.waiting}>
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={radius.md}
              style={styles.apple}
              onPress={() => {
                tick();
                void run('apple', signInWithApple);
              }}
            />
          </View>
        )}
        <Button
          size="lg"
          variant={appleAvailable ? 'secondary' : 'primary'}
          label={t('auth.google')}
          loading={busy === 'google'}
          disabled={busy === 'apple'}
          onPress={() => void run('google', signInWithGoogle)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'space-between', gap: spacing.xxl, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: spacing.xl },
  brand: { alignItems: 'center', gap: spacing.md },
  logo: { width: 88, height: 88, borderRadius: 22 },
  wordmark: { color: colors.text, fontSize: 26, fontWeight: '600', letterSpacing: 8 },
  gold: { color: colors.gold },
  tagline: { ...type.body, color: colors.textSecondary, textAlign: 'center', maxWidth: 300 },
  actions: { gap: spacing.md },
  apple: { width: '100%', height: 52 },
  waiting: { opacity: 0.4 },
});
