jest.mock('@react-native-firebase/messaging', () => ({
  AuthorizationStatus: {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  },
  getMessaging: jest.fn(() => ({})),
  requestPermission: jest.fn(async () => 1),
  getToken: jest.fn(async () => 'fcm-tok-1'),
  onTokenRefresh: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  getInitialNotification: jest.fn(async () => null),
  setBackgroundMessageHandler: jest.fn(),
}));

jest.mock('../src/services/api/apiClient', () => ({
  setUnauthorizedHandler: jest.fn(() => jest.fn()),
  apiClient: {
    get: jest.fn(),
    post: jest.fn(async () => ({ message: 'ok' })),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    request: jest.fn(async () => ({ message: 'ok', unregistered: true })),
  },
}));

jest.mock('../src/services/api/authApi', () => ({
  login: jest.fn(),
  logout: jest.fn(async () => ({ message: 'Logged out' })),
  restoreSession: jest.fn(async () => null),
}));

jest.mock('../src/services/socket/socketService', () => {
  const listeners = new Map<string, Set<(payload: any) => void>>();
  return {
    socketService: {
      connect: jest.fn(),
      disconnect: jest.fn(),
      on: jest.fn((event: string, cb: (payload: any) => void) => {
        if (!listeners.has(event)) {
          listeners.set(event, new Set());
        }
        listeners.get(event)!.add(cb);
        return () => listeners.get(event)?.delete(cb);
      }),
      __emitForTest: (event: string, payload: any) => {
        listeners.get(event)?.forEach(cb => cb(payload));
      },
    },
  };
});

jest.mock('../src/services/storage/tokenStorage', () => ({
  clearAuthSession: jest.fn(),
}));

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  getInitialNotification,
  onMessage,
  onNotificationOpenedApp,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { usePendingPushNavigation } from '../src/hooks/usePendingPushNavigation';
import {
  resetNotificationDedupeForTests,
  subscribeNewNotifications,
} from '../src/services/api/notificationsApi';
import {
  parseNotificationFromRemoteMessage,
  registerFcmBackgroundHandler,
} from '../src/services/notifications/fcmService';
import { socketService } from '../src/services/socket/socketService';

const mockedOnMessage = onMessage as jest.Mock;
const mockedOnOpened = onNotificationOpenedApp as jest.Mock;
const mockedGetInitial = getInitialNotification as jest.Mock;
const mockedSetBgHandler = setBackgroundMessageHandler as jest.Mock;

const flushPromises = () =>
  new Promise<void>(resolve => setTimeout(() => resolve(), 0));

