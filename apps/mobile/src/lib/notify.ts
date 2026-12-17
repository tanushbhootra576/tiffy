import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Local-only notifications for order and pickup updates. Expo push tokens are
 * deliberately not registered here: the demo has no push server, so every
 * notification is a local notification triggered by this device.
 */
export async function notifyLocal(title: string, body: string): Promise<void> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Orders & pickup',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    let granted = (await Notifications.getPermissionsAsync()).granted;
    if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: null });
  } catch {
    // Notifications are a nice-to-have; simulators without a notification
    // service should never break checkout or the pass screen.
  }
}
