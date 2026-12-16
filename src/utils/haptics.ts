import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export async function lightTap() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Haptics are optional on devices without a vibrator.
  }
}

export async function successTap() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Haptics are optional on devices without a vibrator.
  }
}
