import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { MAX_WIDTH, colors, spacing, type } from '@/lib/theme';
import { Button } from './Button';

/** Margins of a scrolling page: clear of the system bars, a readable width on a tablet. */
export function usePageStyle(): ViewStyle {
  const insets = useSafeAreaInsets();
  // The iPhone adds the bottom bar's height by itself (contentInsetAdjustmentBehavior).
  const bottom = Platform.OS === 'ios' ? 0 : insets.bottom;
  return { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: spacing.lg, paddingBottom: bottom + spacing.xl, gap: spacing.xl };
}

/** What scrolls in a page, or in the settings sheet: the background is theirs. */
export function Page({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={styles.page} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={usePageStyle()}>
      {children}
    </ScrollView>
  );
}

/** A calm spinner, which only shows when the wait is long enough to be noticed. */
export function Loading() {
  const { t } = useTranslation();
  return (
    <Animated.View entering={FadeIn.delay(400)} style={styles.center} accessible accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
      <ActivityIndicator color={colors.textSecondary} />
    </Animated.View>
  );
}

/** Nothing to show: why, in one sentence, and the way out if there is one. */
export function Message({ text, action, onAction }: { text: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.text}>{text}</Text>
      {action && onAction && (
        <View>
          <Button variant="secondary" label={action} onPress={onAction} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  text: { ...type.body, color: colors.textSecondary, textAlign: 'center' },
});
