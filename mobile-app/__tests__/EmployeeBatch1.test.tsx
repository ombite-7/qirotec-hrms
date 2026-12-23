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
    getEmployeeLeavesApi: () => mock.getEmployeeLeavesMock(),
    applyEmployeeLeaveApi: (p: any) => mock.applyEmployeeLeaveMock(p),
    updateEmployeeLeaveApi: (id: string, p: any) =>
      mock.updateEmployeeLeaveMock(id, p),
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
import { EmployeeAttendanceScreen } from '../src/screens/employee/EmployeeAttendanceScreen';
import { EmployeeDashboardScreen } from '../src/screens/employee/EmployeeDashboardScreen';
import { EmployeeHolidaysScreen } from '../src/screens/employee/EmployeeHolidaysScreen';
import { EmployeeLeavesScreen } from '../src/screens/employee/EmployeeLeavesScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  applyEmployeeLeaveMock,
  employeeCheckInMock,
  employeeCheckOutMock,
  employeeEndBreakMock,
  employeeStartBreakMock,
  getEmployeeDashboardMock,
  getEmployeeHolidaysRangeMock,
  getEmployeeLeavesMock,
  resetMockEmployeeStore,
  updateEmployeeLeaveMock,
} from '../src/services/mockEmployeeService';
import {
  calcTotalDays,
  convertDMYToYMD,
  getMonthCalendarCells,
} from '../src/utils/dateUtils';

const employeeSession: AuthSession = {
  token: 'mock-token-emp',
  id: 'u-emp-01',
  name: 'Sneha Nair',
  email: 'employee@qirotech.com',
  role: 'employee',
  position: 'Software Engineer',
};

describe('dateUtils helpers', () => {
  test('calcTotalDays and convertDMYToYMD handle valid and invalid inputs', () => {
    expect(convertDMYToYMD('25/12/2026')).toBe('2026-12-25');
    expect(convertDMYToYMD('invalid')).toBe('');
    expect(calcTotalDays('2026-12-20', '2026-12-22')).toBe(3);
    expect(calcTotalDays('2026-12-22', '2026-12-20')).toBe(0);
  });

  test('getMonthCalendarCells includes leading nulls and all days in month', () => {
    const cells = getMonthCalendarCells(2026, 11); // December 2026 (starts on Tuesday = 2)
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBeNull();
    expect(cells[2]).toBe('2026-12-01');
    expect(cells[cells.length - 1]).toBe('2026-12-31');
  });
});

describe('mockEmployeeService workflows', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('attendance check-in, break lifecycle, and check-out flow', async () => {
    const checkedIn = await employeeCheckInMock();
    expect(checkedIn.checkIn).toBeTruthy();
    expect(checkedIn.checkOut).toBeNull();
    expect(checkedIn.is_on_break).toBe(false);

    const onBreak = await employeeStartBreakMock();
    expect(onBreak.is_on_break).toBe(true);
    expect(onBreak.breaks.length).toBe(1);
    expect(onBreak.breaks[0].end).toBeNull();

    const resumed = await employeeEndBreakMock();
    expect(resumed.is_on_break).toBe(false);
    expect(resumed.breaks[0].end).toBeTruthy();
    expect(resumed.total_break_minutes).toBeGreaterThanOrEqual(1);

    const checkedOut = await employeeCheckOutMock();
    expect(checkedOut.checkOut).toBeTruthy();
  });

  test('applyEmployeeLeaveMock and updateEmployeeLeaveMock manage pending leave entries', async () => {
    const initial = await getEmployeeLeavesMock();
    const initialCount = initial.leaves.length;

    const created = await applyEmployeeLeaveMock({
      fromDate: '2026-12-28',
      toDate: '2026-12-29',
      leaveType: 'Casual',
      reason: 'Personal travel',
      halfDay: false,
      halfDayType: null,
    });
    expect(created.status).toBe('Pending');
    expect(created.totalDays).toBe(2);

    const updated = await updateEmployeeLeaveMock(created._id, {
      reason: 'Updated personal travel reason',
      halfDay: true,
      halfDayType: 'first_half',
      toDate: '2026-12-28',
    });
    expect(updated.reason).toBe('Updated personal travel reason');
    expect(updated.totalDays).toBe(0.5);

    const after = await getEmployeeLeavesMock();
    expect(after.leaves.length).toBe(initialCount + 1);
  });

  test('getEmployeeDashboardMock and getEmployeeHolidaysRangeMock return expected structures', async () => {
    const dashboard = await getEmployeeDashboardMock('Sneha Nair');
    expect(dashboard.summary.todayStatus).toBeDefined();
    expect(typeof dashboard.summary.tasksAssigned).toBe('number');
    expect(Array.isArray(dashboard.leaves)).toBe(true);
    expect(Array.isArray(dashboard.tasks)).toBe(true);

    const holidays = await getEmployeeHolidaysRangeMock('2026-12-01', '2026-12-31');
    expect(holidays.some(h => h.type === 'WEEKEND')).toBe(true);
    expect(holidays.some(h => h.type === 'CUSTOM' && h.description === 'Christmas Day')).toBe(true);
  });
});

describe('Employee Batch 1 screens render cleanly', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('renders EmployeeNavigator cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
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
      await new Promise<void>(resolve => setTimeout(resolve, 400));
    });
    expect(tree!.toJSON()).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });

  test('renders EmployeeDashboardScreen, EmployeeAttendanceScreen, EmployeeLeavesScreen, and EmployeeHolidaysScreen cleanly', async () => {
    const noopToast = jest.fn();
    const screens = [
      <EmployeeDashboardScreen
        key="dash"
        userName="Sneha Nair"
        onNavigateTab={jest.fn()}
        onShowToast={noopToast}
      />,
      <EmployeeAttendanceScreen key="att" onShowToast={noopToast} />,
      <EmployeeLeavesScreen key="lv" />,
      <EmployeeHolidaysScreen key="hol" onShowToast={noopToast} />,
    ];

    for (const element of screens) {
      let tree: ReactTestRenderer.ReactTestRenderer;
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(element);
        await new Promise<void>(resolve => setTimeout(resolve, 400));
      });
      expect(tree!.toJSON()).toBeTruthy();
      await ReactTestRenderer.act(async () => {
        tree!.unmount();
      });
    }
  });
});
