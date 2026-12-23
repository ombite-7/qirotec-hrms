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

import { AdminHolidayCalendarScreen } from '../src/screens/admin/AdminHolidayCalendarScreen';
import { AdminLeavesScreen } from '../src/screens/admin/AdminLeavesScreen';
import { AdminProjectsScreen } from '../src/screens/admin/AdminProjectsScreen';
import { AdminTeamsScreen } from '../src/screens/admin/AdminTeamsScreen';
import {
  approveAdminLeaveApi,
  createAdminHolidayApi,
  deleteAdminHolidayApi,
  getAdminHolidaysApi,
  getAdminLeavesApi,
  getAdminProjectsApi,
  getAdminTeamsApi,
  getAdminUserLeaveAllowanceApi,
  rejectAdminLeaveApi,
  updateAdminUserLeaveAllowanceApi,
} from '../src/services/api/adminApi';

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

const holidaysFixture = [
  {
    _id: 'hol-1',
    date: '2026-12-25',
    description: 'Christmas Day',
    type: 'CUSTOM',
  },
  {
    _id: 'hol-2',
    date: '2026-12-27',
    description: 'Sunday',
    type: 'WEEKEND',
  },
];

const leavesFixture = [
  {
    _id: 'lv-1',
    user: {
      _id: 'u-1',
      name: 'Riya Sharma',
      email: 'riya@qirotech.com',
      employeeId: 'QTI010',
      department: 'Engineering',
      position: 'Full Stack Developer',
      role: 'employee',
    },
    leaveType: 'Casual',
    fromDate: '2026-12-28T00:00:00.000Z',
    toDate: '2026-12-29T00:00:00.000Z',
    halfDay: false,
    reason: 'Family trip',
    status: 'Pending',
    appliedAt: '2026-12-20T10:00:00.000Z',
  },
];

const teamsFixture = [
  {
    _id: 'team-1',
    name: 'Core Mobile Squad',
    leader: {
      _id: 'tl-1',
      name: 'Aarav Mehta',
      email: 'aarav@qirotech.com',
      employeeId: 'QTI003',
      position: 'Team Lead',
      role: 'leader',
      department: 'Engineering',
    },
    members: [
      {
        _id: 'u-1',
        name: 'Riya Sharma',
        email: 'riya@qirotech.com',
        employeeId: 'QTI010',
        position: 'Full Stack Developer',
        role: 'employee',
      },
    ],
    projects: [{ _id: 'proj-1', name: 'HRMS Mobile App' }],
  },
];

const projectsFixture = [
  {
    _id: 'proj-1',
    name: 'HRMS Mobile App',
    description: 'Cross-platform RN app',
    status: 'In Progress',
    completion: 70,
    startDate: '2026-10-01T00:00:00.000Z',
    endDate: '2026-12-30T00:00:00.000Z',
    assignedTeams: [
      {
        _id: 'team-1',
        name: 'Core Mobile Squad',
        leader: { _id: 'tl-1', name: 'Aarav Mehta' },
      },
    ],
  },
  {
    _id: 'proj-2',
    name: 'Legacy Portal',
    description: 'Completed portal',
    status: 'Completed',
    completion: 100,
    startDate: '2026-01-01T00:00:00.000Z',
    endDate: '2026-06-30T00:00:00.000Z',
    assignedTeams: [{ _id: 'team-1', name: 'Core Mobile Squad' }],
  },
];

