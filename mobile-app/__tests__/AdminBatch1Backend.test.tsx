import React from 'react';
import { TouchableOpacity } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

const mockGetGenericPassword = jest.fn();

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  setGenericPassword: jest.fn(async () => ({
    service: 'com.qirotechrmsmobile.auth',
  })),
  getGenericPassword: (...args: unknown[]) => mockGetGenericPassword(...args),
  resetGenericPassword: jest.fn(async () => true),
}));

const socketListeners = new Map<string, Set<(...args: any[]) => void>>();

interface MockSocket {
  connected: boolean;
  auth: Record<string, unknown>;
  on: jest.Mock<MockSocket, [string, (...args: any[]) => void]>;
  off: jest.Mock<MockSocket, [string, (...args: any[]) => void]>;
  emit: jest.Mock;
  connect: jest.Mock;
  disconnect: jest.Mock;
  removeAllListeners: jest.Mock;
}

const mockSocket: MockSocket = {
  connected: true,
  auth: {},
  on: jest.fn((event: string, cb: (...args: any[]) => void): MockSocket => {
    if (!socketListeners.has(event)) {
      socketListeners.set(event, new Set());
    }
    socketListeners.get(event)?.add(cb);
    return mockSocket;
  }),
  off: jest.fn((event: string, cb: (...args: any[]) => void): MockSocket => {
    socketListeners.get(event)?.delete(cb);
    return mockSocket;
  }),
  emit: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  removeAllListeners: jest.fn(() => {
    socketListeners.clear();
  }),
};

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => mockSocket),
}));

import { AdminNavigator } from '../src/navigation/AdminNavigator';
import { AdminAttendanceScreen } from '../src/screens/admin/AdminAttendanceScreen';
import { AdminDashboardScreen } from '../src/screens/admin/AdminDashboardScreen';
import { AdminEmployeeManagementScreen } from '../src/screens/admin/AdminEmployeeManagementScreen';
import {
  createAdminManagedUserApi,
  deleteAdminManagedUserApi,
  getAdminAttendanceByDateApi,
  getAdminDashboardSummaryApi,
  getAdminManagedUsersApi,
  getAdminPresenceReportApi,
  getAdminUserFullViewApi,
  updateAdminManagedUserApi,
} from '../src/services/api/adminApi';
import {
  getNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  subscribeNewNotifications,
} from '../src/services/api/notificationsApi';
import { AuthSession } from '../src/services/mockAuthService';
import { socketService } from '../src/services/socket/socketService';
import { getTodayISTKey } from '../src/utils/dateUtils';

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

const adminSession: AuthSession = {
  token: 'admin-jwt-token',
  id: '6b2a1b0735fdffd01b8d3118',
  name: 'Admin',
  email: 'admin@gmail.com',
  role: 'admin',
  position: 'Admin',
};

const backendUsersFixture = [
  {
    _id: 'u-mgr-1',
    name: 'Sanjay Kapoor',
    email: 'sanjay@qirotech.com',
    employeeId: 'QTI002',
    phone: '9820010002',
    role: 'manager',
    position: 'Manager',
    salaryPaymentStatus: 'Paid',
    salary: 1800000,
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2025-01-10T00:00:00.000Z',
  },
  {
    _id: 'u-tl-1',
    name: 'Aarav Mehta',
    email: 'aarav@qirotech.com',
    employeeId: 'QTI003',
    phone: '9820010003',
    role: 'team_lead',
    position: 'Team Lead',
    department: 'Technical',
    salaryPaymentStatus: 'Paid',
    salary: 1200000,
    pfEnabled: true,
    isActive: true,
    reportingManager: 'u-mgr-1',
  },
  {
    _id: 'u-tech-1',
    name: 'Kunal Joshi',
    email: 'kunal@qirotech.com',
    employeeId: 'QTI004',
    phone: '9820010004',
    role: 'tech_lead',
    position: 'Tech Lead',
    department: 'Technical',
    salaryPaymentStatus: 'Paid',
    salary: 1500000,
    pfEnabled: true,
    isActive: true,
  },
  {
    _id: 'u-ba-1',
    name: 'Meera Iyer',
    email: 'meera@qirotech.com',
    employeeId: 'QTI005',
    phone: '9820010005',
    role: 'employee',
    position: 'BA',
    department: 'Sales',
    salaryPaymentStatus: 'Paid',
    salary: 600000,
    pfEnabled: true,
    isActive: true,
  },
  {
    _id: 'u-sales-1',
    name: 'Karan Joshi',
    email: 'karan@qirotech.com',
    employeeId: 'QTI006',
    phone: '9820010006',
    role: 'employee',
    position: 'Sales Executive',
    department: 'Sales',
    salaryPaymentStatus: 'Unpaid',
    pfEnabled: false,
    isActive: true,
  },
];

