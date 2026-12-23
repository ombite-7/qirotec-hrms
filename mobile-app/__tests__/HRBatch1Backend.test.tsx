jest.mock('../src/services/api/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('../src/services/api/notificationsApi', () => ({
  getNotificationsApi: jest.fn(async () => []),
  markNotificationReadApi: jest.fn(async () => undefined),
  markAllNotificationsReadApi: jest.fn(async () => undefined),
  subscribeNewNotifications: jest.fn(() => () => {}),
}));

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { HR_DRAWER_ITEMS } from '../src/components/hr/HRDrawer';
import { HRNavigator } from '../src/navigation/HRNavigator';
import { HRAttendanceScreen } from '../src/screens/hr/HRAttendanceScreen';
import { HRDashboardScreen } from '../src/screens/hr/HRDashboardScreen';
import { HREmployeeManagementScreen } from '../src/screens/hr/HREmployeeManagementScreen';
import { HRManageAttendanceScreen } from '../src/screens/hr/HRManageAttendanceScreen';
import { HRWorkLogsScreen } from '../src/screens/hr/HRWorkLogsScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  buildHRPresenceReportFromRows,
  createHRManagedUserApi,
  deleteHRManagedUserApi,
  getHRAttendanceByDateApi,
  getHRDashboardSummaryApi,
  getHRManagedUsersApi,
  getHROrgAttendanceApi,
  getHRReportingAuthoritiesApi,
  getHRWorkLogsApi,
  hrCheckInApi,
  hrCheckOutApi,
  hrEndBreakApi,
  hrStartBreakApi,
  updateHRManagedUserApi,
} from '../src/services/api/hrApi';
import { AuthSession } from '../src/services/mockAuthService';

const mockedApi = apiClient as jest.Mocked<typeof apiClient>;

const flushPromises = () =>
  new Promise<void>(resolve => setTimeout(() => resolve(), 0));

