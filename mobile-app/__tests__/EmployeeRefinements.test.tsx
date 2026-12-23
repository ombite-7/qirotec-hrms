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
    employeeCheckInApi: () => mock.employeeCheckInMock(),
    employeeCheckOutApi: () => mock.employeeCheckOutMock(),
    employeeStartBreakApi: () => mock.employeeStartBreakMock(),
    employeeEndBreakApi: () => mock.employeeEndBreakMock(),
    getTodayCelebrationsApi: () => mock.getTodayCelebrationsMock(),
    getEmployeeTasksApi: () => mock.getEmployeeTasksMock(),
    updateEmployeeTaskStatusApi: (id: string, status: any, extra?: any) =>
      mock.updateEmployeeTaskStatusMock(id, { status, ...extra }),
    getEmployeeProjectsApi: () => mock.getEmployeeProjectsMock(),
    getEmployeeTeamsApi: () => mock.getEmployeeTeamsMock(),
    getEmployeeIssuesApi: () => mock.getEmployeeIssuesMock(),
    getEmployeeIssueRecipientsApi: () => mock.getEmployeeIssueRecipientsMock(),
    createEmployeeIssueApi: (p: any) => mock.raiseEmployeeIssueMock(p),
    updateEmployeeIssueApi: (id: string, p: any) =>
      mock.updateEmployeeIssueMock(id, p),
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
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { EmployeeDrawer } from '../src/components/common/EmployeeDrawer';
import { EmployeeNavigator } from '../src/navigation/EmployeeNavigator';
import { EmployeeAttendanceScreen } from '../src/screens/employee/EmployeeAttendanceScreen';
import { EmployeeDashboardScreen } from '../src/screens/employee/EmployeeDashboardScreen';
import { EmployeeIssuesScreen } from '../src/screens/employee/EmployeeIssuesScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  getEmployeeIssuesMock,
  raiseEmployeeIssueMock,
  resetMockEmployeeStore,
} from '../src/services/mockEmployeeService';

const employeeSession: AuthSession = {
  token: 'mock-token-emp',
  id: 'u-emp-01',
  name: 'Sneha Nair',
  email: 'employee@qirotech.com',
  role: 'employee',
  position: 'Software Engineer',
};

describe('Employee UI Refinements & Issues module', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('Side drawer renders the exact 9 website sidebar options plus bottom profile and sign out', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeDrawer
            visible
            activeTab="dashboard"
            userName="Sneha Nair"
            userEmail="employee@qirotech.com"
            onSelectTab={jest.fn()}
            onLogout={jest.fn()}
            onClose={jest.fn()}
          />,
        );
      });

      const expectedIds = [
        'drawer-item-dashboard',
        'drawer-item-attendance',
        'drawer-item-tasks',
        'drawer-item-projects',
        'drawer-item-teams',
        'drawer-item-worklogs',
        'drawer-item-issues',
        'drawer-item-leaves',
        'drawer-item-profile',
      ];
      expectedIds.forEach(id => {
        expect(tree!.root.findByProps({ testID: id })).toBeTruthy();
      });

      expect(
        tree!.root.findByProps({ testID: 'drawer-profile-footer' }),
      ).toBeTruthy();
      expect(
        tree!.root.findByProps({ testID: 'drawer-logout-button' }),
      ).toBeTruthy();
      expect(
        tree!.root.findAllByProps({ testID: 'drawer-item-contacts' }).length,
      ).toBe(0);
      expect(
        tree!.root.findAllByProps({ testID: 'drawer-item-notifications' }).length,
      ).toBe(0);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('Dashboard shows exactly the 4 requested KPI cards without Remaining Leave Balance', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeDashboardScreen
            userName="Sneha Nair"
            onNavigateTab={jest.fn()}
            onShowToast={jest.fn()}
          />,
        );
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });

      const hasText = (text: string) =>
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' && node.children[0] === text,
        ).length > 0;

      expect(hasText('Present Days This Month')).toBe(true);
      expect(hasText('Pending Leave Applications')).toBe(true);
      expect(hasText('Completed Tasks')).toBe(true);
      expect(hasText('Assigned Projects')).toBe(true);
      expect(hasText('Remaining Leave Balance')).toBe(false);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('Attendance renders Check In alongside Take Break and removes snapshot & No Record panels', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeAttendanceScreen onShowToast={jest.fn()} />,
        );
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });

      expect(
        tree!.root.findByProps({ testID: 'attendance-checkin-btn' }),
      ).toBeTruthy();
      expect(
        tree!.root.findByProps({ testID: 'attendance-break-btn' }),
      ).toBeTruthy();

      const hasText = (text: string) =>
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' && node.children[0] === text,
        ).length > 0;

      expect(hasText('CHECK-IN')).toBe(false);
      expect(hasText('CHECK-OUT')).toBe(false);
      expect(hasText('BREAKS')).toBe(false);
      expect(hasText('No Record')).toBe(false);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('Issues & Blockers screen, mock service, and Drawer navigation to Issues work end-to-end', async () => {
    const initialIssues = await getEmployeeIssuesMock();
    expect(initialIssues.length).toBe(0);

    const created = await raiseEmployeeIssueMock({
      title: 'Build error on staging',
      description: 'Auth token refresh failing on cold boot',
      projectId: 'p-1',
    });
    expect(created.status).toBe('Open');

    resetMockEmployeeStore();

    let issueTree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        issueTree = ReactTestRenderer.create(
          <EmployeeIssuesScreen onShowToast={jest.fn()} />,
        );
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });

      expect(
        issueTree!.root.findByProps({ testID: 'open-raise-issue-btn' }),
      ).toBeTruthy();
      expect(
        issueTree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'No issues found.',
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      if (issueTree) {
        await ReactTestRenderer.act(async () => {
          issueTree!.unmount();
        });
      }
    }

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
            <EmployeeNavigator session={employeeSession} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 450));
      });

      await ReactTestRenderer.act(async () => {
        navTree!.root
          .findByProps({ testID: 'open-drawer-button' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        navTree!.root
          .findByProps({ testID: 'drawer-item-issues' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });

      expect(
        navTree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Raise Ticket',
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      if (navTree) {
        await ReactTestRenderer.act(async () => {
          navTree!.unmount();
        });
      }
    }
  });
});
