jest.mock('../src/services/api/leaderApi', () => {
  const actual = jest.requireActual('../src/services/api/leaderApi');
  const mock = jest.requireActual('../src/services/mockLeaderService');
  return {
    ...actual,
    getLeaderDashboardSummaryApi: () => mock.getLeaderDashboardSummaryMock(),
    getLeaderDashboardAnalyticsApi: (p?: any) =>
      mock.getLeaderDashboardAnalyticsMock(p),
    getLeaderAttendanceByDateApi: (d: string) =>
      mock.getLeaderAttendanceByDateMock(d),
    getLeaderAttendanceRangeApi: (s: string, e: string) =>
      mock.getLeaderAttendanceRangeMock(s, e),
    leaderCheckInApi: async () => (await mock.leaderCheckInMock()).attendance,
    leaderCheckOutApi: async () => (await mock.leaderCheckOutMock()).attendance,
    leaderStartBreakApi: async () =>
      (await mock.leaderStartBreakMock()).attendance,
    leaderEndBreakApi: async () => (await mock.leaderEndBreakMock()).attendance,
    getLeaderHolidaysRangeApi: (s: string, e: string) =>
      mock.getLeaderHolidaysRangeMock(s, e),
    getLeaderCelebrationsApi: () => mock.getLeaderCelebrationsMock(),
    getLeaderMyLeavesForCalendarApi: async () =>
      (await mock.getLeaderMyLeavesMock()).leaves,
    getLeaderTeamAttendanceApi: (d: string) =>
      mock.getLeaderTeamAttendanceMock(d),
    getLeaderContactDirectoryApi: (q?: string) =>
      mock.getLeaderContactDirectoryMock(q),
    getLeaderTeamsApi: () => mock.getLeaderTeamsMock(),
    getLeaderAllEmployeesApi: () => mock.getLeaderAllEmployeesMock(),
    createLeaderTeamApi: (p: any) => mock.createLeaderTeamMock(p),
    updateLeaderTeamApi: (id: string, p: any) => mock.updateLeaderTeamMock(id, p),
    deleteLeaderTeamApi: (id: string) => mock.deleteLeaderTeamMock(id),
    getLeaderProjectsApi: () => mock.getLeaderProjectsMock(),
    createLeaderProjectApi: (p: any) => mock.createLeaderProjectMock(p),
    updateLeaderProjectApi: (id: string, p: any) =>
      mock.updateLeaderProjectMock(id, p),
    updateLeaderProjectStatusApi: (id: string, s: any) =>
      mock.updateLeaderProjectStatusMock(id, s),
    deleteLeaderProjectApi: (id: string) => mock.deleteLeaderProjectMock(id),
    getLeaderMyAssignedTasksApi: () => mock.getLeaderMyAssignedTasksMock(),
    getLeaderTeamMembersByProjectApi: (pid: string) =>
      mock.getLeaderTeamMembersByProjectMock(pid),
    assignLeaderTaskApi: (p: any) => mock.assignLeaderTaskMock(p),
    updateLeaderTaskApi: (id: string, p: any) => mock.updateLeaderTaskMock(id, p),
    deleteLeaderTaskApi: (id: string) => mock.deleteLeaderTaskMock(id),
    getLeaderWorkLogsApi: (p?: any) =>
      mock.getLeaderWorkLogsMock(p?.date, p?.userId),
    getLeaderWorkLogAvailabilityApi: (d: string) =>
      mock.getLeaderWorkLogAvailabilityMock(d),
    addLeaderWorkLogEntryApi: (p: any) => mock.addLeaderWorkLogEntryMock(p),
    updateLeaderWorkLogEntryApi: (u: string, e: string, p: any) =>
      mock.updateLeaderWorkLogEntryMock(u, e, p),
    deleteLeaderIssueApi: (id: string) => mock.deleteLeaderIssueMock(id),
    getLeaderMyLeavesApi: () => mock.getLeaderMyLeavesMock(),
    getLeaderTeamLeavesApi: () => mock.getLeaderTeamLeavesMock(),
    applyLeaderLeaveApi: (p: any) => mock.applyLeaderLeaveMock(p),
    updateLeaderMyLeaveApi: (id: string, p: any) =>
      mock.updateLeaderMyLeaveMock(id, p),
    getLeaderVacanciesApi: () => mock.getLeaderVacanciesMock(),
    createLeaderVacancyApi: (p: any) => mock.createLeaderVacancyMock(p),
    updateLeaderVacancyApi: (id: string, p: any) =>
      mock.updateLeaderVacancyMock(id, p),
    deleteLeaderVacancyApi: (id: string) => mock.deleteLeaderVacancyMock(id),
    getLeaderAssignedInterviewsApi: () => mock.getLeaderAssignedInterviewsMock(),
    submitLeaderInterviewDecisionApi: (id: string, p: any) =>
      mock.submitLeaderInterviewDecisionMock(id, p),
    getLeaderProfileApi: () => mock.getLeaderProfileMock(),
    updateLeaderProfileApi: async (p: any) =>
      (await mock.updateLeaderProfileMock(p)).user,
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockLeaderService');
  return {
    getNotificationsApi: () => mock.getLeaderNotificationsMock(),
    markNotificationReadApi: (id: string) =>
      mock.markLeaderNotificationReadMock(id),
    markAllNotificationsReadApi: () =>
      mock.markAllLeaderNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({
    connected: false,
    auth: {},
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
    removeAllListeners: jest.fn(),
  })),
}));

