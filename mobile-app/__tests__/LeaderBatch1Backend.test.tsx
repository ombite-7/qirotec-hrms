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
import { LEADER_DRAWER_ITEMS } from '../src/components/leader/LeaderDrawer';
import { LeaderNavigator } from '../src/navigation/LeaderNavigator';
import { LeaderAttendanceScreen } from '../src/screens/leader/LeaderAttendanceScreen';
import { LeaderContactsScreen } from '../src/screens/leader/LeaderContactsScreen';
import { LeaderDashboardScreen } from '../src/screens/leader/LeaderDashboardScreen';
import { LeaderProjectsScreen } from '../src/screens/leader/LeaderProjectsScreen';
import { LeaderTeamsScreen } from '../src/screens/leader/LeaderTeamsScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  createLeaderProjectApi,
  createLeaderTeamApi,
  deleteLeaderProjectApi,
  deleteLeaderTeamApi,
  getLeaderAllEmployeesApi,
  getLeaderContactDirectoryApi,
  getLeaderDashboardAnalyticsApi,
  getLeaderDashboardSummaryApi,
  getLeaderProjectsApi,
  getLeaderTeamAttendanceApi,
  getLeaderTeamsApi,
  leaderCheckInApi,
  leaderCheckOutApi,
  leaderEndBreakApi,
  leaderStartBreakApi,
  updateLeaderProjectApi,
  updateLeaderProjectStatusApi,
  updateLeaderTeamApi,
} from '../src/services/api/leaderApi';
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

const MOCK_TEAM_LEAD_SESSION: AuthSession = {
  id: 'leader-1',
  name: 'Aarav Mehta',
  email: 'aarav@qirotec.com',
  role: 'team_lead',
  position: 'Team Lead',
  token: 'jwt-leader',
};

