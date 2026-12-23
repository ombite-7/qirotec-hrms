jest.mock('@react-native-firebase/messaging', () => ({
  AuthorizationStatus: {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  },
  getMessaging: jest.fn(() => ({})),
  requestPermission: jest.fn(),
  getToken: jest.fn(),
  onTokenRefresh: jest.fn(),
}));

jest.mock('../src/services/api/apiClient', () => ({
  setUnauthorizedHandler: jest.fn(() => jest.fn()),
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    request: jest.fn(),
  },
}));

jest.mock('../src/services/api/authApi', () => ({
  login: jest.fn(),
  logout: jest.fn(),
  restoreSession: jest.fn(),
}));

jest.mock('../src/services/socket/socketService', () => ({
  socketService: {
    connect: jest.fn(),
    disconnect: jest.fn(),
  },
}));

jest.mock('../src/services/storage/tokenStorage', () => ({
  clearAuthSession: jest.fn(),
}));

import React from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import {
  AuthorizationStatus,
  getToken,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { apiClient, setUnauthorizedHandler } from '../src/services/api/apiClient';
import {
  logout as apiLogout,
  restoreSession as apiRestoreSession,
} from '../src/services/api/authApi';
import {
  registerDeviceTokenApi,
  unregisterDeviceTokenApi,
} from '../src/services/api/fcmApi';
import {
  ANDROID_NOTIFICATION_CHANNEL_ID,
  cleanupFcmListeners,
  ensureAndroidNotificationChannel,
  getFcmToken,
  requestNotificationPermission,
  subscribeFcmTokenRefresh,
} from '../src/services/notifications/fcmService';

const mockedApiClient = apiClient as jest.Mocked<typeof apiClient>;
const mockedRequestPermission = requestPermission as jest.Mock;
const mockedGetToken = getToken as jest.Mock;
const mockedOnTokenRefresh = onTokenRefresh as jest.Mock;
const mockedRestoreSession = apiRestoreSession as jest.Mock;
const mockedApiLogout = apiLogout as jest.Mock;
const mockedSetUnauthorized = setUnauthorizedHandler as jest.Mock;

const flushPromises = () =>
  new Promise<void>(resolve => setTimeout(() => resolve(), 0));

describe('FCM Service, API & AuthContext Lifecycle', () => {
  let originalPlatformOS: typeof Platform.OS;
  let originalPlatformVersion: typeof Platform.Version;

  beforeEach(() => {
    jest.clearAllMocks();
    originalPlatformOS = Platform.OS;
    originalPlatformVersion = Platform.Version;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    Object.defineProperty(Platform, 'Version', {
      value: 34,
      configurable: true,
    });
    jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    mockedRequestPermission.mockResolvedValue(AuthorizationStatus.AUTHORIZED);
    mockedGetToken.mockResolvedValue('fcm-tok-1');
    mockedOnTokenRefresh.mockReturnValue(jest.fn());
    mockedRestoreSession.mockResolvedValue(null);
    mockedApiLogout.mockResolvedValue({ message: 'Logged out' });
    mockedApiClient.post.mockResolvedValue({ message: 'ok' } as any);
    mockedApiClient.request.mockResolvedValue({
      message: 'ok',
      unregistered: true,
    } as any);
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: originalPlatformOS,
      configurable: true,
    });
    Object.defineProperty(Platform, 'Version', {
      value: originalPlatformVersion,
      configurable: true,
    });
    jest.restoreAllMocks();
  });

  test('fcmService handles Android 13+ permission denial, Firebase errors, and channel ID', async () => {
    expect(ensureAndroidNotificationChannel()).toBe(
      ANDROID_NOTIFICATION_CHANNEL_ID,
    );

    (PermissionsAndroid.request as jest.Mock).mockResolvedValueOnce(
      PermissionsAndroid.RESULTS.DENIED,
    );
    expect(await requestNotificationPermission()).toBe(false);
    expect(mockedRequestPermission).not.toHaveBeenCalled();

    (PermissionsAndroid.request as jest.Mock).mockResolvedValueOnce(
      PermissionsAndroid.RESULTS.GRANTED,
    );
    mockedRequestPermission.mockRejectedValueOnce(new Error('Firebase unavailable'));
    expect(await requestNotificationPermission()).toBe(false);

    mockedGetToken.mockRejectedValueOnce(new Error('Token error'));
    expect(await getFcmToken()).toBeNull();
  });

  test('fcmApi sends POST and DELETE /notifications/device-token with { token, platform }', async () => {
    await registerDeviceTokenApi('tok-abc', 'android', 'jwt-1');
    expect(mockedApiClient.post).toHaveBeenCalledWith(
      '/notifications/device-token',
      { token: 'tok-abc', platform: 'android' },
      { token: 'jwt-1', skipUnauthorizedHandler: true },
    );

    await unregisterDeviceTokenApi('tok-abc', 'jwt-1');
    expect(mockedApiClient.request).toHaveBeenCalledWith(
      '/notifications/device-token',
      {
        method: 'DELETE',
        body: { token: 'tok-abc' },
        token: 'jwt-1',
        skipUnauthorizedHandler: true,
      },
    );
  });

  test('subscribeFcmTokenRefresh and cleanupFcmListeners are idempotent', () => {
    const nativeUnsub = jest.fn();
    let refreshCb: ((t: string) => void) | undefined;
    mockedOnTokenRefresh.mockImplementation((_m, cb) => {
      refreshCb = cb;
      return nativeUnsub;
    });

    const onToken = jest.fn();
    const unsub = subscribeFcmTokenRefresh(onToken);
    refreshCb?.('new-tok');
    expect(onToken).toHaveBeenCalledWith('new-tok');

    cleanupFcmListeners([unsub, unsub, null, undefined]);
    refreshCb?.('after-unsub');
    expect(onToken).toHaveBeenCalledTimes(1);
    expect(nativeUnsub).toHaveBeenCalledTimes(1);
  });

  test('AuthContext registers on session restore, handles token refresh, deduplicates, and unregisters BEFORE apiLogout', async () => {
    let refreshCb: ((t: string) => void) | undefined;
    const unsubMock = jest.fn();
    mockedOnTokenRefresh.mockImplementation((_m, cb) => {
      refreshCb = cb;
      return unsubMock;
    });

    mockedRestoreSession.mockResolvedValueOnce({
      token: 'jwt-user-1',
      id: 'user-1',
      name: 'Om',
      email: 'om@example.com',
      role: 'employee',
    });

    const callOrder: string[] = [];
    mockedApiClient.request.mockImplementation(async () => {
      callOrder.push('unregister');
      return { message: 'ok', unregistered: true } as any;
    });
    mockedApiLogout.mockImplementation(async () => {
      callOrder.push('apiLogout');
      return { message: 'Logged out' };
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

    expect(mockedApiClient.post).toHaveBeenCalledTimes(1);
    expect(mockedApiClient.post).toHaveBeenCalledWith(
      '/notifications/device-token',
      { token: 'fcm-tok-1', platform: 'android' },
      { token: 'jwt-user-1', skipUnauthorizedHandler: true },
    );

    // Duplicate refreshed token is ignored; new refreshed token is registered
    await ReactTestRenderer.act(async () => {
      refreshCb?.('fcm-tok-1');
      await flushPromises();
    });
    expect(mockedApiClient.post).toHaveBeenCalledTimes(1);

    await ReactTestRenderer.act(async () => {
      refreshCb?.('fcm-tok-2');
      await flushPromises();
    });
    expect(mockedApiClient.post).toHaveBeenCalledTimes(2);
    expect(mockedApiClient.post).toHaveBeenLastCalledWith(
      '/notifications/device-token',
      { token: 'fcm-tok-2', platform: 'android' },
      { token: 'jwt-user-1', skipUnauthorizedHandler: true },
    );

    // Logout must unregister BEFORE calling apiLogout()
    await ReactTestRenderer.act(async () => {
      await authCtx.logout();
      await flushPromises();
    });
    expect(callOrder).toEqual(['unregister', 'apiLogout']);
    expect(unsubMock).toHaveBeenCalledTimes(1);
    expect(authCtx.session).toBeNull();
  });

  test('AuthContext handles login, account switching, FCM failure, and 401 expiry safely', async () => {
    let unauthorizedCb: (() => Promise<void>) | undefined;
    mockedSetUnauthorized.mockImplementation(cb => {
      unauthorizedCb = cb;
      return jest.fn();
    });
    mockedApiClient.post.mockRejectedValueOnce(new Error('FCM network error'));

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

    // Login succeeds even when FCM registration fails
    await ReactTestRenderer.act(async () => {
      authCtx.completeLogin({
        token: 'jwt-a',
        id: 'user-a',
        name: 'User A',
        email: 'a@example.com',
        role: 'employee',
        position: '',
      });
      await flushPromises();
    });
    expect(authCtx.session?.id).toBe('user-a');

    // Account switch to User B registers User B's token
    await ReactTestRenderer.act(async () => {
      authCtx.completeLogin({
        token: 'jwt-b',
        id: 'user-b',
        name: 'User B',
        email: 'b@example.com',
        role: 'hr',
        position: '',
      });
      await flushPromises();
    });
    expect(mockedApiClient.post).toHaveBeenLastCalledWith(
      '/notifications/device-token',
      { token: 'fcm-tok-1', platform: 'android' },
      { token: 'jwt-b', skipUnauthorizedHandler: true },
    );

    // 401 expiry does NOT call DELETE with expired JWT
    mockedApiClient.request.mockClear();
    await ReactTestRenderer.act(async () => {
      await unauthorizedCb?.();
      await flushPromises();
    });
    expect(mockedApiClient.request).not.toHaveBeenCalled();
    expect(authCtx.session).toBeNull();
  });
});
