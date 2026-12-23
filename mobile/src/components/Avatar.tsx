import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '@/lib/theme';

/** The user's photo, or the first letter of their name. */
export function Avatar({ name, photo, size = 32 }: { name: string; photo?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (photo && !failed) return <Image source={{ uri: photo }} style={round} onError={() => setFailed(true)} accessible={false} />;
  return (
    <View style={[styles.initial, round]}>
      <Text style={[styles.letter, { fontSize: size * 0.44 }]} allowFontScaling={false}>
        {(name.trim()[0] ?? '·').toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  initial: { backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' },
  letter: { color: colors.gold, fontWeight: '700' },
});
