import { PermissionsAndroid, Platform } from 'react-native';
import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
  setBackgroundMessageHandler,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import type { LiveEmployeeNotification } from '../api/notificationsApi';

export const ANDROID_NOTIFICATION_CHANNEL_ID = 'qirotec_hrms_default';

/**
 * Ensures the default high-importance Android notification channel identifier
 * matches the native channel created in MainApplication.kt.
 */
export const ensureAndroidNotificationChannel = (): string =>
  ANDROID_NOTIFICATION_CHANNEL_ID;

/**
 * Safely parses an FCM RemoteMessage into a LiveEmployeeNotification.
 * Never trusts or returns arbitrary route names from the payload.
 */
export const parseNotificationFromRemoteMessage = (
  remoteMessage: RemoteMessage | null | undefined,
): LiveEmployeeNotification | null => {
  if (!remoteMessage || typeof remoteMessage !== 'object') {
    return null;
  }

  const data =
    remoteMessage.data && typeof remoteMessage.data === 'object'
      ? remoteMessage.data
      : {};
  const notif =
    remoteMessage.notification && typeof remoteMessage.notification === 'object'
      ? remoteMessage.notification
      : {};

  const notificationId =
    typeof data.notificationId === 'string' ? data.notificationId.trim() : '';
  const body =
    typeof notif.body === 'string' && notif.body.trim()
      ? notif.body.trim()
      : typeof data.message === 'string' && data.message.trim()
        ? data.message.trim()
        : '';

  if (!notificationId && !body) {
    return null;
  }

  const documentTypes =
    typeof data.documentTypes === 'string' && data.documentTypes.trim()
      ? data.documentTypes
          .split(',')
          .map((s: string) => s.trim())
          .filter(Boolean)
      : undefined;

  return {
    _id: notificationId || `fcm-${remoteMessage.messageId || Date.now()}`,
    message: body || 'New notification',
    readStatus: false,
    timestamp:
      typeof data.timestamp === 'string' && data.timestamp.trim()
        ? data.timestamp.trim()
        : new Date().toISOString(),
    role: typeof data.role === 'string' && data.role.trim() ? data.role.trim() : undefined,
    recipient:
      typeof data.recipient === 'string' && data.recipient.trim()
        ? data.recipient.trim()
        : undefined,
    relatedUser:
      typeof data.relatedUser === 'string' && data.relatedUser.trim()
        ? data.relatedUser.trim()
        : undefined,
    documentTypes,
  };
};

/**
 * Requests notification permission for Android 13+ (API 33+) and Firebase Messaging.
 * Returns `false` gracefully on denial or if Firebase is unavailable.
 */
export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      const result = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (result !== PermissionsAndroid.RESULTS.GRANTED) {
        return false;
      }
    }

    const status = await requestPermission(getMessaging());
    return (
      status === AuthorizationStatus.AUTHORIZED ||
      status === AuthorizationStatus.PROVISIONAL
    );
  } catch {
    return false;
  }
};

/**
 * Retrieves the current device FCM registration token, or `null` if unavailable.
 */
export const getFcmToken = async (): Promise<string | null> => {
  try {
    const token = await getToken(getMessaging());
    const clean = typeof token === 'string' ? token.trim() : '';
    return clean || null;
  } catch {
    return null;
  }
};

/**
 * Subscribes to FCM token refresh events and returns an idempotent unsubscribe callback.
 */
export const subscribeFcmTokenRefresh = (
  onToken: (token: string) => void | Promise<void>,
): (() => void) => {
  let active = true;
  try {
    const unsubscribe = onTokenRefresh(getMessaging(), nextToken => {
      if (!active) {
        return;
      }
      const clean = typeof nextToken === 'string' ? nextToken.trim() : '';
      if (clean) {
        Promise.resolve(onToken(clean)).catch(() => undefined);
      }
    });

    return () => {
      if (!active) {
        return;
      }
      active = false;
      try {
        unsubscribe();
      } catch {
        // Ignore Firebase listener cleanup errors
      }
    };
  } catch {
    return () => {
      active = false;
    };
  }
};

/**
 * Registers the headless FCM background message handler (must be called in index.js).
 */
export const registerFcmBackgroundHandler = (): void => {
  try {
    setBackgroundMessageHandler(getMessaging(), async remoteMessage => {
      parseNotificationFromRemoteMessage(remoteMessage);
    });
  } catch {
    // Ignore when Firebase is unavailable (e.g. unsupported test environments)
  }
};

/**
 * Subscribes to foreground FCM messages and returns an idempotent unsubscribe callback.
 */
export const subscribeForegroundFcmMessages = (
  onNotification: (notification: LiveEmployeeNotification) => void,
): (() => void) => {
  let active = true;
  try {
    const unsubscribe = onMessage(getMessaging(), remoteMessage => {
      if (!active) {
        return;
      }
      const parsed = parseNotificationFromRemoteMessage(remoteMessage);
      if (parsed) {
        onNotification(parsed);
      }
    });
    return () => {
      if (!active) {
        return;
      }
      active = false;
      try {
        unsubscribe();
      } catch {
        // Ignore cleanup errors
      }
    };
  } catch {
    return () => {
      active = false;
    };
  }
};

/**
 * Subscribes to notification taps when the app is opened from background state.
 */
export const subscribeNotificationOpenedApp = (
  onNotification: (notification: LiveEmployeeNotification) => void,
): (() => void) => {
  let active = true;
  try {
    const unsubscribe = onNotificationOpenedApp(
      getMessaging(),
      remoteMessage => {
        if (!active) {
          return;
        }
        const parsed = parseNotificationFromRemoteMessage(remoteMessage);
        if (parsed) {
          onNotification(parsed);
        }
      },
    );
    return () => {
      if (!active) {
        return;
      }
      active = false;
      try {
        unsubscribe();
      } catch {
        // Ignore cleanup errors
      }
    };
  } catch {
    return () => {
      active = false;
    };
  }
};

/**
 * Reads the initial notification that launched the app from a terminated state.
 */
export const getInitialTapNotification =
  async (): Promise<LiveEmployeeNotification | null> => {
    try {
      const remoteMessage = await getInitialNotification(getMessaging());
      return parseNotificationFromRemoteMessage(remoteMessage);
    } catch {
      return null;
    }
  };

/**
 * Safely invokes and clears any active FCM listener unsubscribe callbacks.
 */
export const cleanupFcmListeners = (
  unsubscribes: Array<(() => void) | null | undefined>,
): void => {
  unsubscribes.forEach(unsub => {
    if (typeof unsub === 'function') {
      try {
        unsub();
      } catch {
        // Ignore cleanup errors
      }
    }
  });
};