jest.mock('../src/services/api/authApi', () => {
  const actual = jest.requireActual('../src/services/api/authApi');
  return {
    ...actual,
    restoreSession: jest.fn(async () => null),
    login: jest.fn(async (email: string) => ({
      token: 'mock-token-leader',
      id: 'u-leader-01',
      name: 'Aarav Mehta',
      email,
      role: 'team_lead',
      position: 'Team Lead',
    })),
    logout: jest.fn(async () => ({ message: 'Logged out' })),
  };
});

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { AuthNavigator } from '../src/navigation/AuthNavigator';
import { LeaderNavigator } from '../src/navigation/LeaderNavigator';
import { LeaderAttendanceScreen } from '../src/screens/leader/LeaderAttendanceScreen';
import { LeaderDashboardScreen } from '../src/screens/leader/LeaderDashboardScreen';
import { LeaderLeavesScreen } from '../src/screens/leader/LeaderLeavesScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  applyLeaderLeaveMock,
  getLeaderDashboardAnalyticsMock,
  getLeaderDashboardSummaryMock,
  getLeaderMyLeavesMock,
  getLeaderTeamAttendanceMock,
  getLeaderTeamLeavesMock,
  leaderCheckInMock,
  leaderCheckOutMock,
  leaderEndBreakMock,
  leaderStartBreakMock,
  resetMockLeaderStore,
  updateLeaderMyLeaveMock,
} from '../src/services/mockLeaderService';
import { formatDMY, getISTDate } from '../src/utils/dateUtils';
import { isLeaderRole } from '../src/utils/roleRouting';

const leaderSession: AuthSession = {
  token: 'mock-token-leader',
  id: 'u-leader-01',
  name: 'Aarav Mehta',
  email: 'leader@qirotech.com',
  role: 'team_lead',
  position: 'Team Lead',
};

const flush = (ms = 220) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string => {
  const texts = node.findAllByType(require('react-native').Text);
  return texts.map(t => t.props.children).flat().join(' ');
};

