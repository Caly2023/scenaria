import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/** A light tick under the finger, the same on every tap of the app. */
export function tick(): void {
  // Android's haptic engine gives a tick (and follows the phone's settings); its vibrator, only a buzz.
  const feedback = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click) : Haptics.selectionAsync();
  feedback.catch(() => undefined);
}
