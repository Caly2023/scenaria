import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { colors, radius, type } from '@/lib/theme';
import { NativeIcon } from '../NativeIcon';

interface ComposerProps {
  onSend: (text: string) => void;
  placeholder: string;
  /** The assistant is answering: sending waits. */
  busy?: boolean;
  /** Shown above the field (e.g. « Synthétiser »). */
  accessory?: ReactNode;
}

/**
 * The message field, pinned above the keyboard like ChatGPT's: it grows with
 * the text, and the send button lights up gold when there is something to send.
 * Offline, the message is still sent: it leaves when the network comes back.
 */
export function Composer({ onSend, placeholder, busy = false, accessory }: ComposerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState('');
  const canSend = value.trim().length > 0 && !busy;

  const send = () => {
    if (!canSend) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSend(value);
    setValue('');
  };

  return (
    <KeyboardStickyView offset={{ opened: insets.bottom - 8 }} style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      {accessory}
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
          onPress={send}
          style={({ pressed }) => [styles.send, { backgroundColor: canSend ? colors.gold : 'rgba(255,255,255,0.10)' }, pressed && { opacity: 0.7 }]}
        >
          <NativeIcon name="send" size={18} color={canSend ? '#000000' : colors.textTertiary} />
        </Pressable>
      </View>
    </KeyboardStickyView>
  );
}

const styles = StyleSheet.create({
  dock: { paddingHorizontal: 12, paddingTop: 8, backgroundColor: colors.background, gap: 8 },
  field: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.xl,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  input: { flex: 1, ...type.body, color: colors.text, maxHeight: 160, paddingTop: 8, paddingBottom: 8 },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
});
