jest.mock('../src/services/api/hrApi', () => {
  const actual = jest.requireActual('../src/services/api/hrApi');
  const mock = jest.requireActual('../src/services/mockHRService');
  return {
    ...actual,
    getHRDashboardSummaryApi: () => mock.getHRDashboardSummaryMock(),
    getHRAttendanceByDateApi: (d: string) =>
      mock.getHRAttendanceByDateMock(d),
    getHRAttendanceRangeApi: (s: string, e: string) =>
      mock.getHRAttendanceRangeMock(s, e),
    hrCheckInApi: async () => (await mock.hrCheckInMock()).attendance,
    hrCheckOutApi: async () => (await mock.hrCheckOutMock()).attendance,
    hrStartBreakApi: async () => (await mock.hrStartBreakMock()).attendance,
    hrEndBreakApi: async () => (await mock.hrEndBreakMock()).attendance,
    getHRHolidaysRangeApi: (s: string, e: string) =>
      mock.getHRHolidaysRangeMock(s, e),
    getHRCelebrationsApi: () => mock.getHRCelebrationsMock(),
    getHRMyLeavesForCalendarApi: async () =>
      (await mock.getHRMyLeavesMock()).leaves,
    getHRManagedUsersApi: () => mock.getHRManagedUsersMock(),
    getHRReportingAuthoritiesApi: () => mock.getHRReportingAuthoritiesMock(),
    createHRManagedUserApi: (p: any) => mock.createHRManagedUserMock(p),
    updateHRManagedUserApi: (id: string, p: any) =>
      mock.updateHRManagedUserMock(id, p),
    deleteHRManagedUserApi: (id: string) => mock.deleteHRManagedUserMock(id),
    getHROrgAttendanceApi: (d: string) => mock.getHROrgAttendanceMock(d),
    getHRWorkLogsApi: (d?: string, u?: string) =>
      mock.getHRWorkLogsMock(d, u),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockHRService');
  return {
    getNotificationsApi: () => mock.getHRNotificationsMock(),
    markNotificationReadApi: (id: string) =>
      mock.markHRNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllHRNotificationsReadMock(),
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
      token: 'mock-token-hr',
      id: 'u-hr-01',
      name: 'Priya Shah',
      email,
      role: 'hr',
      position: 'HR',
    })),
    logout: jest.fn(async () => ({ message: 'Logged out' })),
  };
});

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { HR_DRAWER_ITEMS } from '../src/components/hr/HRDrawer';
import { AuthNavigator } from '../src/navigation/AuthNavigator';
import { HRNavigator } from '../src/navigation/HRNavigator';
import { AuthSession } from '../src/services/mockAuthService';
import {
  applyHRLeaveMock,
  getHRDashboardSummaryMock,
  getHRManagedLeavesMock,
  getHROrgAttendanceMock,
  getHRPresenceReportMock,
  hrCheckInMock,
  hrCheckOutMock,
  hrEndBreakMock,
  hrStartBreakMock,
  resetMockHRStore,
  updateHRManagedLeaveStatusMock,
} from '../src/services/mockHRService';

const hrSession: AuthSession = {
  token: 'mock-token-hr',
  id: 'u-hr-01',
  name: 'Priya Shah',
  email: 'hr@qirotech.com',
  role: 'hr',
  position: 'HR',
};

const flush = (ms = 220) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string => {
  const texts = node.findAllByType(require('react-native').Text);
  return texts.map(t => t.props.children).flat().join(' ');
};

