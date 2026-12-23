import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { tick } from '@/lib/haptics';
import { colors, radius, spacing, type } from '@/lib/theme';
import { NativeIcon, type IconName } from './NativeIcon';

/** A group of rows on one rounded surface, like the iPhone's settings. */
export function ListSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title && (
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={styles.group}>
        <View style={styles.rows}>{children}</View>
      </View>
    </View>
  );
}

interface ListRowProps {
  title: string;
  /** One quiet line under the title: a row never has more than two. */
  subtitle?: string;
  icon?: IconName;
  iconColor?: string;
  /** What the icon says, for those who cannot see it. */
  iconLabel?: string;
  /** Replaces the icon, e.g. an avatar. */
  leading?: ReactNode;
  /** A short status on the right. */
  value?: string;
  /** Leads to another screen. */
  chevron?: boolean;
  /** One of a list of choices: the current one is checked. */
  selected?: boolean;
  danger?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Without it, the row only informs. */
  onPress?: () => void;
}

/** One row, tappable from edge to edge. */
export function ListRow({
  title,
  subtitle,
  icon,
  iconColor,
  iconLabel,
  leading,
  value,
  chevron = false,
  selected,
  danger = false,
  loading = false,
  disabled = false,
  onPress,
}: ListRowProps) {
  const isChoice = selected !== undefined;
  const ink = danger ? colors.danger : colors.text;
  const label = [title, subtitle, iconLabel, value].filter(Boolean).join(', ');
  const row = (
    <>
      {(leading || icon) && <View style={styles.leading}>{leading ?? (icon && <NativeIcon name={icon} size={22} color={iconColor ?? (danger ? colors.danger : colors.textSecondary)} />)}</View>}
      <View style={styles.content}>
        <View style={styles.texts}>
          <Text style={[styles.title, { color: ink }]}>{title}</Text>
          {!!subtitle && (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        {!!value && <Text style={styles.value}>{value}</Text>}
        {loading && <ActivityIndicator size="small" color={colors.textSecondary} />}
        {selected && <NativeIcon name="check" size={20} color={colors.gold} />}
        {chevron && <NativeIcon name="chevron" size={16} color={colors.textTertiary} />}
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={styles.row}>
        {row}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={isChoice ? 'radio' : 'button'}
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading, ...(isChoice ? { checked: selected } : {}) }}
      disabled={disabled || loading}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {row}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { ...type.subhead, color: colors.textTertiary, paddingHorizontal: spacing.lg },
  group: { backgroundColor: colors.group, borderRadius: radius.lg, overflow: 'hidden' },
  // Hides the first row's own line, so only the lines between rows show.
  rows: { marginTop: -StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', paddingLeft: spacing.lg },
  pressed: { backgroundColor: colors.control },
  disabled: { opacity: 0.4 },
  leading: { justifyContent: 'center', alignItems: 'center', minWidth: 24, marginRight: 14 },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    paddingVertical: 10,
    paddingRight: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  texts: { flex: 1 },
  title: type.body,
  subtitle: { ...type.subhead, color: colors.textTertiary },
  value: { ...type.subhead, color: colors.textTertiary },
});
