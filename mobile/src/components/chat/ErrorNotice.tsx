import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, radius, spacing, type } from '@/lib/theme';
import { Button } from '../Button';

/** A real error, said plainly, with a way out. */
export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      <Text style={styles.text} accessibilityRole="alert" accessibilityLiveRegion="polite">
        {message}
      </Text>
      {onRetry && <Button size="sm" variant="secondary" label={t('common.retry')} onPress={onRetry} />}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: 'rgba(255,107,107,0.10)', borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  text: { ...type.subhead, color: colors.dangerText },
});
