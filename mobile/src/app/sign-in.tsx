import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Button, Host } from '@expo/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { SignInCancelled, isAppleSignInAvailable, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { colors, radius, spacing, type } from '@/lib/theme';
import { ErrorNotice } from '@/components/chat/ErrorNotice';

/** Sign in with Google, or with Apple on iPhone (Apple requires it next to Google). */
export default function SignInScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void isAppleSignInAvailable().then(setAppleAvailable);
  }, []);

  const run = async (signIn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await signIn();
    } catch (e) {
      if (!(e instanceof SignInCancelled)) {
        console.warn('[sign-in] failed', e);
        setError(t('auth.failed'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 80, paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.brand}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors />
        <Text style={styles.wordmark} accessibilityRole="header">
          SCENAR<Text style={{ color: colors.gold }}>IA</Text>
        </Text>
        <Text style={styles.tagline}>{t('auth.tagline')}</Text>
      </View>

      <View style={styles.actions}>
        {error && <ErrorNotice message={error} />}
        {Platform.OS === 'ios' && appleAvailable && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={radius.md}
            style={styles.apple}
            onPress={() => void run(signInWithApple)}
          />
        )}
        <Host matchContents={{ vertical: true }} style={{ width: '100%' }}>
          <Button
            variant={Platform.OS === 'ios' && appleAvailable ? 'outlined' : 'filled'}
            label={t('auth.google')}
            disabled={busy}
            onPress={() => void run(signInWithGoogle)}
            style={{ width: '100%', height: 50 }}
          />
        </Host>
        <Text style={styles.legal}>{t('auth.legal')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.xl, justifyContent: 'space-between' },
  brand: { alignItems: 'center', gap: spacing.md },
  logo: { width: 88, height: 88, borderRadius: 22 },
  wordmark: { color: colors.text, fontSize: 26, fontWeight: '600', letterSpacing: 8 },
  tagline: { ...type.body, color: colors.textSecondary, textAlign: 'center', maxWidth: 300 },
  actions: { gap: spacing.md },
  apple: { width: '100%', height: 50 },
  legal: { ...type.caption, color: colors.textTertiary, textAlign: 'center' },
});
