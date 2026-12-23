import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { tick } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { NativeIcon, type IconName } from './NativeIcon';

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}

/** An icon-only button, 44 pt tap target, a light tick on press. */
export function IconButton({ icon, label, onPress, color = colors.text, size = 22, style }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={() => {
        tick();
        onPress();
      }}
      style={({ pressed }) => [styles.button, style, pressed && styles.pressed]}
    >
      <NativeIcon name={icon} size={size} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  pressed: { opacity: 0.55 },
});
