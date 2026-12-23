import { StyleSheet, Text, View } from 'react-native';
import { Button, Host } from '@expo/ui';
import { useTranslation } from 'react-i18next';
import { radius, type } from '@/lib/theme';

/** A real error, said plainly, with a way out. */
export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>{message}</Text>
      {onRetry && (
        <Host matchContents>
          <Button variant="text" label={t('common.retry')} onPress={onRetry} />
        </Host>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: 'rgba(255,107,107,0.10)', borderRadius: radius.lg, padding: 14, gap: 6, alignItems: 'flex-start' },
  text: { ...type.subhead, color: '#FFB4B4' },
});
