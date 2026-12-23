import { Platform } from 'react-native';

const mockSetGenericPassword = jest.fn();
const mockGetGenericPassword = jest.fn();
const mockResetGenericPassword = jest.fn();

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  setGenericPassword: (...args: unknown[]) => mockSetGenericPassword(...args),
  getGenericPassword: (...args: unknown[]) => mockGetGenericPassword(...args),
  resetGenericPassword: (...args: unknown[]) =>
    mockResetGenericPassword(...args),
}));

interface MockSocketInstance {
  connected: boolean;
  auth: Record<string, unknown>;
  on: jest.Mock<MockSocketInstance, [string, (...args: any[]) => void]>;
  off: jest.Mock<MockSocketInstance, [string, (...args: any[]) => void]>;
  emit: jest.Mock;
  connect: jest.Mock;
  disconnect: jest.Mock;
  removeAllListeners: jest.Mock;
}

const mockSocketListeners = new Map<string, Set<(...args: any[]) => void>>();
const mockSocketInstance: MockSocketInstance = {
  connected: false,
  auth: {} as Record<string, unknown>,
  on: jest.fn((event: string, cb: (...args: any[]) => void): MockSocketInstance => {
    if (!mockSocketListeners.has(event)) {
      mockSocketListeners.set(event, new Set());
    }
    mockSocketListeners.get(event)?.add(cb);
    return mockSocketInstance;
  }),
  off: jest.fn((event: string, cb: (...args: any[]) => void): MockSocketInstance => {
    mockSocketListeners.get(event)?.delete(cb);
    return mockSocketInstance;
  }),
  emit: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  removeAllListeners: jest.fn(() => {
    mockSocketListeners.clear();
  }),
};

const mockIo = jest.fn(() => mockSocketInstance);

jest.mock('socket.io-client', () => ({
  io: (...args: unknown[]) => (mockIo as (...a: unknown[]) => unknown)(...args),
}));

import {
  deriveSocketOrigin,
  DEV_ANDROID_API_BASE_URL,
  DEV_IOS_API_BASE_URL,
  getApiBaseUrl,
  getSocketBaseUrl,
} from '../src/config/env';
import {
  AUTH_KEYCHAIN_SERVICE,
  clearAuthSession,
  getAuthSession,
  getAuthToken,
  saveAuthSession,
  StoredAuthSession,
} from '../src/services/storage/tokenStorage';
import {
  apiClient,
  setUnauthorizedHandler,
} from '../src/services/api/apiClient';
import {
  forgotPassword,
  login,
  logout,
  resetPassword,
  restoreSession,
} from '../src/services/api/authApi';
import { socketService } from '../src/services/socket/socketService';

const triggerSocketEvent = (event: string, ...args: unknown[]) => {
  mockSocketListeners.get(event)?.forEach(cb => cb(...args));
};

const mockFetchResponse = (
  status: number,
  body: unknown,
  statusText = 'OK',
): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    statusText,
    text: async () =>
      body === undefined || body === null
        ? ''
        : typeof body === 'string'
        ? body
        : JSON.stringify(body),
  }) as unknown as Response;

