import React from 'react';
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

import { ManagerWorkLogsScreen } from '../src/screens/manager/ManagerWorkLogsScreen';
import {
  createManagerManagedUserApi,
  getManagerAttendanceByDateApi,
  getManagerDashboardSummaryApi,
  getManagerManagedUsersApi,
  getManagerSalariesApi,
  getManagerUserFullViewApi,
  getManagerWorkLogProjectsApi,
  getManagerWorkLogUsersApi,
  getManagerWorkLogsApi,
  updateManagerManagedUserApi,
  updateManagerWorkLogEntryApi,
} from '../src/services/api/managerApi';

const flush = (ms = 80) =>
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

const usersFixture = [
  {
    _id: 'u-adm-1',
    name: 'Super Admin',
    email: 'admin@qirotech.com',
    role: 'admin',
    position: 'Admin',
    salary: 2400000,
    salaryPaymentStatus: 'Paid',
    isActive: true,
  },
  {
    _id: 'u-mgr-1',
    name: 'Sanjay Kapoor',
    email: 'manager@qirotech.com',
    role: 'manager',
    position: 'Manager',
    salary: 1800000,
    salaryPaymentStatus: 'Paid',
    isActive: true,
  },
  {
    _id: 'u-emp-1',
    name: 'Riya Sharma',
    email: 'riya@qirotech.com',
    employeeId: 'QTI010',
    role: 'employee',
    position: 'Full Stack Developer',
    department: 'Engineering',
    salary: 600000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
  },
];

describe('Manager Batch 1 Backend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGenericPassword.mockResolvedValue({
      username: 'session',
      password: JSON.stringify({
        token: 'manager-jwt-token',
        id: 'u-mgr-1',
        name: 'Sanjay Kapoor',
        email: 'manager@qirotech.com',
        role: 'manager',
        position: 'Manager',
      }),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('scopes Dashboard KPIs and Attendance to Manager-visible roles (excluding Admin & Manager)', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, usersFixture);
      }
      if (url.endsWith('/admin/verification/employees')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/leave/all')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/projects')) {
        return mockResponse(200, []);
      }
      if (url.includes('/admin/attendance/by-date')) {
        return mockResponse(200, [
          {
            _id: 'att-adm',
            user: { _id: 'u-adm-1', name: 'Super Admin', role: 'admin' },
            status: 'Present',
          },
          {
            _id: 'att-emp',
            user: { _id: 'u-emp-1', name: 'Riya Sharma', role: 'employee' },
            status: 'Present',
          },
        ]);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const summary = await getManagerDashboardSummaryApi();
    expect(summary.totalManagers).toBe(0);
    expect(summary.positionDistribution).toEqual([
      { position: 'Full Stack Developer', count: 1, percentage: 100 },
    ]);

    const att = await getManagerAttendanceByDateApi('2026-12-22');
    expect(att).toHaveLength(1);
    expect(att[0].user.name).toBe('Riya Sharma');
  });

  it('enforces denyManagerAdminManagement on Employee Management & Salary', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, usersFixture);
      }
      if (url.endsWith('/admin/salary')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/users/u-adm-1/view')) {
        return mockResponse(200, { user: usersFixture[0] });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const visibleUsers = await getManagerManagedUsersApi();
    expect(visibleUsers).toHaveLength(1);
    expect(visibleUsers[0].name).toBe('Riya Sharma');

    await expect(
      createManagerManagedUserApi({
        name: 'Blocked Admin',
        email: 'x@qirotech.com',
        role: 'admin',
        position: 'Admin',
        department: 'Management',
        phone: '9999999999',
        salary: 100000,
        salaryPaymentStatus: 'Paid',
        pfEnabled: false,
      }),
    ).rejects.toThrow('Manager cannot create or modify Admin or Manager accounts.');

    await expect(
      updateManagerManagedUserApi('u-mgr-1', {
        name: 'Sanjay Kapoor',
        email: 'manager@qirotech.com',
        phone: '9820010002',
        position: 'Manager',
        department: 'Management',
        role: 'manager',
      }),
    ).rejects.toThrow('Manager cannot create or modify Admin or Manager accounts.');

    await expect(getManagerUserFullViewApi('u-adm-1')).rejects.toThrow(
      'Manager cannot view Admin or Manager profiles.',
    );

    const salaries = await getManagerSalariesApi();
    expect(salaries).toHaveLength(1);
    expect(salaries[0].userId).toBe('u-emp-1');
  });

  it('supports editable Work Activity Logs via PUT /admin/work-logs/:userId/:entryId and error/retry UI', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/admin/work-logs?')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Work logs failed' });
        }
        return mockResponse(200, [
          {
            _id: 'wl-1',
            date: '2026-12-22',
            user: {
              _id: 'u-emp-1',
              name: 'Riya Sharma',
              role: 'employee',
              position: 'Full Stack Developer',
              department: 'Engineering',
              employeeId: 'QTI010',
            },
            entries: [
              {
                _id: 'ent-1',
                timeSlot: '09:30 AM - 10:30 AM',
                activity: 'Initial work',
                status: 'In Progress',
                createdAt: '2026-12-22T05:00:00.000Z',
              },
            ],
          },
        ]);
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, usersFixture);
      }
      if (url.endsWith('/admin/projects')) {
        return mockResponse(200, [{ _id: 'proj-1', name: 'HRMS Mobile App' }]);
      }
      if (url.endsWith('/admin/work-logs/u-emp-1/ent-1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body || '{}'));
        return mockResponse(200, {
          entry: {
            _id: 'ent-1',
            timeSlot: body.timeSlot,
            activity: body.activity,
            status: body.status,
          },
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const updated = await updateManagerWorkLogEntryApi('u-emp-1', 'ent-1', {
      timeSlot: '09:30 AM - 10:30 AM',
      activity: 'Updated by Manager',
      status: 'Completed',
    });
    expect(updated.activity).toBe('Updated by Manager');
    expect(updated.status).toBe('Completed');

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <ManagerWorkLogsScreen
          onShowToast={jest.fn()}
          getWorkLogsFn={getManagerWorkLogsApi}
          getUsersFn={getManagerWorkLogUsersApi}
          getProjectsFn={getManagerWorkLogProjectsApi}
          updateWorkLogEntryFn={updateManagerWorkLogEntryApi}
        />,
      );
      await flush(120);
    });

    expect(tree.root.findByProps({ testID: 'manager-worklogs-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'manager-worklogs-retry' }).props.onPress();
      await flush(120);
    });

    const text = extractText(tree.root);
    expect(text).toContain('Riya Sharma');
    expect(text).toContain('Initial work');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