describe('Team Lead Batch 1 Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Leader Drawer matches exact website Team Lead menu order', () => {
    expect(LEADER_DRAWER_ITEMS.map(item => item.label)).toEqual([
      'Dashboard',
      'Attendance',
      'Employee Management',
      'Teams',
      'Projects',
      'Assigned Task',
      'Work Activity Logs',
      'Issues',
      'Leaves',
      'Hiring Requirement',
      'Profile',
    ]);
  });

  test('Dashboard API aggregates summary, scheduled interviews, recent tasks, and analytics', async () => {
    mockedApi.get
      .mockResolvedValueOnce({
        teamMembers: 6,
        tasksAssigned: 14,
        projectsUnderLeader: 3,
        leaderName: 'Aarav Mehta',
      })
      .mockResolvedValueOnce([
        { _id: 'c-1', interviewStatus: 'Scheduled' },
        { _id: 'c-2', interviewStatus: 'Completed' },
      ])
      .mockResolvedValueOnce([
        {
          _id: 't-1',
          description: 'Build Team Lead Batch 1',
          status: 'In Progress',
          assignedTo: { _id: 'e-1', name: 'Sneha Nair' },
        },
      ]);

    const summary = await getLeaderDashboardSummaryApi();
    expect(summary.teamMembers).toBe(6);
    expect(summary.tasksAssigned).toBe(14);
    expect(summary.scheduledInterviewCount).toBe(1);
    expect(summary.recentTasks).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce({
      projects: { total: 3, completed: 1, ongoing: 2, details: [] },
      attendance: [
        { name: 'Present', count: 4 },
        { name: 'On Leave', count: 1 },
        { name: 'Half Day', count: 1 },
      ],
      positions: [{ position: 'Full Stack Developer', count: 4, percentage: 66.7 }],
    });

    const analytics = await getLeaderDashboardAnalyticsApi('weekly');
    expect(mockedApi.get).toHaveBeenLastCalledWith(
      '/leader/dashboard-analytics?period=weekly&department=all',
    );
    expect(analytics.projects.total).toBe(3);
    expect(analytics.attendance.find(a => a.name === 'Leave')?.count).toBe(1);
    expect(analytics.attendance.find(a => a.name === 'Late')?.count).toBe(1);
    expect(analytics.positions[0]).toEqual({
      name: 'Full Stack Developer',
      count: 4,
    });
  });

  test('Attendance API supports check-in, check-out, breaks, and team attendance', async () => {
    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'a-1', date: '2026-12-23', checkIn: '2026-12-23T04:30:00Z' },
    });
    const checkedIn = await leaderCheckInApi();
    expect(mockedApi.post).toHaveBeenCalledWith('/leader/attendance/checkin');
    expect(checkedIn?.checkIn).toBe('2026-12-23T04:30:00Z');

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'a-1', is_on_break: true },
    });
    const breakStarted = await leaderStartBreakApi();
    expect(breakStarted?.is_on_break).toBe(true);

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'a-1', is_on_break: false, total_break_minutes: 15 },
    });
    const breakEnded = await leaderEndBreakApi();
    expect(breakEnded?.is_on_break).toBe(false);

    mockedApi.post.mockResolvedValueOnce({
      attendance: { _id: 'a-1', checkOut: '2026-12-23T13:30:00Z' },
    });
    const checkedOut = await leaderCheckOutApi();
    expect(checkedOut?.checkOut).toBe('2026-12-23T13:30:00Z');

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'm-1',
        name: 'Sneha Nair',
        email: 'sneha@qirotec.com',
        status: 'Present',
        attendance: { checkIn: '2026-12-23T04:30:00Z', total_working_minutes: 240 },
      },
      {
        _id: 'm-2',
        name: 'Rohan Das',
        email: 'rohan@qirotec.com',
        status: 'Leave',
        isOnHoliday: true,
        attendance: null,
      },
    ]);
    const teamAtt = await getLeaderTeamAttendanceApi('2026-12-23');
    expect(teamAtt.summary).toEqual({
      total: 2,
      presentCount: 1,
      lateCount: 0,
      leaveCount: 1,
      absentCount: 0,
      holidayCount: 1,
    });
  });

  test('Employee Management, Teams CRUD, and Projects CRUD APIs enforce validations and hit leader endpoints', async () => {
    mockedApi.get.mockResolvedValueOnce([
      { _id: 'e-1', name: 'Sneha Nair', email: 'sneha@qirotec.com', role: 'employee' },
    ]);
    const dir = await getLeaderContactDirectoryApi('Sneha');
    expect(mockedApi.get).toHaveBeenCalledWith('/leader/contact?query=Sneha');
    expect(dir).toHaveLength(1);

    await expect(
      createLeaderTeamApi({ name: '   ', members: ['e-1'] }),
    ).rejects.toThrow('Team name is required');
    await expect(
      createLeaderTeamApi({ name: 'Core Team', members: [] }),
    ).rejects.toThrow('Select at least one employee');

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'tm-1', name: 'Mobile Squad', members: [{ _id: 'e-1', name: 'Sneha Nair' }] },
    ]);
    expect(await getLeaderTeamsApi()).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'e-1', name: 'Sneha Nair', position: 'Mobile Developer' },
    ]);
    expect(await getLeaderAllEmployeesApi()).toHaveLength(1);

    mockedApi.post.mockResolvedValueOnce({
      _id: 'tm-2',
      name: 'Backend Squad',
      members: [{ _id: 'e-1', name: 'Sneha Nair' }],
    });
    const newTeam = await createLeaderTeamApi({
      name: 'Backend Squad',
      members: ['e-1'],
    });
    expect(newTeam.name).toBe('Backend Squad');

    mockedApi.put.mockResolvedValueOnce({
      _id: 'tm-2',
      name: 'Backend Squad V2',
      members: [{ _id: 'e-1', name: 'Sneha Nair' }],
    });
    expect(
      (
        await updateLeaderTeamApi('tm-2', {
          name: 'Backend Squad V2',
          members: ['e-1'],
        })
      ).name,
    ).toBe('Backend Squad V2');

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderTeamApi('tm-2');
    expect(mockedApi.delete).toHaveBeenCalledWith('/leader/teams/tm-2');

    await expect(createLeaderProjectApi({ name: '  ' })).rejects.toThrow(
      'Project name is required',
    );
    mockedApi.get.mockResolvedValueOnce([
      { _id: 'pr-1', name: 'Qirotec HRMS', status: 'In Progress', completion: 60 },
    ]);
    expect(await getLeaderProjectsApi()).toHaveLength(1);

    mockedApi.post.mockResolvedValueOnce({
      _id: 'pr-2',
      name: 'Mobile Release',
      status: 'Planning',
      completion: 0,
    });
    expect(
      (await createLeaderProjectApi({ name: 'Mobile Release' })).name,
    ).toBe('Mobile Release');

    mockedApi.put.mockResolvedValueOnce({
      _id: 'pr-2',
      name: 'Mobile Release v2',
      status: 'In Progress',
      completion: 50,
    });
    expect(
      (
        await updateLeaderProjectApi('pr-2', {
          name: 'Mobile Release v2',
          status: 'In Progress',
          completion: 50,
        })
      ).completion,
    ).toBe(50);

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'pr-2',
      name: 'Mobile Release v2',
      status: 'Completed',
      completion: 100,
    });
    expect(
      (await updateLeaderProjectStatusApi('pr-2', 'Completed')).status,
    ).toBe('Completed');

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderProjectApi('pr-2');
    expect(mockedApi.delete).toHaveBeenCalledWith('/leader/projects/pr-2');
  });

  test('Batch 1 screens display error & Retry on API failure without silent mock fallback', async () => {
    mockedApi.get.mockRejectedValue(new Error('Leader API unavailable'));

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <LeaderDashboardScreen
          userName="Aarav Mehta"
          roleLabel="Team Lead"
          onNavigateTab={jest.fn()}
          onShowToast={jest.fn()}
        />,
      );
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('Leader API unavailable');
    expect(collectText(tree.root)).toContain('Retry');

    await ReactTestRenderer.act(async () => {
      tree.update(<LeaderAttendanceScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('Leader API unavailable');

    await ReactTestRenderer.act(async () => {
      tree.update(<LeaderContactsScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('Leader API unavailable');

    await ReactTestRenderer.act(async () => {
      tree.update(<LeaderTeamsScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('Leader API unavailable');

    await ReactTestRenderer.act(async () => {
      tree.update(<LeaderProjectsScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('Leader API unavailable');
  });

  test('LeaderNavigator integrates notificationsApi and navigates across Batch 1 tabs', async () => {
    mockedApi.get.mockResolvedValue([]);
    let tree!: ReactTestRenderer.ReactTestRenderer;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: 390, height: 844 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }}
          >
            <LeaderNavigator
              session={MOCK_TEAM_LEAD_SESSION}
              onLogout={jest.fn()}
            />
          </SafeAreaProvider>,
        );
        await flushPromises();
      });

      const attTab = tree.root.findByProps({
        testID: 'leader-bottom-tab-Attendance',
      });
      await ReactTestRenderer.act(async () => {
        attTab.props.onPress();
        await flushPromises();
      });
      expect(collectText(tree.root)).toContain('My Attendance');
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree.unmount();
        });
      }
    }
  }, 15000);
});
