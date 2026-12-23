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
    getEmployeeWorkLogsApi: (params?: any) => mock.getWorkLogsMock(params),
    getEmployeeWorkLogAvailabilityApi: (d: string) =>
      mock.getWorkLogAvailabilityMock(d),
    addEmployeeWorkLogEntryApi: (p: any) => mock.addWorkLogEntryMock(p),
    updateEmployeeWorkLogEntryApi: (u: string, e: string, p: any) =>
      mock.updateWorkLogEntryMock(u, e, p),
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
import { EmployeeProjectActivityModal } from '../src/components/employee/EmployeeProjectActivityModal';
import { EmployeeNavigator } from '../src/navigation/EmployeeNavigator';
import { EmployeeProjectsScreen } from '../src/screens/employee/EmployeeProjectsScreen';
import { EmployeeTasksScreen } from '../src/screens/employee/EmployeeTasksScreen';
import { EmployeeWorkLogsScreen } from '../src/screens/employee/EmployeeWorkLogsScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  addWorkLogEntryMock,
  getEmployeeProjectsMock,
  getEmployeeTasksMock,
  getWorkLogAvailabilityMock,
  getWorkLogsMock,
  resetMockEmployeeStore,
  updateEmployeeTaskStatusMock,
  updateWorkLogEntryMock,
  WORK_LOG_TIME_SLOTS,
} from '../src/services/mockEmployeeService';
import { getTodayISTKey } from '../src/utils/dateUtils';

const employeeSession: AuthSession = {
  token: 'mock-token-emp',
  id: 'u-emp-01',
  name: 'Sneha Nair',
  email: 'employee@qirotech.com',
  role: 'employee',
  position: 'Software Engineer',
};

describe('mockEmployeeService Batch 2 workflows', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('Task status updates handle completion details, reverting, and project progress', async () => {
    const initialTasks = await getEmployeeTasksMock();
    const targetTask = initialTasks.find(t => t._id === 't-2');
    expect(targetTask).toBeDefined();

    const completed = await updateEmployeeTaskStatusMock('t-2', {
      status: 'Completed',
      completionDescription: 'Finished Attendance IST thresholds and modals',
      deployedLink: 'https://hrms-mobile-preview.qirotec.com/attendance',
    });
    expect(completed.status).toBe('Completed');
    expect(completed.completedAt).toBeTruthy();
    expect(completed.completionDescription).toBe(
      'Finished Attendance IST thresholds and modals',
    );
    expect(completed.deployedLink).toBe(
      'https://hrms-mobile-preview.qirotec.com/attendance',
    );

    const updatedProjects = await getEmployeeProjectsMock();
    const proj = updatedProjects.find(p => p._id === 'p-1');
    expect(proj?.completedTasks).toBe(2);

    const reverted = await updateEmployeeTaskStatusMock('t-2', {
      status: 'In Progress',
    });
    expect(reverted.status).toBe('In Progress');
    expect(reverted.completedAt).toBeUndefined();
    expect(reverted.completionDescription).toBeUndefined();
    expect(reverted.deployedLink).toBeUndefined();
  });

  test('Projects and filtered project activity logs return expected records', async () => {
    const projects = await getEmployeeProjectsMock();
    expect(projects.length).toBeGreaterThanOrEqual(2);
    expect(projects[0].members?.length).toBeGreaterThan(0);

    const logsForP1 = await getWorkLogsMock({ projectId: 'p-1', date: 'all' });
    expect(logsForP1.length).toBeGreaterThanOrEqual(1);
    expect(
      logsForP1.every(l =>
        l.entries.every(
          e => e.project?._id === 'p-1' || e.task?.project === 'p-1',
        ),
      ),
    ).toBe(true);
  });

  test('Work Logs availability, add, duplicate-slot protection, and edit workflows', async () => {
    const todayKey = getTodayISTKey();
    const initialAvail = await getWorkLogAvailabilityMock(todayKey);
    expect(initialAvail.submittedTimeSlots).toContain('09:30 AM - 10:30 AM');

    const freeSlot = WORK_LOG_TIME_SLOTS.find(
      slot => !initialAvail.submittedTimeSlots.includes(slot),
    );
    expect(freeSlot).toBeDefined();

    await expect(
      addWorkLogEntryMock({
        date: todayKey,
        timeSlot: '09:30 AM - 10:30 AM',
        activity: 'Duplicate attempt',
      }),
    ).rejects.toThrow(
      'This time slot has already been submitted for the selected date.',
    );

    const addedDaily = await addWorkLogEntryMock({
      date: todayKey,
      timeSlot: freeSlot!,
      activity: 'Built EmployeeWorkLogsScreen with slot availability checks',
      projectId: 'p-1',
      taskId: 't-3',
      linkUrl: 'https://hrms-mobile-preview.qirotec.com/work-logs',
      attachments: ['https://cdn.qirotec.com/logs/test-suite-pass.png'],
      status: 'In Progress',
      userName: 'Sneha Nair',
    });

    const addedEntry = addedDaily.entries.find(e => e.timeSlot === freeSlot);
    expect(addedEntry).toBeDefined();
    expect(addedEntry?.project?._id).toBe('p-1');
    expect(addedEntry?.task?._id).toBe('t-3');

    const edited = await updateWorkLogEntryMock(
      addedDaily.user._id,
      addedEntry!._id,
      {
        activity: 'Completed Work Activity Logs screen and tests',
        status: 'Completed',
      },
    );
    expect(edited.activity).toBe(
      'Completed Work Activity Logs screen and tests',
    );
    expect(edited.status).toBe('Completed');
  });
});

