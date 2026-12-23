jest.mock('../src/services/api/employeeApi', () => {
  const actual = jest.requireActual('../src/services/api/employeeApi');
  const mock = jest.requireActual('../src/services/mockEmployeeService');
  return {
    ...actual,
    getEmployeeDashboardApi: (name?: string) => mock.getEmployeeDashboardMock(name),
    getEmployeeAttendanceByDateApi: (d: string) =>
      mock.getEmployeeAttendanceByDateMock(d),
    getEmployeeAttendanceRangeApi: (s: string, e: string) =>
      mock.getEmployeeAttendanceRangeMock(s, e),
    getEmployeeHolidaysRangeApi: (s: string, e: string) =>
      mock.getEmployeeHolidaysRangeMock(s, e),
    getEmployeeLeavesSummaryApi: async () => (await mock.getEmployeeLeavesMock()).leaves,
    getEmployeeTasksApi: () => mock.getEmployeeTasksMock(),
    getEmployeeProjectsApi: () => mock.getEmployeeProjectsMock(),
    getEmployeeTeamsApi: () => mock.getEmployeeTeamsMock(),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockEmployeeService');
  return {
    getNotificationsApi: () => mock.getNotificationsMock(),
    markNotificationReadApi: (id: string) => mock.markNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import { TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';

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

interface MockSocket {
  connected: boolean;
  auth: Record<string, unknown>;
  on: jest.Mock;
  off: jest.Mock;
  emit: jest.Mock;
  connect: jest.Mock;
  disconnect: jest.Mock;
  removeAllListeners: jest.Mock;
}

const mockSocket: MockSocket = {
  connected: false,
  auth: {},
  on: jest.fn(),
  off: jest.fn(),
  emit: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  removeAllListeners: jest.fn(),
};
const mockIo = jest.fn(() => mockSocket);

jest.mock('socket.io-client', () => ({
  io: (...args: unknown[]) => (mockIo as (...a: unknown[]) => unknown)(...args),
}));

jest.mock('../src/services/api/adminApi', () => {
  const actual = jest.requireActual('../src/services/api/adminApi');
  const mock = jest.requireActual('../src/services/mockAdminService');
  return {
    ...actual,
    getAdminDashboardSummaryApi: () => mock.getAdminDashboardSummaryMock(),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockAdminService');
  return {
    getNotificationsApi: () => mock.getAdminNotificationsMock(),
    markNotificationReadApi: (id: string) => mock.markAdminNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllAdminNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import { AuthProvider } from '../src/contexts/AuthContext';
import { AuthNavigator } from '../src/navigation/AuthNavigator';
import { apiClient } from '../src/services/api/apiClient';
import { socketService } from '../src/services/socket/socketService';
import { AUTH_KEYCHAIN_SERVICE } from '../src/services/storage/tokenStorage';
import { UserRole } from '../src/utils/roleRouting';

const flush = (ms = 60) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string =>
  node.children
    .map(child => (typeof child === 'string' ? child : extractText(child)))
    .join(' ');

const mockResponse = (status: number, body: unknown, statusText = 'OK'): Response =>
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

const safeAreaMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe('Phase 3B: Backend Authentication Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGenericPassword.mockResolvedValue(false);
    mockSetGenericPassword.mockResolvedValue({ service: AUTH_KEYCHAIN_SERVICE });
    mockResetGenericPassword.mockResolvedValue(true);
    mockSocket.connected = false;
    mockSocket.auth = {};
    socketService.disconnect();
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  test('authenticates admin via real login + profile endpoints, persists Keychain session, connects Socket.IO, and logs out cleanly', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(200, {
          token: 'admin-jwt-001',
          role: 'admin',
          name: 'Admin',
        }),
      )
      .mockResolvedValueOnce(
        mockResponse(200, {
          _id: '6b2a1b0735fdffd01b8d3118',
          name: 'Admin',
          email: 'admin@gmail.com',
          role: 'admin',
        }),
      )
      .mockResolvedValueOnce(mockResponse(200, { message: 'Logged out' }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider initialMetrics={safeAreaMetrics}>
            <AuthProvider>
              <AuthNavigator />
            </AuthProvider>
          </SafeAreaProvider>,
        );
        await flush(120);
      });

      const inputs = tree!.root.findAllByType(TextInput);
      const emailInput = inputs.find(i => i.props.placeholder === 'Email')!;
      const passwordInput = inputs.find(
        i => i.props.placeholder === 'Password',
      )!;
      const loginBtn = tree!.root.findByProps({ accessibilityLabel: 'LOGIN' });

      await ReactTestRenderer.act(async () => {
        emailInput.props.onChangeText('admin@gmail.com');
        passwordInput.props.onChangeText('Admin@123');
      });

      await ReactTestRenderer.act(async () => {
        loginBtn.props.onPress();
        await flush(2300);
      });
      await ReactTestRenderer.act(async () => {
        await flush(450);
      });

      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        expect.stringMatching(/\/api\/auth\/login$/),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            email: 'admin@gmail.com',
            password: 'Admin@123',
          }),
        }),
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        expect.stringMatching(/\/api\/auth\/profile$/),
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer admin-jwt-001',
          }),
        }),
      );
      expect(mockSetGenericPassword).toHaveBeenCalledWith(
        'admin@gmail.com',
        expect.stringContaining('6b2a1b0735fdffd01b8d3118'),
        expect.objectContaining({ service: AUTH_KEYCHAIN_SERVICE }),
      );
      expect(mockIo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ auth: { token: 'admin-jwt-001' } }),
      );

      // Should land on AdminDashboardScreen inside AdminNavigator
      expect(extractText(tree!.root)).toContain('Dashboard');
      expect(extractText(tree!.root)).toContain('Position Distribution');

      // Open account popup and sign out
      const avatarBtn = tree!.root.findByProps({
        testID: 'header-account-button',
      });
      await ReactTestRenderer.act(async () => {
        avatarBtn.props.onPress();
      });
      const matchingSignOutButtons = tree!.root
        .findAllByType(TouchableOpacity)
        .filter(btn => {
          const label = extractText(btn);
          return label.includes('Logout') || label.includes('Sign Out');
        });
      const signOutBtn = matchingSignOutButtons[matchingSignOutButtons.length - 1]!;
      expect(signOutBtn).toBeDefined();
      await ReactTestRenderer.act(async () => {
        signOutBtn.props.onPress();
        await flush(100);
      });

      expect(fetchMock).toHaveBeenNthCalledWith(
        3,
        expect.stringMatching(/\/api\/auth\/logout$/),
        expect.objectContaining({ method: 'POST' }),
      );
      expect(mockResetGenericPassword).toHaveBeenCalledWith({
        service: AUTH_KEYCHAIN_SERVICE,
      });
      expect(mockSocket.disconnect).toHaveBeenCalled();

      const backOnLogin = tree!.root.findByProps({ accessibilityLabel: 'LOGIN' });
      expect(backOnLogin).toBeDefined();
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  }, 15000);

  test('displays backend rejection on wrong password and meaningful error on network failure', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(400, { message: 'Invalid email or password' }, 'Bad Request'),
      )
      .mockRejectedValueOnce(new Error('Network request failed'));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider initialMetrics={safeAreaMetrics}>
            <AuthNavigator />
          </SafeAreaProvider>,
        );
        await flush(80);
      });

      const getInputs = () => {
        const inputs = tree!.root.findAllByType(TextInput);
        return {
          email: inputs.find(i => i.props.placeholder === 'Email')!,
          password: inputs.find(i => i.props.placeholder === 'Password')!,
          submit: tree!.root.findByProps({ accessibilityLabel: 'LOGIN' }),
        };
      };

      await ReactTestRenderer.act(async () => {
        const { email, password } = getInputs();
        email.props.onChangeText('admin@gmail.com');
        password.props.onChangeText('WrongPass');
      });
      await ReactTestRenderer.act(async () => {
        getInputs().submit.props.onPress();
        await flush(80);
      });

      expect(extractText(tree!.root)).toContain('Invalid email or password');
      expect(mockSetGenericPassword).not.toHaveBeenCalled();
      expect(mockIo).not.toHaveBeenCalled();

      await ReactTestRenderer.act(async () => {
        getInputs().submit.props.onPress();
        await flush(80);
      });

      expect(extractText(tree!.root)).toContain(
        'Unable to reach server. Check your connection and try again.',
      );
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  test('restores session on app restart and handles expired 401 session mid-flight', async () => {
    mockGetGenericPassword.mockResolvedValue({
      password: JSON.stringify({
        token: 'persisted-jwt',
        id: 'u-emp-01',
        name: 'Om Mehta',
        email: 'om@qirotech.local',
        role: 'employee',
        position: 'Frontend Developer',
      }),
    });

    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(200, {
          _id: 'u-emp-01',
          name: 'Om Mehta',
          email: 'om@qirotech.local',
          role: 'employee',
          position: 'Frontend Developer',
        }),
      )
      .mockResolvedValueOnce(
        mockResponse(401, { message: 'Token failed' }, 'Unauthorized'),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider initialMetrics={safeAreaMetrics}>
            <AuthNavigator />
          </SafeAreaProvider>,
        );
        await flush(150);
      });

      expect(mockIo).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ auth: { token: 'persisted-jwt' } }),
      );
      expect(extractText(tree!.root)).toContain('Present Days');

      // Simulate an authenticated request receiving HTTP 401
      await ReactTestRenderer.act(async () => {
        await expect(apiClient.get('/employee/dashboard')).rejects.toMatchObject({
          status: 401,
          code: 'UNAUTHORIZED',
        });
        await flush(80);
      });

      expect(mockResetGenericPassword).toHaveBeenCalledWith({
        service: AUTH_KEYCHAIN_SERVICE,
      });
      expect(mockSocket.disconnect).toHaveBeenCalled();
      expect(extractText(tree!.root)).toContain(
        'Your session has expired. Please sign in again.',
      );
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  test('clears invalid stored session when restoreSession fails 401 on launch', async () => {
    mockGetGenericPassword.mockResolvedValue({
      password: JSON.stringify({
        token: 'expired-jwt',
        id: 'u1',
        name: 'User',
        email: 'user@qirotech.local',
        role: 'employee',
        position: 'Frontend Developer',
      }),
    });
    globalThis.fetch = jest.fn(async () =>
      mockResponse(401, { message: 'Token failed' }, 'Unauthorized'),
    ) as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider initialMetrics={safeAreaMetrics}>
            <AuthNavigator />
          </SafeAreaProvider>,
        );
        await flush(80);
      });

      expect(mockResetGenericPassword).toHaveBeenCalledWith({
        service: AUTH_KEYCHAIN_SERVICE,
      });
      expect(tree!.root.findByProps({ accessibilityLabel: 'LOGIN' })).toBeDefined();
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  test.each<{
    role: UserRole;
    position: string;
    expectedText: string;
  }>([
    { role: 'admin', position: 'Admin', expectedText: 'Position Distribution' },
    { role: 'manager', position: 'Manager', expectedText: 'Work Logs' },
    { role: 'hr', position: 'HR', expectedText: 'HR Management Hub' },
    {
      role: 'team_lead',
      position: 'Team Lead',
      expectedText: 'Employee Attendance Analytics',
    },
    {
      role: 'tech_lead',
      position: 'Tech Lead',
      expectedText: 'Employee Attendance Analytics',
    },
    {
      role: 'employee',
      position: 'Frontend Developer',
      expectedText: 'Present Days',
    },
  ])(
    'routes restored $role session to the matching role navigator',
    async ({ role, position, expectedText }) => {
      mockGetGenericPassword.mockResolvedValue({
        password: JSON.stringify({
          token: `jwt-${role}`,
          id: `id-${role}`,
          name: `Test ${role}`,
          email: `${role}@qirotech.local`,
          role,
          position,
        }),
      });
      globalThis.fetch = jest.fn(async () =>
        mockResponse(200, {
          _id: `id-${role}`,
          name: `Test ${role}`,
          email: `${role}@qirotech.local`,
          role,
          position,
        }),
      ) as unknown as typeof fetch;

      let tree: ReactTestRenderer.ReactTestRenderer | undefined;
      try {
        await ReactTestRenderer.act(async () => {
          tree = ReactTestRenderer.create(
            <SafeAreaProvider initialMetrics={safeAreaMetrics}>
              <AuthNavigator />
            </SafeAreaProvider>,
          );
          await flush(150);
        });
        await ReactTestRenderer.act(async () => {
          await flush(550);
        });

        expect(extractText(tree!.root)).toContain(expectedText);
      } finally {
        await ReactTestRenderer.act(async () => {
          tree?.unmount();
        });
      }
    },
  );

  test('executes forgot-password and reset-password flows via backend endpoints', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(
        mockResponse(200, {
          message: 'OTP sent to your registered email successfully.',
        }),
      )
      .mockResolvedValueOnce(
        mockResponse(200, {
          message:
            'Password reset successfully. Please login with your new password.',
        }),
      );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider initialMetrics={safeAreaMetrics}>
            <AuthNavigator />
          </SafeAreaProvider>,
        );
        await flush(80);
      });

      const forgotLink = tree!.root.findByProps({ accessibilityRole: 'link' });
      await ReactTestRenderer.act(async () => {
        forgotLink.props.onPress();
      });

      const emailInput = tree!.root
        .findAllByType(TextInput)
        .find(i => i.props.placeholder === 'Registered Email')!;
      const sendOtpBtn = tree!.root.findByProps({
        accessibilityLabel: 'SEND OTP',
      });

      await ReactTestRenderer.act(async () => {
        emailInput.props.onChangeText('admin@gmail.com');
      });
      await ReactTestRenderer.act(async () => {
        sendOtpBtn.props.onPress();
        await flush(2150);
      });

      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        expect.stringMatching(/\/api\/auth\/forgot-password$/),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ email: 'admin@gmail.com' }),
        }),
      );

      const resetInputs = tree!.root.findAllByType(TextInput);
      const otpInput = resetInputs.find(
        i => i.props.placeholder === 'Enter 6-digit OTP',
      )!;
      const newPasswordInput = resetInputs.find(
        i => i.props.placeholder === '••••••••',
      )!;
      const resetBtn = tree!.root.findByProps({
        accessibilityLabel: 'Reset Password',
      });

      await ReactTestRenderer.act(async () => {
        otpInput.props.onChangeText('654321');
        newPasswordInput.props.onChangeText('NewAdmin@123');
      });
      await ReactTestRenderer.act(async () => {
        resetBtn.props.onPress();
        await flush(2150);
      });

      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        expect.stringMatching(/\/api\/auth\/reset-password$/),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            email: 'admin@gmail.com',
            otp: '654321',
            newPassword: 'NewAdmin@123',
          }),
        }),
      );

      expect(tree!.root.findByProps({ accessibilityLabel: 'LOGIN' })).toBeDefined();
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  }, 15000);
});