describe('Phase 3A: API Integration Foundation', () => {
  const originalFetch = globalThis.fetch;
  const originalPlatformOs = Platform.OS;
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  beforeEach(() => {
    jest.clearAllMocks();
    mockSocketListeners.clear();
    mockSocketInstance.connected = false;
    mockSocketInstance.auth = {};
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'android',
    });
    setUnauthorizedHandler(null);
    socketService.disconnect();
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatformOs,
    });
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
  });

  describe('env configuration', () => {
    it('resolves Android emulator development API URL and Socket.IO origin', () => {
      Object.defineProperty(Platform, 'OS', {
        configurable: true,
        value: 'android',
      });
      expect(getApiBaseUrl()).toBe(DEV_ANDROID_API_BASE_URL);
      expect(getSocketBaseUrl()).toBe('http://10.0.2.2:5000');
    });

    it('resolves iOS dev API URL and derives Socket.IO origin from arbitrary URLs', () => {
      Object.defineProperty(Platform, 'OS', {
        configurable: true,
        value: 'ios',
      });
      expect(getApiBaseUrl()).toBe(DEV_IOS_API_BASE_URL);
      expect(deriveSocketOrigin('http://10.0.2.2:5000/api/')).toBe(
        'http://10.0.2.2:5000',
      );
      expect(deriveSocketOrigin('https://hrms.qirotec.com/api')).toBe(
        'https://hrms.qirotec.com',
      );
    });

    it('throws in non-dev runtime because production URL is intentionally unconfigured', () => {
      (globalThis as { __DEV__?: boolean }).__DEV__ = false;
      expect(() => getApiBaseUrl()).toThrow(/Production API URL is not configured/);
    });
  });

  describe('tokenStorage', () => {
    const sampleSession: StoredAuthSession = {
      token: 'jwt-token-sample',
      id: '507f1f77bcf86cd799439011',
      name: 'Om Mehta',
      email: 'om@qirotech.local',
      role: 'employee',
      position: 'Frontend Developer',
    };

    it('saves, retrieves, and clears JWT session in Keychain', async () => {
      mockSetGenericPassword.mockResolvedValue({
        service: AUTH_KEYCHAIN_SERVICE,
        storage: 'AES_GCM',
      });
      await saveAuthSession(sampleSession);

      expect(mockSetGenericPassword).toHaveBeenCalledWith(
        sampleSession.email,
        JSON.stringify(sampleSession),
        expect.objectContaining({ service: AUTH_KEYCHAIN_SERVICE }),
      );

      mockGetGenericPassword.mockResolvedValue({
        service: AUTH_KEYCHAIN_SERVICE,
        username: sampleSession.email,
        password: JSON.stringify(sampleSession),
      });
      expect(await getAuthSession()).toEqual(sampleSession);
      expect(await getAuthToken()).toBe(sampleSession.token);

      mockResetGenericPassword.mockResolvedValue(true);
      await clearAuthSession();
      expect(mockResetGenericPassword).toHaveBeenCalledWith({
        service: AUTH_KEYCHAIN_SERVICE,
      });
    });

    it('returns null safely when Keychain is empty or contains invalid JSON', async () => {
      mockGetGenericPassword.mockResolvedValue(false);
      expect(await getAuthSession()).toBeNull();

      mockGetGenericPassword.mockResolvedValue({ password: '{broken-json' });
      expect(await getAuthSession()).toBeNull();
    });
  });

  describe('apiClient', () => {
    it('injects Bearer token, builds query strings, and handles JSON payloads', async () => {
      mockGetGenericPassword.mockResolvedValue({
        password: JSON.stringify({
          token: 'stored-jwt',
          id: 'u1',
          email: 'u1@qirotech.local',
        }),
      });
      const fetchMock = jest.fn(async () =>
        mockFetchResponse(200, { ok: true }),
      );
      globalThis.fetch = fetchMock;

      const res = await apiClient.get<{ ok: boolean }>('/employee/tasks', {
        query: { status: 'Pending', empty: '' },
      });

      expect(res).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledWith(
        'http://10.0.2.2:5000/api/employee/tasks?status=Pending',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Accept: 'application/json',
            Authorization: 'Bearer stored-jwt',
          }),
        }),
      );
    });

    it('preserves FormData boundary by omitting Content-Type header', async () => {
      mockGetGenericPassword.mockResolvedValue(false);
      const fetchMock = jest.fn<Promise<Response>, [string, RequestInit?]>(
        async () =>
          mockFetchResponse(200, { message: 'Profile updated successfully' }),
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const form = new FormData();
      form.append('phone', '9999999999');

      await apiClient.put('/employee/profile', form, { token: 'jwt-123' });

      const [, init] = fetchMock.mock.calls[0];
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers['Content-Type']).toBeUndefined();
      expect(headers.Authorization).toBe('Bearer jwt-123');
      expect(init?.body).toBe(form);
    });

    it('triggers global 401 handler and throws normalized ApiError', async () => {
      mockGetGenericPassword.mockResolvedValue(false);
      const onUnauthorized = jest.fn();
      setUnauthorizedHandler(onUnauthorized);

      globalThis.fetch = jest.fn(async () =>
        mockFetchResponse(401, { message: 'Token failed' }, 'Unauthorized'),
      );

      await expect(
        apiClient.get('/employee/dashboard', { token: 'expired-jwt' }),
      ).rejects.toMatchObject({
        name: 'ApiError',
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Token failed',
      });
      expect(onUnauthorized).toHaveBeenCalledTimes(1);
    });

    it('normalizes request timeouts into ApiError with TIMEOUT code', async () => {
      jest.useFakeTimers();
      mockGetGenericPassword.mockResolvedValue(false);

      globalThis.fetch = jest.fn(
        (_url: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new Error('Aborted'));
            });
          }),
      );

      const caughtErrorPromise = apiClient
        .get('/health', {
          skipAuth: true,
          timeoutMs: 100,
        })
        .catch(err => err);

      await jest.advanceTimersByTimeAsync(150);
      const caughtError = await caughtErrorPromise;
      expect(caughtError).toMatchObject({
        name: 'ApiError',
        status: 408,
        code: 'TIMEOUT',
      });
      jest.useRealTimers();
    });
  });

  describe('authApi', () => {
    it('logs in via /auth/login and hydrates id/email via /auth/profile', async () => {
      mockSetGenericPassword.mockResolvedValue({ service: AUTH_KEYCHAIN_SERVICE });
      const fetchMock = jest
        .fn()
        .mockResolvedValueOnce(
          mockFetchResponse(200, {
            token: 'fresh-jwt',
            role: 'tech_lead',
            position: 'Tech Lead',
            name: 'Kunal Joshi',
          }),
        )
        .mockResolvedValueOnce(
          mockFetchResponse(200, {
            _id: '507f1f77bcf86cd799439022',
            name: 'Kunal Joshi',
            email: 'kunal@qirotech.local',
            role: 'tech_lead',
            position: 'Tech Lead',
            employeeId: 'QTI004',
          }),
        );
      globalThis.fetch = fetchMock;

      const session = await login(' kunal@qirotech.local ', 'secret123');

      expect(session).toMatchObject({
        token: 'fresh-jwt',
        id: '507f1f77bcf86cd799439022',
        email: 'kunal@qirotech.local',
        role: 'tech_lead',
        position: 'Tech Lead',
        employeeId: 'QTI004',
      });
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        'http://10.0.2.2:5000/api/auth/login',
        expect.objectContaining({ method: 'POST' }),
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        'http://10.0.2.2:5000/api/auth/profile',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer fresh-jwt',
          }),
        }),
      );
      expect(mockSetGenericPassword).toHaveBeenCalledTimes(1);
    });

    it('restores valid session and clears Keychain on 401 during restoreSession', async () => {
      mockGetGenericPassword.mockResolvedValue({
        password: JSON.stringify({
          token: 'stale-jwt',
          id: 'u1',
          name: 'Old',
          email: 'old@qirotech.local',
          role: 'employee',
          position: 'Frontend Developer',
        }),
      });
      mockResetGenericPassword.mockResolvedValue(true);

      globalThis.fetch = jest.fn(async () =>
        mockFetchResponse(401, { message: 'Token failed' }, 'Unauthorized'),
      );

      const restored = await restoreSession();
      expect(restored).toBeNull();
      expect(mockResetGenericPassword).toHaveBeenCalledTimes(1);
    });

    it('handles forgotPassword, resetPassword, and logout contracts', async () => {
      mockResetGenericPassword.mockResolvedValue(true);
      globalThis.fetch = jest
        .fn()
        .mockResolvedValueOnce(
          mockFetchResponse(200, { message: 'OTP sent to your registered email successfully.' }),
        )
        .mockResolvedValueOnce(
          mockFetchResponse(200, { message: 'Password reset successfully.' }),
        )
        .mockRejectedValueOnce(new Error('Offline'));

      const forgotRes = await forgotPassword('user@qirotech.local');
      expect(forgotRes.message).toContain('OTP sent');

      const resetRes = await resetPassword('user@qirotech.local', '123456', 'newpass123');
      expect(resetRes.message).toContain('Password reset');

      const logoutRes = await logout();
      expect(logoutRes).toEqual({ message: 'Logged out' });
      expect(mockResetGenericPassword).toHaveBeenCalledTimes(1);
    });
  });

  describe('socketService', () => {
    it('connects with JWT auth, re-registers on reconnect, routes errors, and disconnects cleanly', () => {
      const errorHandler = jest.fn();
      const notificationHandler = jest.fn();
      const offError = socketService.onError(errorHandler);
      const offNotif = socketService.on('new-notification', notificationHandler);

      socketService.connect('socket-jwt-1');

      expect(mockIo).toHaveBeenCalledWith(
        'http://10.0.2.2:5000',
        expect.objectContaining({
          auth: { token: 'socket-jwt-1' },
          transports: ['websocket', 'polling'],
          reconnection: true,
        }),
      );

      mockSocketInstance.connected = true;
      triggerSocketEvent('connect');
      expect(mockSocketInstance.emit).toHaveBeenCalledWith('register', {
        token: 'socket-jwt-1',
      });
      expect(socketService.isConnected()).toBe(true);

      triggerSocketEvent('new-notification', { _id: 'n1', message: 'Hello' });
      expect(notificationHandler).toHaveBeenCalledWith({
        _id: 'n1',
        message: 'Hello',
      });

      triggerSocketEvent('registration-error', {
        message: 'Authentication required',
      });
      expect(errorHandler).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Authentication required' }),
      );

      offError();
      offNotif();
      socketService.disconnect();
      expect(mockSocketInstance.removeAllListeners).toHaveBeenCalledTimes(1);
      expect(mockSocketInstance.disconnect).toHaveBeenCalledTimes(1);
      expect(socketService.getSocket()).toBeNull();
    });
  });
});
