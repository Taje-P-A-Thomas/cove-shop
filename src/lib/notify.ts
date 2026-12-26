import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/** Order-status notifications. The demo moves an order one stage every few seconds, so all updates are scheduled up front. */

export const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

let granted: Promise<boolean> | null = null;
function ensure() {
  if (!supported) return Promise.resolve(false);
  if (!granted) {
    granted = (async () => {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('orders', {
          name: 'Order updates',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
      const cur = await Notifications.getPermissionsAsync();
      return cur.granted || (await Notifications.requestPermissionsAsync()).granted;
    })().catch(() => false);
  }
  return granted;
}

export async function scheduleOrderNotes(orderNumber: string, stageLabels: string[], stageSeconds: number) {
  if (!(await ensure())) return [] as string[];
  const ids: string[] = [];
  for (let i = 1; i < stageLabels.length; i++) {
    try {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Order ${orderNumber}: ${stageLabels[i]}`,
            body: i === stageLabels.length - 1 ? 'Enjoy your things! Tap to rate them.' : 'Tap to see where it is.',
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: stageSeconds * i,
            channelId: 'orders',
          },
        }),
      );
    } catch {
      // never block an order on a notification
    }
  }
  return ids;
}

export async function cancelNotes(ids: string[]) {
  if (!supported) return;
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}