describe('Employee Batch 2 screens render cleanly', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('renders EmployeeTasksScreen cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeTasksScreen
          initialStatus="In Progress"
          onClearFilter={jest.fn()}
          onShowToast={jest.fn()}
        />,
      );
      await new Promise<void>(resolve => setTimeout(resolve, 400));
    });
    expect(tree!.toJSON()).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });

  test('renders EmployeeProjectsScreen cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeProjectsScreen onShowToast={jest.fn()} />,
      );
      await new Promise<void>(resolve => setTimeout(resolve, 400));
    });
    expect(tree!.toJSON()).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });

  test('renders EmployeeWorkLogsScreen cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeWorkLogsScreen
          employeeName="Sneha Nair"
          onShowToast={jest.fn()}
        />,
      );
      await new Promise<void>(resolve => setTimeout(resolve, 450));
    });
    expect(tree!.toJSON()).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });

  test('renders EmployeeProjectActivityModal cleanly', async () => {
    const projects = await getEmployeeProjectsMock();
    let tree: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeProjectActivityModal
          isOpen
          onClose={jest.fn()}
          project={projects[0]}
        />,
      );
      await new Promise<void>(resolve => setTimeout(resolve, 400));
    });
    expect(tree!.toJSON()).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      tree!.unmount();
    });
  });

  test('renders EmployeeNavigator and navigates to Tasks, Projects, and Work Logs tabs', async () => {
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

      const tasksTab = tree!.root.findByProps({
        testID: 'employee-tab-tasks',
      });
      const projectsTab = tree!.root.findByProps({
        testID: 'employee-tab-projects',
      });
      const moreTab = tree!.root.findByProps({
        testID: 'employee-tab-more',
      });

      await ReactTestRenderer.act(async () => {
        tasksTab.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'My Tasks',
        ).length,
      ).toBeGreaterThan(0);

      await ReactTestRenderer.act(async () => {
        projectsTab.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'My Projects',
        ).length,
      ).toBeGreaterThan(0);

      await ReactTestRenderer.act(async () => {
        moreTab.props.onPress();
      });
      const workLogsItem = tree!.root.findByProps({
        testID: 'more-module-worklogs',
      });
      await ReactTestRenderer.act(async () => {
        workLogsItem.props.onPress();
        await new Promise<void>(resolve => setTimeout(resolve, 400));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Log Hourly Activity',
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  }, 15000);
});
