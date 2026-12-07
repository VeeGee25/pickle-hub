import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { registerPushToken, unregisterPushToken } from '@/features/notifications/api';

const TOKEN_KEY = 'picklehub.push-token';

export type PushSupport = { supported: true; projectId: string } | { supported: false; reason: string };

/**
 * Push needs a development or store build on a physical device, plus an EAS project ID.
 * Expo Go (SDK 53+) can't receive remote push, so the app shows in-app notifications only.
 */
export function getPushSupport(): PushSupport {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return {
      supported: false,
      reason: "Push notifications aren't available in Expo Go. They work in the installed app.",
    };
  }
  if (!Device.isDevice) {
    return { supported: false, reason: 'Push notifications need a physical phone.' };
  }
  const projectId =
    (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) {
    return { supported: false, reason: 'Push notifications are not configured for this build yet.' };
  }
  return { supported: true, projectId };
}

// Loaded lazily so Expo Go never initialises the push module.
const loadNotifications = () => import('expo-notifications');

export type PushStatus = 'enabled' | 'denied' | 'undetermined' | 'unsupported';

export async function getPushStatus(): Promise<PushStatus> {
  if (!getPushSupport().supported) return 'unsupported';
  const Notifications = await loadNotifications();
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return 'enabled';
  return status === 'denied' ? 'denied' : 'undetermined';
}

/**
 * Registers this device for the signed-in user. With `prompt: false` it only
 * registers when permission was already granted (used silently at startup).
 */
export async function registerForPush({ prompt }: { prompt: boolean }): Promise<PushStatus> {
  const support = getPushSupport();
  if (!support.supported) return 'unsupported';
  const Notifications = await loadNotifications();

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Pickle Hub',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#C6F24E',
    });
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && prompt) ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return status === 'denied' ? 'denied' : 'undetermined';

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: support.projectId });
  await registerPushToken(token, Platform.OS === 'ios' ? 'ios' : 'android');
  await AsyncStorage.setItem(TOKEN_KEY, token);
  return 'enabled';
}

/** Called before sign-out so the next person on this phone doesn't get this user's alerts. */
export async function unregisterPushForThisDevice(): Promise<void> {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } finally {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

/** Opens the screen a tapped notification points to. Returns a cleanup function. */
export async function listenForNotificationTaps(onOpen: (href: string) => void): Promise<() => void> {
  if (!getPushSupport().supported) return () => {};
  const Notifications = await loadNotifications();
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  const open = (data: unknown) => {
    const href = (data as { href?: unknown } | undefined)?.href;
    if (typeof href === 'string' && href.startsWith('/')) onOpen(href);
  };
  const last = await Notifications.getLastNotificationResponseAsync();
  if (last) open(last.notification.request.content.data);
  const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
  return () => sub.remove();
}