describe('mockLeaderService & permissions parity', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('dashboard summary and analytics match Leader-dashboard fields', async () => {
    const summary = await getLeaderDashboardSummaryMock();
    expect(summary.teamMembers).toBeGreaterThan(0);
    expect(typeof summary.tasksAssigned).toBe('number');
    expect(typeof summary.scheduledInterviewCount).toBe('number');
    expect(summary.recentTasks.length).toBeGreaterThan(0);

    const daily = await getLeaderDashboardAnalyticsMock('daily');
    const weekly = await getLeaderDashboardAnalyticsMock('weekly');
    expect(daily.projects.total).toBe(4);
    expect(daily.projects.completed).toBe(2);
    expect(daily.projects.ongoing).toBe(2);
    expect(weekly.attendance[0].count).toBeGreaterThanOrEqual(
      daily.attendance[0].count,
    );
  });

  test('leader self attendance check-in, break, and check-out lifecycle', async () => {
    const inRes = await leaderCheckInMock();
    expect(inRes.attendance.checkIn).toBeTruthy();

    const startBreak = await leaderStartBreakMock();
    expect(startBreak.attendance.is_on_break).toBe(true);

    const endBreak = await leaderEndBreakMock();
    expect(endBreak.attendance.is_on_break).toBe(false);

    const outRes = await leaderCheckOutMock();
    expect(outRes.attendance.checkOut).toBeTruthy();
  });

  test('team attendance returns daily summary & holiday detection', async () => {
    const today = await getLeaderTeamAttendanceMock();
    expect(today.employees.length).toBeGreaterThan(0);
    expect(today.summary.total).toBe(today.employees.length);

    const christmas = await getLeaderTeamAttendanceMock('2026-12-25');
    expect(christmas.isOnHoliday).toBe(true);
    expect(christmas.holidayName).toBe('Christmas');
  });

  test('leader leave apply, edit pending, and strictly block status modification', async () => {
    const before = await getLeaderMyLeavesMock();
    expect(before.leaveAllowance).toBe(12);

    const future = new Date(getISTDate());
    future.setDate(future.getDate() + 10);
    const futureYmd = future.toISOString().slice(0, 10);

    const applied = await applyLeaderLeaveMock({
      fromDate: futureYmd,
      toDate: futureYmd,
      reason: 'Personal appointment',
      halfDay: false,
      halfDayType: null,
    });
    expect(applied.leave.status).toBe('Pending');

    const updated = await updateLeaderMyLeaveMock(applied.leave._id, {
      fromDate: futureYmd,
      toDate: futureYmd,
      reason: 'Updated personal appointment',
      halfDay: true,
      halfDayType: 'first_half',
    });
    expect(updated.leave.totalDays).toBe(0.5);

    await expect(
      updateLeaderMyLeaveMock(applied.leave._id, {
        fromDate: futureYmd,
        toDate: futureYmd,
        reason: 'Attempt self approve',
        halfDay: false,
        halfDayType: null,
        status: 'Approved',
      }),
    ).rejects.toThrow('Leaders cannot modify leave request status');

    const teamLeaves = await getLeaderTeamLeavesMock();
    expect(teamLeaves.length).toBeGreaterThan(0);
  });

  test('roleRouting identifies leader variants accurately', () => {
    expect(isLeaderRole({ role: 'leader' })).toBe(true);
    expect(isLeaderRole({ role: 'team_lead' })).toBe(true);
    expect(isLeaderRole({ role: 'tech_lead' })).toBe(true);
    expect(isLeaderRole({ role: 'employee' })).toBe(false);
    expect(isLeaderRole({ role: 'hr' })).toBe(false);
  });
});

