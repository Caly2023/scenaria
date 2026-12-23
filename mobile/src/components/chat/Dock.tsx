import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_WIDTH, colors, spacing } from '@/lib/theme';

/** Space under what is pinned, the phone's bottom bar included. */
const useDockPadding = () => Math.max(useSafeAreaInsets().bottom, spacing.md);

/** What the dock and the thread above it do not need to rise by when the keyboard opens: only 8 pt stay under the field. */
export const useDockOffset = () => useDockPadding() - spacing.sm;

/** Pinned under a conversation, above the keyboard: the message field, or what to do next. */
export function Dock({ children }: { children: ReactNode }) {
  const paddingBottom = useDockPadding();
  const offset = useDockOffset();
  return (
    <KeyboardStickyView offset={{ opened: offset }} style={[styles.dock, { paddingBottom }]}>
      <View style={styles.column}>{children}</View>
    </KeyboardStickyView>
  );
}

const styles = StyleSheet.create({
  dock: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, backgroundColor: colors.background },
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: spacing.md },
});
