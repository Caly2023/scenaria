import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { tick } from '@/lib/haptics';
import { colors, radius, spacing, type } from '@/lib/theme';
import { NativeIcon, type IconName } from './NativeIcon';

type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'plain';

interface ButtonProps {
  label: string;
  onPress: () => void;
  /** Same looks as the website: white for the main action, gold for what the assistant offers. */
  variant?: Variant;
  /** lg: the main action of a screen. sm: a pill, as wide as its label. */
  size?: 'lg' | 'md' | 'sm';
  icon?: IconName;
  /** Shows a spinner and blocks the button. */
  loading?: boolean;
  disabled?: boolean;
}

const LOOKS: Record<Variant, { fill: string; ink: string }> = {
  primary: { fill: '#FFFFFF', ink: colors.textInverse },
  secondary: { fill: colors.control, ink: colors.text },
  accent: { fill: colors.goldSoft, ink: colors.gold },
  danger: { fill: colors.control, ink: colors.danger },
  plain: { fill: 'transparent', ink: colors.textSecondary },
};

/** The one button of the app. Its label follows the phone's text size, and wraps rather than being cut. */
export function Button({ label, onPress, variant = 'primary', size = 'md', icon, loading = false, disabled = false }: ButtonProps) {
  const { fill, ink } = LOOKS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      hitSlop={size === 'sm' ? 4 : 0}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.button, styles[size], { backgroundColor: fill }, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {loading ? <ActivityIndicator size="small" color={ink} /> : icon && <NativeIcon name={icon} size={18} color={ink} />}
      <Text style={[styles.label, size === 'lg' ? type.body : type.subhead, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  lg: { minHeight: 52, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  md: { minHeight: 44, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  sm: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6, alignSelf: 'flex-start', maxWidth: '100%' },
  label: { fontWeight: '600', flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