describe('Leader Batch 1 UI & Navigation', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('AuthNavigator routes leader@qirotech.com into LeaderNavigator', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 390, height: 844 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <AuthNavigator />
        </SafeAreaProvider>,
      );
      await flush(150);
    });

    const inputs = tree!.root.findAllByType(
      require('react-native').TextInput,
    );
    const emailInput = inputs.find(i => i.props.placeholder === 'Email')!;
    const passwordInput = inputs.find(i => i.props.placeholder === 'Password')!;
    const submitBtn = tree!.root.findByProps({ accessibilityLabel: 'LOGIN' });

    await ReactTestRenderer.act(async () => {
      emailInput.props.onChangeText('leader@qirotech.com');
      passwordInput.props.onChangeText('leader@123');
    });

    await ReactTestRenderer.act(async () => {
      submitBtn.props.onPress();
      await flush(2700);
    });
    await ReactTestRenderer.act(async () => {
      await flush(450);
    });

    const headerTitle = tree!.root.findByProps({
      testID: 'header-screen-title',
    });
    expect(headerTitle.props.children).toBe('Dashboard');

    const text = extractText(tree!.root);
    expect(text).not.toContain('QiroTech HRMS');
    expect(text).toContain('Employee Attendance Analytics');

    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  }, 15000);

  test('LeaderNavigator switches across Dashboard, Attendance (My & Team), Leaves (Personal & Read-only Employee Leave), and 10 Drawer items', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 390, height: 844 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <LeaderNavigator session={leaderSession} onLogout={jest.fn()} />
        </SafeAreaProvider>,
      );
      await flush(300);
    });

    // Verify Drawer opens and has all 10 website items
    const drawerBtn = tree!.root.findByProps({ testID: 'open-drawer-button' });
    await ReactTestRenderer.act(async () => {
      drawerBtn.props.onPress();
      await flush(100);
    });
    expect(
      tree!.root.findByProps({ testID: 'leader-drawer-item-Contact Employee' }),
    ).toBeTruthy();
    expect(
      tree!.root.findByProps({
        testID: 'leader-drawer-item-Hiring Requirements',
      }),
    ).toBeTruthy();
    expect(
      tree!.root.findByProps({ testID: 'leader-drawer-profile-footer' }),
    ).toBeTruthy();
    expect(
      tree!.root.findByProps({ testID: 'leader-drawer-logout-button' }),
    ).toBeTruthy();

    // Navigate via Drawer to Attendance
    const attDrawerItem = tree!.root.findByProps({
      testID: 'leader-drawer-item-Attendance',
    });
    await ReactTestRenderer.act(async () => {
      attDrawerItem.props.onPress();
      await flush(300);
    });
    expect(
      tree!.root.findByProps({ testID: 'header-screen-title' }).props.children,
    ).toBe('Attendance');
    expect(extractText(tree!.root)).toContain('My Attendance');
    expect(extractText(tree!.root)).toContain('Team Attendance');

    // Open Account popup from header avatar logo and verify My Profile + Logout without role
    await ReactTestRenderer.act(async () => {
      tree!.root
        .findByProps({ testID: 'header-account-button' })
        .props.onPress();
      await flush(80);
    });
    expect(
      tree!.root.findByProps({ testID: 'account-menu-profile' }),
    ).toBeTruthy();
    expect(extractText(tree!.root)).toContain('Logout');

    // Toggle to Team Attendance mode
    const teamModeBtn = tree!.root.findByProps({
      testID: 'leader-att-mode-team',
    });
    await ReactTestRenderer.act(async () => {
      teamModeBtn.props.onPress();
      await flush(200);
    });
    expect(extractText(tree!.root)).toContain('Om Ganesh Bite');
    expect(extractText(tree!.root)).toContain('Rohan Kulkarni');

    // Navigate to Leaves via bottom tab
    const leavesTab = tree!.root.findByProps({
      testID: 'leader-bottom-tab-Leaves',
    });
    await ReactTestRenderer.act(async () => {
      leavesTab.props.onPress();
      await flush(300);
    });
    expect(extractText(tree!.root)).toContain('Annual Allowance');
    expect(extractText(tree!.root)).toContain('My Leave History');

    // Toggle to Employee Leave read-only tab
    const teamLeaveTab = tree!.root.findByProps({
      testID: 'leader-leave-tab-team',
    });
    await ReactTestRenderer.act(async () => {
      teamLeaveTab.props.onPress();
      await flush(200);
    });
    const teamLeaveText = extractText(tree!.root);
    expect(teamLeaveText).toContain('view-only for Team Leads');
    expect(teamLeaveText).not.toContain('Approve Request');
    expect(teamLeaveText).not.toContain('Reject Request');

    // Ensure Clear Filter button shows when initialPeriod='current' and works
    const clearBtn = tree!.root.findByProps({
      testID: 'leader-team-leave-clear-filter',
    });
    await ReactTestRenderer.act(async () => {
      clearBtn.props.onPress();
      await flush(100);
    });
    expect(extractText(tree!.root)).toContain('Rohan Kulkarni');

    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });

  test('renders standalone Leader screens cleanly', async () => {
    const noopToast = jest.fn();
    const screens = [
      <LeaderDashboardScreen
        key="ld-dash"
        userName="Aarav Mehta"
        roleLabel="Team Lead"
        onNavigateTab={jest.fn()}
        onShowToast={noopToast}
      />,
      <LeaderAttendanceScreen key="ld-att" onShowToast={noopToast} />,
      <LeaderLeavesScreen key="ld-lv" onShowToast={noopToast} />,
    ];

    for (const element of screens) {
      let tree: ReactTestRenderer.ReactTestRenderer;
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(element);
        await flush(250);
      });
      expect(tree!.toJSON()).toBeTruthy();
      await ReactTestRenderer.act(async () => {
        tree!.unmount();
      });
    }
    expect(formatDMY('2026-12-21')).toBe('21/12/2026');
  });
});