describe('FCM Notification Receiving, Deduplication & Navigation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetNotificationDedupeForTests();
    mockedOnMessage.mockReturnValue(jest.fn());
    mockedOnOpened.mockReturnValue(jest.fn());
    mockedGetInitial.mockResolvedValue(null);
  });

  test('parseNotificationFromRemoteMessage rejects malformed payloads and ignores untrusted route fields', () => {
    expect(parseNotificationFromRemoteMessage(null)).toBeNull();
    expect(parseNotificationFromRemoteMessage({} as any)).toBeNull();

    const parsed = parseNotificationFromRemoteMessage({
      messageId: 'm-1',
      notification: { title: 'Qirotec HRMS', body: 'Leave approved' },
      data: {
        notificationId: 'notif-100',
        role: 'employee',
        recipient: 'emp-1',
        relatedUser: 'emp-1',
        documentTypes: 'panCard,aadharFront',
        route: 'SecretAdminHackScreen',
      },
    } as any);

    expect(parsed).toMatchObject({
      _id: 'notif-100',
      message: 'Leave approved',
      role: 'employee',
      recipient: 'emp-1',
      relatedUser: 'emp-1',
      documentTypes: ['panCard', 'aadharFront'],
    });
    expect((parsed as any).route).toBeUndefined();
  });

  test('registerFcmBackgroundHandler registers headless background handler safely', async () => {
    let bgHandler: ((msg: any) => Promise<void>) | undefined;
    mockedSetBgHandler.mockImplementation((_m, fn) => {
      bgHandler = fn;
    });

    registerFcmBackgroundHandler();
    expect(mockedSetBgHandler).toHaveBeenCalledTimes(1);

    await expect(
      bgHandler?.({
        notification: { body: 'Background alert' },
        data: { notificationId: 'bg-1' },
      }),
    ).resolves.toBeUndefined();
  });

  test('foreground FCM and Socket.IO deduplicate identical notification IDs without suppressing distinct ones', async () => {
    let fgCb: ((msg: any) => void) | undefined;
    mockedOnMessage.mockImplementation((_m, cb) => {
      fgCb = cb;
      return jest.fn();
    });

    const received: string[] = [];
    const unsubNotif = subscribeNewNotifications(n => {
      received.push(n._id);
    });

    let authCtx!: ReturnType<typeof useAuth>;
    const Probe = () => {
      authCtx = useAuth();
      return null;
    };

    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AuthProvider>
          <Probe />
        </AuthProvider>,
      );
      await flushPromises();
    });

    await ReactTestRenderer.act(async () => {
      authCtx.completeLogin({
        token: 'jwt-emp',
        id: 'emp-1',
        name: 'Om',
        email: 'om@example.com',
        role: 'employee',
        position: '',
      });
      await flushPromises();
    });

    // Socket delivers notif-1 first, then foreground FCM delivers same notif-1 -> only once
    await ReactTestRenderer.act(async () => {
      (socketService as any).__emitForTest('new-notification', {
        _id: 'notif-1',
        message: 'Task assigned',
        role: 'employee',
      });
      fgCb?.({
        notification: { body: 'Task assigned' },
        data: { notificationId: 'notif-1', role: 'employee' },
      });
      // Distinct notif-2 via FCM -> delivered
      fgCb?.({
        notification: { body: 'Holiday updated' },
        data: { notificationId: 'notif-2', role: 'employee' },
      });
      await flushPromises();
    });

    expect(received).toEqual(['notif-1', 'notif-2']);
    unsubNotif();
  });

  test('terminated-state tap waits for auth readiness, navigates once, and blocks cross-user taps', async () => {
    mockedGetInitial.mockResolvedValueOnce({
      notification: { body: 'New document uploaded for verification' },
      data: {
        notificationId: 'notif-term-1',
        role: 'admin',
        recipient: 'admin-1',
        relatedUser: 'emp-99',
        documentTypes: 'panCard',
      },
    });

    let openedCb: ((msg: any) => void) | undefined;
    mockedOnOpened.mockImplementation((_m, cb) => {
      openedCb = cb;
      return jest.fn();
    });

    const onNavigate = jest.fn();
    let authCtx!: ReturnType<typeof useAuth>;

    const RoleNavigatorStub = () => {
      const { session } = useAuth();
      usePendingPushNavigation(session!.id, onNavigate);
      return null;
    };

    const Harness = () => {
      authCtx = useAuth();
      return authCtx.session ? <RoleNavigatorStub /> : null;
    };

    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(
        <AuthProvider>
          <Harness />
        </AuthProvider>,
      );
      await flushPromises();
    });

    // Not authenticated yet -> must not navigate
    expect(onNavigate).not.toHaveBeenCalled();

    // Authenticate as admin-1 -> pending tap fires once
    await ReactTestRenderer.act(async () => {
      authCtx.completeLogin({
        token: 'jwt-admin',
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@example.com',
        role: 'admin',
        position: '',
      });
      await flushPromises();
    });

    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: 'notif-term-1',
        relatedUser: 'emp-99',
        documentTypes: ['panCard'],
      }),
    );

    // Duplicate tap with same ID is ignored
    await ReactTestRenderer.act(async () => {
      openedCb?.({
        notification: { body: 'New document uploaded for verification' },
        data: { notificationId: 'notif-term-1', recipient: 'admin-1' },
      });
      await flushPromises();
    });
    expect(onNavigate).toHaveBeenCalledTimes(1);

    // Background tap intended for another user is discarded without navigating
    await ReactTestRenderer.act(async () => {
      openedCb?.({
        notification: { body: 'Private HR message' },
        data: { notificationId: 'notif-other-user', recipient: 'hr-99' },
      });
      await flushPromises();
    });
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