describe('Phase 4 Admin Batch 1 — Real Backend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    socketListeners.clear();
    mockGetGenericPassword.mockResolvedValue({
      password: JSON.stringify(adminSession),
    });
    socketService.disconnect();
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  test('Notifications API fetches, marks read/all-read, deduplicates Socket.IO events, and cleans up listener', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith(`/notifications/${adminSession.id}`) && init?.method === 'GET') {
        return mockResponse(200, [
          {
            _id: 'n-1',
            message: 'Meera Iyer submitted passportPhoto for profile verification',
            readStatus: false,
            timestamp: '2026-12-22T08:00:00.000Z',
            relatedUser: 'u-ba-1',
            documentTypes: ['passportPhoto'],
          },
        ]);
      }
      if (url.endsWith('/notifications/n-1/read') && init?.method === 'PUT') {
        return mockResponse(200, { _id: 'n-1', readStatus: true });
      }
      if (url.endsWith(`/notifications/${adminSession.id}/read-all`) && init?.method === 'PUT') {
        return mockResponse(200, { message: 'All notifications marked as read' });
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, backendUsersFixture);
      }
      if (url.endsWith('/admin/verification/employees')) {
        return mockResponse(200, [{ _id: 'u-ba-1', profileVerified: false }]);
      }
      if (url.endsWith('/admin/leave/all')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/projects')) {
        return mockResponse(200, []);
      }
      if (url.includes('/admin/attendance/by-date')) {
        return mockResponse(200, []);
      }
      return mockResponse(404, { message: 'Not found' }, 'Not Found');
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const list = await getNotificationsApi(adminSession.id);
    expect(list).toHaveLength(1);
    expect(list[0].relatedUser).toBe('u-ba-1');

    const singleRead = await markNotificationReadApi('n-1');
    expect(singleRead.readStatus).toBe(true);

    const allRead = await markAllNotificationsReadApi(adminSession.id);
    expect(allRead.message).toContain('marked as read');

    const received: string[] = [];
    socketService.connect(adminSession.token);
    const unsubscribe = subscribeNewNotifications(n => received.push(n._id));
    expect(socketListeners.get('new-notification')?.size).toBe(1);

    socketListeners.get('new-notification')?.forEach(cb =>
      cb({ _id: 'n-live-1', message: 'Live leave applied', readStatus: false }),
    );
    expect(received).toEqual(['n-live-1']);

    unsubscribe();
    expect(socketListeners.get('new-notification')?.size).toBe(0);

    // Mount AdminNavigator and verify live socket arrival increments notifications without duplicates
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <AdminNavigator session={adminSession} onLogout={jest.fn()} />,
        );
        await flush(120);
      });

      await ReactTestRenderer.act(async () => {
        socketListeners.get('new-notification')?.forEach(cb => {
          cb({ _id: 'n-live-2', message: 'Attendance check-in alert', readStatus: false });
          cb({ _id: 'n-live-2', message: 'Attendance check-in alert', readStatus: false });
        });
        await flush(60);
      });

      const allNotifTab = tree!.root.findByProps({
        accessibilityLabel: 'Notifications',
      });
      expect(extractText(allNotifTab)).toContain('2');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
      expect(socketListeners.get('new-notification')?.size ?? 0).toBe(0);
    }
  });

  test('Admin Dashboard API aggregates 5 backend endpoints and handles error + retry UI', async () => {
    const todayKey = getTodayISTKey();
    let shouldFail = true;

    const fetchMock = jest.fn(async (url: string) => {
      if (shouldFail) {
        return mockResponse(500, { message: 'Dashboard backend unavailable' }, 'Error');
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, backendUsersFixture);
      }
      if (url.endsWith('/admin/verification/employees')) {
        return mockResponse(200, [
          { _id: 'u-ba-1', profileVerified: false },
          { _id: 'u-tl-1', profileVerified: true },
        ]);
      }
      if (url.endsWith('/admin/leave/all')) {
        return mockResponse(200, [
          {
            _id: 'lv-1',
            user: { _id: 'u-ba-1', name: 'Meera Iyer', role: 'employee' },
            leaveType: 'Casual',
            fromDate: `${todayKey}T00:00:00.000Z`,
            toDate: `${todayKey}T00:00:00.000Z`,
            status: 'Approved',
          },
          {
            _id: 'lv-2',
            user: { _id: 'u-sales-1', name: 'Karan Joshi', role: 'employee' },
            leaveType: 'Sick',
            fromDate: `${todayKey}T00:00:00.000Z`,
            toDate: `${todayKey}T00:00:00.000Z`,
            status: 'Pending',
          },
        ]);
      }
      if (url.endsWith('/admin/projects')) {
        return mockResponse(200, [
          { _id: 'p-1', name: 'Mobile App', status: 'In Progress' },
          { _id: 'p-2', name: 'Payroll v2', status: 'Completed' },
        ]);
      }
      if (url.includes(`/admin/attendance/by-date?date=${todayKey}`)) {
        return mockResponse(200, [
          { user: { _id: 'u-tl-1', name: 'Aarav Mehta', role: 'team_lead' }, status: 'Present', checkIn: `${todayKey}T04:15:00.000Z` },
          { user: { _id: 'u-tech-1', name: 'Kunal Joshi', role: 'tech_lead' }, status: 'Over-time', checkIn: `${todayKey}T05:00:00.000Z` },
          { user: { _id: 'u-ba-1', name: 'Meera Iyer', role: 'employee' }, status: 'Leave', checkIn: null },
        ]);
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <AdminDashboardScreen
            userName="Admin"
            onNavigateTab={jest.fn()}
            onShowToast={jest.fn()}
          />,
        );
        await flush(120);
      });

      expect(extractText(tree!.root)).toContain('Dashboard backend unavailable');

      shouldFail = false;
      const retryBtn = tree!.root.findByProps({ testID: 'admin-dashboard-retry' });
      await ReactTestRenderer.act(async () => {
        retryBtn.props.onPress();
        await flush(150);
      });

      const text = extractText(tree!.root);
      expect(text).toContain('Good');
      expect(text).toContain('Project Summary');
      expect(text).toContain('Position Distribution');
      expect(text).toContain('Meera Iyer');

      const summary = await getAdminDashboardSummaryApi();
      expect(summary.totalManagers).toBe(1);
      expect(summary.totalTeamLeads).toBe(1);
      expect(summary.totalTechLeads).toBe(1);
      expect(summary.totalBA).toBe(1);
      expect(summary.totalSalesExecutives).toBe(1);
      expect(summary.todaysPresent).toBe(2);
      expect(summary.todayLeaveCount).toBe(1);
      expect(summary.totalProjects).toBe(2);
      expect(summary.pendingProfiles).toBe(1);
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  test('Employee Management API supports list, full view, create/update/delete payloads and screen validation', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/management/users') && init?.method === 'GET') {
        return mockResponse(200, backendUsersFixture);
      }
      if (url.endsWith('/admin/management/reporting-authorities')) {
        return mockResponse(200, [
          { _id: 'u-mgr-1', name: 'Sanjay Kapoor', role: 'manager', position: 'Manager' },
        ]);
      }
      if (url.endsWith('/admin/management/users') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        return mockResponse(201, {
          _id: 'u-new-1',
          ...body,
          employeeId: 'QTI007',
        });
      }
      if (url.endsWith('/admin/management/users/u-new-1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        return mockResponse(200, {
          _id: 'u-new-1',
          ...body,
          employeeId: 'QTI007',
        });
      }
      if (url.endsWith('/admin/management/users/u-new-1') && init?.method === 'DELETE') {
        return mockResponse(200, { message: 'User deleted' });
      }
      if (url.endsWith('/admin/users/u-tl-1/view')) {
        return mockResponse(200, {
          user: {
            ...backendUsersFixture[1],
            reportingManager: { _id: 'u-mgr-1', name: 'Sanjay Kapoor', role: 'manager' },
          },
          attendance: [{ _id: 'a1' }],
          leaves: [{ _id: 'l1' }],
          salaries: [],
        });
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const users = await getAdminManagedUsersApi();
    expect(users.find(u => u._id === 'u-tl-1')?.reportingManager?.name).toBe('Sanjay Kapoor');

    const created = await createAdminManagedUserApi({
      name: 'Riya Patel',
      email: 'Riya@Qirotech.com',
      password: 'Password@123',
      phone: '9876543210',
      role: 'employee',
      position: 'Frontend Developer',
      department: 'Technical',
      salaryPaymentStatus: 'Paid',
      salary: 750000,
      reportingManagerId: 'u-tl-1',
      administrativeReportingId: 'u-mgr-1',
      technicalReportingId: 'u-tech-1',
    });
    expect(created.employeeId).toBe('QTI007');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/management\/users$/),
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"reportingManager":"u-tl-1"'),
      }),
    );

    await updateAdminManagedUserApi('u-new-1', {
      name: 'Riya Patel',
      email: 'riya@qirotech.com',
      phone: '9876543210',
      role: 'employee',
      position: 'SDE1',
      department: 'Technical',
      salaryPaymentStatus: 'Paid',
      salary: 850000,
    });
    await deleteAdminManagedUserApi('u-new-1');
    const view = await getAdminUserFullViewApi('u-tl-1');
    expect(view.attendanceCount).toBe(1);
    expect(view.leavesCount).toBe(1);

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <AdminEmployeeManagementScreen onShowToast={jest.fn()} />,
        );
        await flush(120);
      });

      // Open details modal and verify /view enrichment
      const tlCard = tree!.root.findByProps({ testID: 'admin-emp-card-u-tl-1' });
      await ReactTestRenderer.act(async () => {
        tlCard.props.onPress();
        await flush(100);
      });
      expect(extractText(tree!.root)).toContain('Attendance Logs');
      expect(extractText(tree!.root)).toContain('Sanjay Kapoor');

      // Open Add User modal and test backend-required validation (mobile & password)
      const addBtn = tree!.root.findByProps({ testID: 'admin-emp-add-btn' });
      await ReactTestRenderer.act(async () => {
        addBtn.props.onPress();
      });
      const nameInput = tree!.root.findByProps({ testID: 'admin-emp-input-name' });
      const emailInput = tree!.root.findByProps({ testID: 'admin-emp-input-email' });
      await ReactTestRenderer.act(async () => {
        nameInput.props.onChangeText('Test User');
        emailInput.props.onChangeText('test@qirotech.com');
      });
      const saveBtn = tree!.root
        .findAllByType(TouchableOpacity)
        .find(b => extractText(b).includes('Create User'))!;
      await ReactTestRenderer.act(async () => {
        saveBtn.props.onPress();
      });
      expect(extractText(tree!.root)).toContain('Mobile number is required.');

      const phoneInput = tree!.root.findByProps({ testID: 'admin-emp-input-phone' });
      await ReactTestRenderer.act(async () => {
        phoneInput.props.onChangeText('9876500000');
      });
      await ReactTestRenderer.act(async () => {
        saveBtn.props.onPress();
      });
      expect(extractText(tree!.root)).toContain('Password is required for a new user.');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  test('Attendance Roster enriches user fields and Presence Report sends both startDate & endDate', async () => {
    let failMode = false;
    const fetchMock = jest.fn(async (url: string) => {
      if (failMode) {
        return mockResponse(503, { message: 'Attendance service down' }, 'Error');
      }
      if (url.includes('/admin/attendance/by-date')) {
        return mockResponse(200, [
          {
            user: { _id: 'u-tl-1', name: 'Aarav Mehta', role: 'team_lead' },
            date: '2026-12-22',
            status: 'Present',
            checkIn: '2026-12-22T04:10:00.000Z',
            total_break_minutes: 15,
            total_working_minutes: 420,
          },
          {
            user: { _id: 'u-ba-1', name: 'Meera Iyer', role: 'employee' },
            date: '2026-12-22',
            status: 'Absent',
            checkIn: null,
            total_break_minutes: 0,
            total_working_minutes: 0,
          },
        ]);
      }
      if (url.includes('/admin/attendance/presence-report')) {
        return mockResponse(200, [
          {
            user: { _id: 'u-tl-1', name: 'Aarav Mehta', role: 'team_lead', salary: 1200000 },
            totalRequiredMinutes: 900,
            totalCompletedMinutes: 870,
            totalMissedMinutes: 30,
            totalAbsentMinutes: 0,
            salaryDeduction: '133.33',
            daysCount: 2,
          },
          {
            user: { _id: 'u-ba-1', name: 'Meera Iyer', role: 'employee', salary: 600000 },
            totalRequiredMinutes: 900,
            totalCompletedMinutes: 0,
            totalMissedMinutes: 900,
            totalAbsentMinutes: 900,
            salaryDeduction: '2222.22',
            daysCount: 2,
          },
        ]);
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, backendUsersFixture);
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const roster = await getAdminAttendanceByDateApi('2026-12-22');
    expect(roster[0].user.employeeId).toBe('QTI003');
    expect(roster[0].user.department).toBe('Technical');
    expect(roster[0].user.position).toBe('Team Lead');

    const report = await getAdminPresenceReportApi('2026-12-21', '2026-12-22');
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/attendance\/presence-report\?startDate=2026-12-21&endDate=2026-12-22$/),
      expect.any(Object),
    );
    expect(report.totalHeadcount).toBe(2);
    expect(report.presentCount).toBe(1);
    expect(report.absentCount).toBe(1);
    expect(report.totalSalaryDeduction).toBe(2355.55);
    expect(report.employeeBreakdown[0].department).toBe('Technical');

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      failMode = true;
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <AdminAttendanceScreen onShowToast={jest.fn()} />,
        );
        await flush(120);
      });
      expect(extractText(tree!.root)).toContain('Attendance service down');

      failMode = false;
      const retryBtn = tree!.root.findByProps({ testID: 'admin-att-retry' });
      await ReactTestRenderer.act(async () => {
        retryBtn.props.onPress();
        await flush(150);
      });

      expect(extractText(tree!.root)).toContain('QTI003');
      expect(extractText(tree!.root)).toContain('Technical');

      const reportModeBtn = tree!.root.findByProps({
        testID: 'admin-att-mode-report',
      });
      await ReactTestRenderer.act(async () => {
        reportModeBtn.props.onPress();
      });

      const reportText = extractText(tree!.root);
      expect(reportText).toContain('Start Date');
      expect(reportText).toContain('End Date');
      expect(reportText).toContain('Employee Hours & Deductions');
      expect(reportText).toContain('133.33');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });
});