describe('Admin Batch 2 Backend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGenericPassword.mockResolvedValue({
      username: 'session',
      password: JSON.stringify({
        token: 'admin-jwt-token',
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@gmail.com',
        role: 'admin',
        position: 'Admin',
      }),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('calls holiday endpoints with date range, creates custom holiday, and blocks WEEKEND delete', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/admin/holidays?') && (!init?.method || init.method === 'GET')) {
        return mockResponse(200, holidaysFixture);
      }
      if (url.endsWith('/admin/holidays') && init?.method === 'POST') {
        return mockResponse(201, {
          _id: 'hol-new',
          date: '2026-12-31',
          description: 'Year End',
          type: 'CUSTOM',
        });
      }
      if (url.endsWith('/admin/holidays/hol-1') && init?.method === 'DELETE') {
        return mockResponse(200, { message: 'Deleted' });
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const list = await getAdminHolidaysApi(2026, 11);
    expect(list).toHaveLength(2);
    expect(fetchMock.mock.calls[0][0]).toContain(
      '/admin/holidays?start=2026-12-01&end=2026-12-31',
    );

    const created = await createAdminHolidayApi('2026-12-31', 'Year End');
    expect(created._id).toBe('hol-new');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1]?.body))).toEqual({
      date: '2026-12-31',
      description: 'Year End',
    });

    await expect(
      deleteAdminHolidayApi({
        _id: 'hol-2',
        date: '2026-12-27',
        description: 'Sunday',
        type: 'WEEKEND',
      }),
    ).rejects.toThrow('Weekend holidays cannot be removed');

    await deleteAdminHolidayApi({
      _id: 'hol-1',
      date: '2026-12-25',
      description: 'Christmas Day',
      type: 'CUSTOM',
    });
    expect(fetchMock.mock.calls[2][0]).toContain('/admin/holidays/hol-1');
  });

  it('calls leave list, approve/reject with remarks, and allowance endpoints', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/leave/all')) {
        return mockResponse(200, leavesFixture);
      }
      if (url.endsWith('/admin/leave/lv-1/approve') && init?.method === 'PATCH') {
        return mockResponse(200, {
          ...leavesFixture[0],
          status: 'Approved',
          remarks: 'Approved by Admin',
        });
      }
      if (url.endsWith('/admin/leave/lv-1/reject') && init?.method === 'PATCH') {
        return mockResponse(200, {
          ...leavesFixture[0],
          status: 'Rejected',
          remarks: 'Project deadline',
        });
      }
      if (url.endsWith('/admin/users/u-1/leave-info') && (!init?.method || init.method === 'GET')) {
        return mockResponse(200, { leaveAllowance: 18, usedLeaves: 2 });
      }
      if (url.endsWith('/admin/users/u-1/leave-allowance') && init?.method === 'PUT') {
        return mockResponse(200, { leaveAllowance: 24 });
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const leaves = await getAdminLeavesApi();
    expect(leaves).toHaveLength(1);
    expect(leaves[0].userName).toBe('Riya Sharma');

    const approved = await approveAdminLeaveApi('lv-1', 'Approved by Admin');
    expect(approved.status).toBe('Approved');

    const rejected = await rejectAdminLeaveApi('lv-1', 'Project deadline');
    expect(rejected.status).toBe('Rejected');

    const allowance = await getAdminUserLeaveAllowanceApi('u-1');
    expect(allowance).toBe(18);

    const updatedAllowance = await updateAdminUserLeaveAllowanceApi('u-1', 24);
    expect(updatedAllowance).toBe(24);
  });

  it('calls read-only teams and projects endpoints and enriches project lead from teams', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/teams')) {
        return mockResponse(200, teamsFixture);
      }
      if (url.endsWith('/admin/projects')) {
        return mockResponse(200, projectsFixture);
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const teams = await getAdminTeamsApi();
    expect(teams).toHaveLength(1);
    expect(teams[0].leadName).toBe('Aarav Mehta');
    expect(teams[0].members).toHaveLength(1);

    const projects = await getAdminProjectsApi();
    expect(projects).toHaveLength(2);
    expect(projects[0].teamName).toBe('Core Mobile Squad');
    expect(projects[0].leadName).toBe('Aarav Mehta');
  });

  it('renders AdminHolidayCalendarScreen with error/retry, create holiday, and WEEKEND delete protection', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/admin/holidays?') && (!init?.method || init.method === 'GET')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Holiday service unavailable' });
        }
        return mockResponse(200, holidaysFixture);
      }
      if (url.endsWith('/admin/holidays') && init?.method === 'POST') {
        return mockResponse(201, {
          _id: 'hol-3',
          date: '2026-12-26',
          description: 'Boxing Day',
          type: 'CUSTOM',
        });
      }
      return mockResponse(200, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const onShowToast = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminHolidayCalendarScreen onShowToast={onShowToast} />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'admin-hol-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-hol-retry' }).props.onPress();
      await flush();
    });

    expect(extractText(tree.root)).toContain('Christmas Day');
    expect(tree.root.findByProps({ testID: 'admin-hol-del-hol-1' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'admin-hol-del-hol-2' })).toHaveLength(0);

    await ReactTestRenderer.act(async () => {
      const datePicker = tree.root.findByProps({
        placeholder: 'Select Holiday Date (DD/MM/YYYY)',
      });
      datePicker.props.onChange('26/12/2026');
      tree.root
        .findByProps({ testID: 'admin-hol-desc-input' })
        .props.onChangeText('Boxing Day');
    });
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-hol-add-btn' }).props.onPress();
      await flush();
    });

    expect(onShowToast).toHaveBeenCalledWith(
      'success',
      'Holiday added successfully!',
    );
    expect(
      fetchMock.mock.calls.some(
        c => String(c[0]).endsWith('/admin/holidays') && c[1]?.method === 'POST',
      ),
    ).toBe(true);
  });

  it('renders AdminLeavesScreen with error/retry and approve workflow', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/leave/all')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Leaves failed' });
        }
        return mockResponse(200, leavesFixture);
      }
      if (url.endsWith('/admin/leave/lv-1/approve') && init?.method === 'PATCH') {
        return mockResponse(200, { ...leavesFixture[0], status: 'Approved' });
      }
      return mockResponse(200, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminLeavesScreen onShowToast={jest.fn()} />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'admin-leaves-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-leaves-retry' }).props.onPress();
      await flush();
    });

    expect(extractText(tree.root)).toContain('Riya Sharma');
    expect(tree.root.findByProps({ testID: 'admin-leave-approve-lv-1' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'admin-leave-reject-lv-1' })).toBeTruthy();
  });

  it('renders AdminTeamsScreen as strictly read-only with error/retry', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/teams')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Teams failed' });
        }
        return mockResponse(200, teamsFixture);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminTeamsScreen onShowToast={jest.fn()} />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'admin-teams-readonly-banner' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'admin-teams-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-teams-retry' }).props.onPress();
      await flush();
    });

    const text = extractText(tree.root);
    expect(text).toContain('Core Mobile Squad');
    expect(text).toContain('Aarav Mehta');
  });

  it('renders AdminProjectsScreen as strictly read-only with Ongoing filter parity and error/retry', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/projects')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Projects failed' });
        }
        return mockResponse(200, projectsFixture);
      }
      if (url.endsWith('/admin/teams')) {
        return mockResponse(200, teamsFixture);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminProjectsScreen initialStatus="Ongoing" onShowToast={jest.fn()} />,
      );
      await flush();
    });

    expect(
      tree.root.findByProps({ testID: 'admin-projects-readonly-banner' }),
    ).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'admin-projects-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-projects-retry' }).props.onPress();
      await flush();
    });

    const ongoingText = extractText(tree.root);
    expect(ongoingText).toContain('HRMS Mobile App');
    expect(ongoingText).not.toContain('Legacy Portal');

    const allBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(btn => extractText(btn).trim() === 'All');
    expect(allBtn).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      allBtn!.props.onPress();
    });

    const allText = extractText(tree.root);
    expect(allText).toContain('HRMS Mobile App');
    expect(allText).toContain('Legacy Portal');
  });
});
