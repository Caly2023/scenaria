import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { toPlainText } from '@/lib/markdown';
import { colors } from '@/lib/theme';
import { IconButton } from '../IconButton';

/** Copies an answer, without its Markdown marks. The icon turns into a check for a moment. */
export function CopyButton({ content }: { content: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    if (!(await Clipboard.setStringAsync(toPlainText(content)))) return;
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(t('common.copied'));
  };

  return <IconButton icon={copied ? 'check' : 'copy'} size={18} color={colors.textTertiary} label={t('common.copy')} onPress={() => void copy()} style={styles.button} />;
}

const styles = StyleSheet.create({
  // The icon lines up with the text above it, its touch area does not.
  button: { alignItems: 'flex-start', marginTop: -8, marginBottom: -12 },
});
