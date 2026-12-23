import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { tick } from '@/lib/haptics';
import { colors, radius, spacing, type } from '@/lib/theme';
import { NativeIcon } from '../NativeIcon';
import { Dock } from './Dock';

/** What the server takes in one message, about fifty pages (src/services/ai/server/contracts.ts). */
const MAX_LENGTH = 100_000;

interface ComposerProps {
  onSend: (text: string) => void;
  placeholder: string;
  /** The assistant is answering: sending waits. */
  busy?: boolean;
  /** Shown above the field (e.g. « Préparer la fiche projet »). */
  accessory?: ReactNode;
}

/**
 * The message field, pinned above the keyboard like ChatGPT's: it grows with
 * the text, and the send button lights up when there is something to send.
 * Offline, the message is still sent: it leaves when the network comes back.
 */
export function Composer({ onSend, placeholder, busy = false, accessory }: ComposerProps) {
  const { t } = useTranslation();
  const [value, setValue] = useState('');
  const isTooLong = value.length > MAX_LENGTH;
  const canSend = value.trim().length > 0 && !busy && !isTooLong;

  const send = () => {
    tick();
    onSend(value);
    setValue('');
  };

  return (
    <Dock>
      {accessory}
      {isTooLong && (
        <Text style={styles.tooLong} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('common.tooLong')}
        </Text>
      )}
      <View style={styles.field}>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          multiline
          style={styles.input}
          selectionColor={colors.gold}
          accessibilityLabel={placeholder}
          submitBehavior="newline"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.send')}
          accessibilityState={{ disabled: !canSend, busy }}
          disabled={!canSend}
          hitSlop={6}
          onPress={send}
          style={({ pressed }) => [styles.send, canSend && styles.ready, pressed && styles.pressed]}
        >
          <NativeIcon name="send" size={20} color={canSend ? colors.textInverse : colors.textTertiary} />
        </Pressable>
      </View>
    </Dock>
  );
}

const styles = StyleSheet.create({
  tooLong: { ...type.subhead, color: colors.dangerText, paddingHorizontal: spacing.lg },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.xl,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 6,
  },
  input: { flex: 1, ...type.body, color: colors.text, maxHeight: 168, paddingTop: 8, paddingBottom: 8 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.control },
  ready: { backgroundColor: '#FFFFFF' },
  pressed: { opacity: 0.7 },
});