describe('mockHRService Batch 1 workflows', () => {
  beforeEach(() => {
    resetMockHRStore();
  });

  test('HR drawer contains exact 11 website sidebar items', () => {
    expect(HR_DRAWER_ITEMS.length).toBe(11);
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

  test('HR dashboard summary, self attendance & breaks lifecycle', async () => {
    const summary = await getHRDashboardSummaryMock('Priya Shah');
    expect(summary.employeesCount).toBeGreaterThan(0);
    expect(summary.pendingLeaveRequestsCount).toBeGreaterThan(0);

    const checkIn = await hrCheckInMock();
    expect(checkIn.attendance.checkIn).toBeTruthy();

    const brkStart = await hrStartBreakMock();
    expect(brkStart.attendance.is_on_break).toBe(true);

    const brkEnd = await hrEndBreakMock();
    expect(brkEnd.attendance.is_on_break).toBe(false);

    const checkOut = await hrCheckOutMock();
    expect(checkOut.attendance.checkOut).toBeTruthy();
  });

  test('HR can apply personal leave and Approve/Reject employee leaves', async () => {
    const applied = await applyHRLeaveMock({
      fromDate: '2026-12-29',
      toDate: '2026-12-29',
      leaveType: 'Casual',
      reason: 'Personal errand',
      halfDay: true,
      halfDayType: 'first_half',
    });
    expect(applied.totalDays).toBe(0.5);

    const managed = await getHRManagedLeavesMock();
    const pending = managed.find(l => l.status === 'Pending')!;
    const approved = await updateHRManagedLeaveStatusMock(
      pending._id,
      'Approved',
      'Approved by HR',
    );
    expect(approved.status).toBe('Approved');
    expect(approved.approvalRemarks).toBe('Approved by HR');
  });

  test('HR org attendance splits Employee, Team Lead, and Tech Lead + presence report', async () => {
    const rows = await getHROrgAttendanceMock();
    expect(rows.some(r => r.user.role === 'employee')).toBe(true);
    expect(rows.some(r => r.user.role === 'team_lead')).toBe(true);
    expect(rows.some(r => r.user.role === 'tech_lead')).toBe(true);

    const report = await getHRPresenceReportMock();
    expect(report.totalHeadcount).toBe(rows.length);
    expect(report.byCategory.map(c => c.label)).toEqual([
      'Employee',
      'Team Lead',
      'Tech Lead',
    ]);
  });
});

describe('HR Batch 1 UI & Navigation', () => {
  beforeEach(() => {
    resetMockHRStore();
  });

  test('AuthNavigator routes hr@qirotech.com to HRNavigator', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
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
      });
      await ReactTestRenderer.act(async () => {
        await flush(120);
      });

      const inputs = tree!.root.findAllByType(
        require('react-native').TextInput,
      );
      const emailInput = inputs.find(i => i.props.placeholder === 'Email')!;
      const passwordInput = inputs.find(
        i => i.props.placeholder === 'Password',
      )!;
      const submitBtn = tree!.root.findByProps({
        accessibilityLabel: 'LOGIN',
      });

      await ReactTestRenderer.act(async () => {
        emailInput.props.onChangeText('hr@qirotech.com');
        passwordInput.props.onChangeText('hr@123');
      });
      await ReactTestRenderer.act(async () => {
        submitBtn.props.onPress();
        await flush(2700);
      });
      await ReactTestRenderer.act(async () => {
        await flush(350);
      });

      const text = extractText(tree!.root);
      expect(text).toContain('HR Management Hub');
      expect(text).toContain('Pending Leave Requests');
      expect(text).toContain('Pending Profile Verification');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  }, 15000);

  test('HRNavigator navigates Dashboard -> Leaves (Personal & Employee Approve/Reject) -> Org Attendance & Presence Report', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: 390, height: 844 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }}
          >
            <HRNavigator session={hrSession} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
      });
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });

      // Drawer shows bottom profile & sign out + all 11 items
      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'open-drawer-button' }).props.onPress();
      });
      expect(
        tree!.root.findByProps({ testID: 'hr-drawer-profile-footer' }),
      ).toBeTruthy();
      expect(
        tree!.root.findByProps({ testID: 'hr-drawer-logout-button' }),
      ).toBeTruthy();
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'hr-close-drawer-button' })
          .props.onPress();
      });

      // Hub shortcut -> Pending Leaves -> Employee Leaves tab
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'hr-hub-pending-leaves-btn' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });
      const lvText = extractText(tree!.root);
      expect(lvText).toContain('Employee Leave Management');
      expect(lvText).toContain('Approve');
      expect(lvText).toContain('Reject');

      // Org Attendance -> Presence Report tab
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'hr-bottom-tab-Employee Attendance' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });
      expect(extractText(tree!.root)).toContain('Team Lead');
      expect(extractText(tree!.root)).toContain('Tech Lead');

      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'hr-org-att-tab-report' })
          .props.onPress();
      });
      expect(extractText(tree!.root)).toContain('Overall Presence Rate');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  }, 15000);
});
