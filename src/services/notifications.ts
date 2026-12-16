import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { parseIsoDate } from '@/utils/dates';

const CHANNEL_ID = 'expiry-reminders';
let channelReady = false;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function ensureChannel() {
  if (channelReady || Platform.OS !== 'android') {
    return;
  }
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Expiry reminders',
    importance: AndroidImportance.DEFAULT,
  });
  channelReady = true;
}

export async function ensureNotificationPermission() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    await ensureChannel();
    return true;
  }
  const requested = await Notifications.requestPermissionsAsync();
  if (requested.granted) {
    await ensureChannel();
    return true;
  }
  return false;
}

/**
 * Schedules a one-time local notification for a pantry item's expiry date
 * at 09:00 local time. Cancels any previous reminder for the same item.
 * Past dates are skipped — never schedule reminders for elapsed dates.
 */
export async function syncExpiryReminder(item: { id: string; code: string; expiryDate: string | null; reminderEnabled: boolean }, title: string) {
  await Notifications.cancelScheduledNotificationAsync(item.id).catch(() => undefined);
  if (!item.reminderEnabled || !item.expiryDate) {
    return;
  }
  if (!parseIsoDate(item.expiryDate)) {
    return;
  }
  const [year, month, day] = item.expiryDate.split('-').map(Number);
  const triggerDate = new Date(year, month - 1, day, 9, 0, 0);
  if (triggerDate.getTime() <= Date.now()) {
    return;
  }
  const granted = await ensureNotificationPermission();
  if (!granted) {
    return;
  }
  await Notifications.scheduleNotificationAsync({
    identifier: item.id,
    content: {
      title,
      body: `${item.code} · ${item.expiryDate}`,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: triggerDate },
  }).catch(() => undefined);
}

export async function cancelExpiryReminder(id: string) {
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
}
