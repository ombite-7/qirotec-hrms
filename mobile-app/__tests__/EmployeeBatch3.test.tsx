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
import { EmployeeNavigator } from '../src/navigation/EmployeeNavigator';
import { EmployeeContactsScreen } from '../src/screens/employee/EmployeeContactsScreen';
import { EmployeeNotificationsScreen } from '../src/screens/employee/EmployeeNotificationsScreen';
import { EmployeeTeamsScreen } from '../src/screens/employee/EmployeeTeamsScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  getEmployeeTeamsMock,
  getNotificationsMock,
  markAllNotificationsReadMock,
  markNotificationReadMock,
  resetMockEmployeeStore,
  searchEmployeeContactsMock,
} from '../src/services/mockEmployeeService';

const employeeSession: AuthSession = {
  token: 'mock-token-emp',
  id: 'u-emp-01',
  name: 'Sneha Nair',
  email: 'employee@qirotech.com',
  role: 'employee',
  position: 'Software Engineer',
};

describe('mockEmployeeService Batch 3 workflows', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('getEmployeeTeamsMock returns employee teams with leader and collaborators', async () => {
    const teams = await getEmployeeTeamsMock();
    expect(teams.length).toBeGreaterThanOrEqual(2);
    expect(teams[0].leader?.name).toBeTruthy();
    expect(teams[0].members.length).toBeGreaterThan(0);
  });

  test('searchEmployeeContactsMock filters personnel directory by name, department, phone, or email', async () => {
    const all = await searchEmployeeContactsMock('');
    expect(all.length).toBeGreaterThanOrEqual(5);
    expect(all.some(e => e.role === 'admin' || e.role === 'manager')).toBe(
      false,
    );

    const byDept = await searchEmployeeContactsMock('Design');
    expect(byDept.length).toBe(1);
    expect(byDept[0].name).toBe('Neha Joshi');

    const byPhone = await searchEmployeeContactsMock('9876543210');
    expect(byPhone.length).toBe(1);
    expect(byPhone[0].email).toBe('employee@qirotech.com');

    const none = await searchEmployeeContactsMock('nonexistent-xyz');
    expect(none.length).toBe(0);
  });

  test('notifications mark read and mark all read update unread counts', async () => {
    const initial = await getNotificationsMock();
    const unread = initial.filter(n => !n.readStatus);
    expect(unread.length).toBeGreaterThan(0);

    await markNotificationReadMock(unread[0]._id);
    const afterOne = await getNotificationsMock();
    expect(afterOne.filter(n => !n.readStatus).length).toBe(
      unread.length - 1,
    );

    await markAllNotificationsReadMock();
    const afterAll = await getNotificationsMock();
    expect(afterAll.filter(n => !n.readStatus).length).toBe(0);
  });
});

describe('Employee Batch 3 screens, drawer, and deep links', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('renders EmployeeTeamsScreen cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeTeamsScreen onShowToast={jest.fn()} />,
        );
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(tree!.toJSON()).toBeTruthy();
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('renders EmployeeContactsScreen cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeContactsScreen onShowToast={jest.fn()} />,
        );
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(tree!.toJSON()).toBeTruthy();
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('renders EmployeeNotificationsScreen and handles notification clicks', async () => {
    const items = await getNotificationsMock();
    const onMarkRead = jest.fn();
    const onNotificationNavigate = jest.fn();

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeNotificationsScreen
            notifications={items}
            onMarkRead={onMarkRead}
            onMarkAllRead={jest.fn()}
            onRefresh={jest.fn()}
            onNotificationNavigate={onNotificationNavigate}
          />,
        );
      });

      const firstNotifBtn = tree!.root.findByProps({
        accessibilityLabel: `Open notification: ${items[0].message}`,
      });
      await ReactTestRenderer.act(async () => {
        firstNotifBtn.props.onPress();
      });

      expect(onMarkRead).toHaveBeenCalledWith(items[0]._id);
      expect(onNotificationNavigate).toHaveBeenCalledWith(items[0]);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('EmployeeDrawer navigates to Teams, Contacts, Notifications and notification deep-links navigate to Tasks', async () => {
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
            <EmployeeNavigator session={employeeSession} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
        await new Promise<void>(resolve => setTimeout(resolve, 450));
      });

      // Open Employee Side Drawer
      const openDrawerBtn = tree!.root.findByProps({
        testID: 'open-drawer-button',
      });
      await ReactTestRenderer.act(async () => {
        openDrawerBtn.props.onPress();
      });

      // Navigate to My Teams via Drawer
      const teamsItem = tree!.root.findByProps({
        testID: 'drawer-item-teams',
      });
      await ReactTestRenderer.act(async () => {
        teamsItem.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 300));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'My Teams',
        ).length,
      ).toBeGreaterThan(0);

      // Open More sheet and navigate to Contact Employee
      const moreTab = tree!.root.findByProps({
        testID: 'employee-tab-more',
      });
      await ReactTestRenderer.act(async () => {
        moreTab.props.onPress();
      });
      const contactsItem = tree!.root.findByProps({
        testID: 'more-module-contacts',
      });
      await ReactTestRenderer.act(async () => {
        contactsItem.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Contact Employee',
        ).length,
      ).toBeGreaterThan(0);

      // Open More sheet, navigate to Notifications, and tap Task notification deep link
      await ReactTestRenderer.act(async () => {
        moreTab.props.onPress();
      });
      const notifItem = tree!.root.findByProps({
        testID: 'more-module-notifications',
      });
      await ReactTestRenderer.act(async () => {
        notifItem.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 250));
      });

      const taskNotifBtn = tree!.root.findByProps({
        accessibilityLabel:
          'Open notification: New task assigned: Build Task Stages, Completion Modal, and Hourly Work Activity Log Timeline.',
      });
      await ReactTestRenderer.act(async () => {
        taskNotifBtn.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'My Tasks',
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });
});