const collectText = (root: ReactTestRenderer.ReactTestInstance): string =>
  root
    .findAll(node => node.type === ('Text' as any))
    .map(n =>
      n.children
        .map(c => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
        .join(''),
    )
    .join(' | ');

const MOCK_HR_SESSION: AuthSession = {
  id: 'hr-1',
  name: 'Priya Shah',
  email: 'hr@qirotec.com',
  role: 'hr',
  position: 'HR',
  token: 'jwt-hr',
};

describe('HR Batch 1 (First 5 Modules) Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('HR Drawer matches exact website 11-item menu order', () => {
    expect(HR_DRAWER_ITEMS.map(i => i.label)).toEqual([
      'Dashboard',
      'Attendance',
      'Employee Management',
      'Employee Attendance',
      'Work Activity Logs',
      'Salary Management',
      'Leave Management',
      'Generate Letter',
      'Hiring',
      'Profile Verification',
      'Profile',
    ]);
  });

  test('HR Dashboard & Self Attendance APIs aggregate KPIs and handle check-in/out/breaks', async () => {
    mockedApi.get
      .mockResolvedValueOnce({
        userName: 'Priya Shah',
        employeesCount: 18,
        technicalEmployeesCount: 12,
        salesEmployeesCount: 6,
        pendingLeaveRequestsCount: 3,
        pendingProfileVerificationCount: 2,
      })
      .mockResolvedValueOnce([
        { position: 'Team Lead', role: 'leader' },
        { position: 'Tech Lead', role: 'tech_lead' },
      ]);

    const summary = await getHRDashboardSummaryApi();
    expect(summary.employeesCount).toBe(18);
    expect(summary.teamLeadsCount).toBe(1);
    expect(summary.techLeadsCount).toBe(1);
    expect(summary.pendingLeaveRequestsCount).toBe(3);

    mockedApi.get.mockResolvedValueOnce({
      _id: 'att-1',
      date: '2026-12-23',
      checkIn: '2026-12-23T04:30:00Z',
    });
    expect((await getHRAttendanceByDateApi('2026-12-23'))?.checkIn).toBe(
      '2026-12-23T04:30:00Z',
    );

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'att-1', checkIn: '2026-12-23T04:30:00Z' },
    });
    expect((await hrCheckInApi())?.checkIn).toBe('2026-12-23T04:30:00Z');

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'att-1', is_on_break: true },
    });
    expect((await hrStartBreakApi())?.is_on_break).toBe(true);

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'att-1', is_on_break: false, total_break_minutes: 10 },
    });
    expect((await hrEndBreakApi())?.is_on_break).toBe(false);

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'att-1', checkOut: '2026-12-23T13:30:00Z' },
    });
    expect((await hrCheckOutApi())?.checkOut).toBe('2026-12-23T13:30:00Z');
  });

  test('HR Employee Management, Org Attendance & Read-Only Work Logs APIs work and validate', async () => {
    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'u-1',
        name: 'Sneha Nair',
        email: 'sneha@qirotec.com',
        employeeId: 'EMP01',
        role: 'employee',
        department: 'Technical',
        position: 'Mobile Dev',
      },
    ]);
    expect(await getHRManagedUsersApi()).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'l-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' },
    ]);
    expect(await getHRReportingAuthoritiesApi()).toHaveLength(1);

    await expect(
      createHRManagedUserApi({ name: '', email: '', role: 'employee' }),
    ).rejects.toThrow('Name and email are required');

    mockedApi.post.mockResolvedValueOnce({
      user: {
        _id: 'u-2',
        name: 'Rohan Das',
        email: 'rohan@qirotec.com',
        role: 'employee',
      },
    });
    expect(
      (
        await createHRManagedUserApi({
          name: 'Rohan Das',
          email: 'rohan@qirotec.com',
          role: 'employee',
        })
      ).name,
    ).toBe('Rohan Das');

    mockedApi.put.mockResolvedValueOnce({
      user: {
        _id: 'u-2',
        name: 'Rohan Das Updated',
        email: 'rohan@qirotec.com',
        role: 'team_lead',
      },
    });
    expect(
      (await updateHRManagedUserApi('u-2', { name: 'Rohan Das Updated' })).name,
    ).toBe('Rohan Das Updated');

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteHRManagedUserApi('u-2');
    expect(mockedApi.delete).toHaveBeenCalledWith('/hr/management/users/u-2');

    mockedApi.get.mockResolvedValueOnce([
      {
        user: { _id: 'u-1', name: 'Sneha Nair', role: 'employee', department: 'Technical' },
        status: 'Present',
        checkIn: '2026-12-23T04:30:00Z',
      },
      {
        user: { _id: 'l-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead', department: 'Technical' },
        status: 'Leave',
      },
    ]);
    const rows = await getHROrgAttendanceApi('2026-12-23');
    const report = buildHRPresenceReportFromRows('2026-12-23', rows);
    expect(report.totalHeadcount).toBe(2);
    expect(report.presentCount).toBe(1);
    expect(report.leaveCount).toBe(1);

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'wl-1',
        date: '2026-12-23',
        user: { _id: 'u-1', name: 'Sneha Nair', role: 'employee' },
        entries: [
          {
            _id: 'e-1',
            timeSlot: '09:30 AM - 10:30 AM',
            activity: 'Implemented HR Batch 1',
            status: 'Completed',
          },
        ],
      },
    ]);
    const logs = await getHRWorkLogsApi('2026-12-23', 'All');
    expect(mockedApi.get).toHaveBeenLastCalledWith(
      '/hr/work-logs?date=2026-12-23',
    );
    expect(logs[0].entries).toHaveLength(1);
  });

  test('Batch 1 HR screens show error & Retry on API failure without mock fallback, and HRNavigator navigates cleanly', async () => {
    mockedApi.get.mockRejectedValue(new Error('HR API offline'));

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <HRDashboardScreen
            userName="Priya Shah"
            onNavigateTab={jest.fn()}
            onShowToast={jest.fn()}
          />,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR API offline');
      expect(collectText(tree!.root)).toContain('Retry');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRAttendanceScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HREmployeeManagementScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRManageAttendanceScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRWorkLogsScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR API offline');
      expect(collectText(tree!.root)).toContain('Read-only access for HR');
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }

    mockedApi.get.mockResolvedValue([]);
    let navTree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        navTree = ReactTestRenderer.create(
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: 390, height: 844 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }}
          >
            <HRNavigator session={MOCK_HR_SESSION} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
        await flushPromises();
      });
      expect(collectText(navTree!.root)).toContain('HR Management Hub');
    } finally {
      if (navTree) {
        await ReactTestRenderer.act(async () => {
          navTree!.unmount();
        });
      }
    }
  }, 15000);
});
