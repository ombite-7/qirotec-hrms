import { EmployeeNotification } from '../mockEmployeeService';
import { apiClient } from './apiClient';
import { socketService } from '../socket/socketService';

interface BackendNotification {
  _id?: string;
  message?: string;
  readStatus?: boolean;
  timestamp?: string;
  role?: string;
  triggeredBy?: string;
  recipient?: string;
  relatedUser?: string;
  documentTypes?: string[];
}

export interface LiveEmployeeNotification extends EmployeeNotification {
  role?: string;
  recipient?: string;
  relatedUser?: string;
  documentTypes?: string[];
}

const MAX_SEEN_IDS = 200;
const seenNotificationIds = new Set<string>();
const incomingListeners = new Set<(notification: LiveEmployeeNotification) => void>();

const recordSeenId = (id: string): boolean => {
  if (!id) {
    return true;
  }
  if (seenNotificationIds.has(id)) {
    return false;
  }
  seenNotificationIds.add(id);
  if (seenNotificationIds.size > MAX_SEEN_IDS) {
    const oldest = seenNotificationIds.values().next().value;
    if (oldest) {
      seenNotificationIds.delete(oldest);
    }
  }
  return true;
};

/**
 * Emits an incoming live notification (from Socket.IO or foreground FCM) to all
 * active notification subscribers, deduplicating by notification `_id`.
 */
export const emitIncomingNotification = (
  notification: LiveEmployeeNotification,
): boolean => {
  if (!notification?._id || !recordSeenId(notification._id)) {
    return false;
  }
  incomingListeners.forEach(listener => {
    try {
      listener(notification);
    } catch {
      // Ignore subscriber errors
    }
  });
  return true;
};

export const resetNotificationDedupeForTests = (): void => {
  seenNotificationIds.clear();
};

const normalizeNotification = (
  raw: BackendNotification,
): LiveEmployeeNotification => ({
  _id: String(raw?._id || `notif-${Date.now()}-${Math.random()}`),
  message: String(raw?.message || 'New notification'),
  readStatus: Boolean(raw?.readStatus),
  timestamp: raw?.timestamp ? String(raw.timestamp) : new Date().toISOString(),
  role: raw?.role,
  recipient: raw?.recipient ? String(raw.recipient) : undefined,
  relatedUser: raw?.relatedUser ? String(raw.relatedUser) : undefined,
  documentTypes: Array.isArray(raw?.documentTypes)
    ? raw.documentTypes.map(String)
    : undefined,
});

/**
 * Fetches notifications visible to the authenticated user via `GET /api/notifications/:userId`.
 */
export const getNotificationsApi = async (
  userId: string,
): Promise<LiveEmployeeNotification[]> => {
  if (!userId) {
    return [];
  }
  const data = await apiClient.get<BackendNotification[]>(
    `/notifications/${encodeURIComponent(userId)}`,
  );
  return Array.isArray(data) ? data.map(normalizeNotification) : [];
};

/**
 * Marks a single notification read via `PUT /api/notifications/:id/read`.
 */
export const markNotificationReadApi = async (
  notificationId: string,
): Promise<LiveEmployeeNotification> => {
  const data = await apiClient.put<BackendNotification>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    {},
  );
  return normalizeNotification(data || { _id: notificationId, readStatus: true });
};

/**
 * Marks all accessible notifications read via `PUT /api/notifications/:userId/read-all`.
 */
export const markAllNotificationsReadApi = async (
  userId: string,
): Promise<{ message: string }> => {
  return apiClient.put<{ message: string }>(
    `/notifications/${encodeURIComponent(userId)}/read-all`,
    {},
  );
};

/**
 * Subscribes to live Socket.IO `new-notification` events and deduplicated
 * foreground FCM notifications without registering duplicate handlers.
 */
export const subscribeNewNotifications = (
  onNotification: (notification: LiveEmployeeNotification) => void,
): (() => void) => {
  incomingListeners.add(onNotification);
  const unsubSocket = socketService.on<BackendNotification>(
    'new-notification',
    payload => {
      if (!payload) {
        return;
      }
      emitIncomingNotification(normalizeNotification(payload));
    },
  );
  return () => {
    incomingListeners.delete(onNotification);
    unsubSocket();
  };
};
