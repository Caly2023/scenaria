import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import type { FlowWaiting } from '@shared/flowCaller';
import { colors, type } from '@/lib/theme';

function Dot({ delay }: { delay: number }) {
  const opacity = useSharedValue(0.3);
  useEffect(() => {
    opacity.value = withDelay(delay, withRepeat(withTiming(1, { duration: 500, reduceMotion: ReduceMotion.System }), -1, true));
  }, [delay, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.dot, style]} />;
}

/** The assistant is answering: three dots, and a line when the network delays the answer. */
export function AiWaiting({ waiting, label }: { waiting: FlowWaiting | null; label: string }) {
  const { t } = useTranslation();
  const line = waiting === 'offline' ? t('network.offlineWaiting') : waiting === 'reconnecting' ? t('network.reconnecting') : null;
  return (
    <View style={styles.row} accessible accessibilityRole="progressbar" accessibilityLabel={line ?? label} accessibilityLiveRegion="polite">
      <View style={styles.dots}>
        <Dot delay={0} />
        <Dot delay={150} />
        <Dot delay={300} />
      </View>
      {line && <Text style={styles.line}>{line}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 32 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.gold },
  line: { ...type.subhead, color: colors.textSecondary, flex: 1 },
});
