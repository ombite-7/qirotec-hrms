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

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { LeaderNavigator } from '../src/navigation/LeaderNavigator';
import { LeaderProjectsScreen } from '../src/screens/leader/LeaderProjectsScreen';
import { LeaderTasksScreen } from '../src/screens/leader/LeaderTasksScreen';
import { LeaderTeamsScreen } from '../src/screens/leader/LeaderTeamsScreen';
import { LeaderWorkLogsScreen } from '../src/screens/leader/LeaderWorkLogsScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  addLeaderWorkLogEntryMock,
  assignLeaderTaskMock,
  createLeaderProjectMock,
  createLeaderTeamMock,
  deleteLeaderProjectMock,
  deleteLeaderTaskMock,
  deleteLeaderTeamMock,
  getLeaderAllEmployeesMock,
  getLeaderMyAssignedTasksMock,
  getLeaderProjectsMock,
  getLeaderTeamMembersByProjectMock,
  getLeaderTeamsMock,
  getLeaderWorkLogAvailabilityMock,
  getLeaderWorkLogsMock,
  resetMockLeaderStore,
  updateLeaderProjectMock,
  updateLeaderProjectStatusMock,
  updateLeaderTaskMock,
  updateLeaderTeamMock,
  updateLeaderWorkLogEntryMock,
} from '../src/services/mockLeaderService';
import { getTodayISTKey } from '../src/utils/dateUtils';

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

describe('mockLeaderService Batch 2 CRUD & validations', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('Team Management create, validation, update, and delete', async () => {
    const emps = await getLeaderAllEmployeesMock();
    expect(emps.length).toBeGreaterThan(0);

    await expect(
      createLeaderTeamMock({ name: '', members: [emps[0]._id] }),
    ).rejects.toThrow('Team designation is required');

    await expect(
      createLeaderTeamMock({ name: 'DevOps', members: [] }),
    ).rejects.toThrow('Select at least one employee');

    const created = await createLeaderTeamMock({
      name: 'Release Engineering',
      members: [emps[0]._id, emps[1]._id],
    });
    expect(created.name).toBe('Release Engineering');
    expect(created.members.length).toBe(2);

    const updated = await updateLeaderTeamMock(created._id, {
      name: 'Platform Release',
      members: [emps[0]._id],
    });
    expect(updated.name).toBe('Platform Release');
    expect(updated.members.length).toBe(1);

    await deleteLeaderTeamMock(created._id);
    const listAfter = await getLeaderTeamsMock();
    expect(listAfter.some(t => t._id === created._id)).toBe(false);
  });

  test('Project Management create, quick status update, edit, and delete', async () => {
    const teams = await getLeaderTeamsMock();
    const created = await createLeaderProjectMock({
      name: 'Biometric Sync Service',
      description: 'Daily punch sync worker',
      status: 'To Do',
      completion: 15,
      assignedTeams: [teams[0]._id],
    });
    expect(created.status).toBe('To Do');

    const statusUpdated = await updateLeaderProjectStatusMock(
      created._id,
      'Completed',
    );
    expect(statusUpdated.status).toBe('Completed');
    expect(statusUpdated.completion).toBe(100);

    const edited = await updateLeaderProjectMock(created._id, {
      name: 'Biometric Sync v2',
      status: 'In Progress',
      completion: 55,
      assignedTeams: [teams[0]._id],
    });
    expect(edited.name).toBe('Biometric Sync v2');
    expect(edited.completion).toBe(55);

    await deleteLeaderProjectMock(created._id);
    const all = await getLeaderProjectsMock();
    expect(all.some(p => p._id === created._id)).toBe(false);
  });

  test('Task Management assigns, flags holiday teammates, updates stage, and deletes', async () => {
    const projects = await getLeaderProjectsMock();
    const projMembers = await getLeaderTeamMembersByProjectMock(
      projects[0]._id,
    );
    expect(projMembers.some(m => m.isOnHoliday === true)).toBe(true);

    const task = await assignLeaderTaskMock({
      projectId: projects[0]._id,
      assignedTo: projMembers[0]._id,
      description: 'Verify offline cache eviction',
      attachmentNames: ['Spec.pdf'],
    });
    expect(task.status).toBe('Pending');

    const updated = await updateLeaderTaskMock(task._id, {
      status: 'Under Testing',
      description: 'Verify offline cache eviction (v2)',
    });
    expect(updated.status).toBe('Under Testing');

    await deleteLeaderTaskMock(task._id);
    const remaining = await getLeaderMyAssignedTasksMock();
    expect(remaining.some(t => t._id === task._id)).toBe(false);
  });

  test('Work Activity Logs availability check, duplicate slot block, add, and update', async () => {
    const today = getTodayISTKey();
    const avail = await getLeaderWorkLogAvailabilityMock(today);
    expect(avail.submittedTimeSlots).toContain('09:30 AM - 10:30 AM');

    await expect(
      addLeaderWorkLogEntryMock({
        date: today,
        timeSlot: '09:30 AM - 10:30 AM',
        activity: 'Duplicate attempt',
        status: 'Completed',
      }),
    ).rejects.toThrow('already been submitted');

    const added = await addLeaderWorkLogEntryMock({
      date: today,
      timeSlot: '02:00 PM - 03:00 PM',
      activity: 'Reviewed team pull requests',
      status: 'Completed',
    });
    expect(added.timeSlot).toBe('02:00 PM - 03:00 PM');

    const edited = await updateLeaderWorkLogEntryMock('u-leader-01', added._id, {
      timeSlot: '02:00 PM - 03:00 PM',
      activity: 'Reviewed team pull requests & updated sprint board',
      status: 'In Progress',
    });
    expect(edited.status).toBe('In Progress');

    const logs = await getLeaderWorkLogsMock(today, 'u-leader-01');
    expect(logs.length).toBe(1);
    expect(
      logs[0].entries.some(e => e._id === added._id && e.status === 'In Progress'),
    ).toBe(true);
  });
});

describe('Leader Batch 2 Screens & Navigation', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('LeaderNavigator opens My Teams, My Projects, Assign Task, and Work Activity Logs via Drawer and Dashboard shortcuts', async () => {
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
            <LeaderNavigator session={leaderSession} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
        await flush(450);
      });
      await ReactTestRenderer.act(async () => {
        await flush(350);
      });

    // Dashboard Completed Projects KPI -> My Projects filtered Completed
    const completedKpi = tree!.root.findByProps({
      testID: 'leader-kpi-projects-done',
    });
    await ReactTestRenderer.act(async () => {
      completedKpi.props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await flush(250);
    });
    const projText = extractText(tree!.root);
    expect(projText).toContain('Projects');
    expect(projText).toContain('Employee Self-Service Portal');
    expect(projText).toContain('Clear filter');

    // Open Drawer -> My Teams
    await ReactTestRenderer.act(async () => {
      tree!.root.findByProps({ testID: 'open-drawer-button' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      tree!.root
        .findByProps({ testID: 'leader-drawer-item-My Teams' })
        .props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await flush(250);
    });
    const teamsText = extractText(tree!.root);
    expect(teamsText).toContain('Team Management');
    expect(teamsText).toContain('Core Mobile Squad');
    expect(teamsText).toContain('Create Team');

    // Open Drawer -> Assign Task
    await ReactTestRenderer.act(async () => {
      tree!.root.findByProps({ testID: 'open-drawer-button' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      tree!.root
        .findByProps({ testID: 'leader-drawer-item-Assign Task' })
        .props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await flush(250);
    });
    const taskText = extractText(tree!.root);
    expect(taskText).toContain('Assign Tasks');
    expect(taskText).toContain('Assigned Tasks Log');
    expect(taskText).toContain('Om Ganesh Bite');

    // Toggle Create Task form
    await ReactTestRenderer.act(async () => {
      tree!.root
        .findByProps({ testID: 'leader-toggle-create-task-btn' })
        .props.onPress();
    });
    expect(extractText(tree!.root)).toContain('New Task');

    // Open Drawer -> Work Activity Logs
    await ReactTestRenderer.act(async () => {
      tree!.root.findByProps({ testID: 'open-drawer-button' }).props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      tree!.root
        .findByProps({ testID: 'leader-drawer-item-Work Activity Logs' })
        .props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await flush(250);
    });
    const logsText = extractText(tree!.root);
    expect(logsText).toContain('Hourly Work Activity Logs');
    expect(logsText).toContain('Activity Log Timeline');
    expect(logsText).toContain('Rohan Kulkarni');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  }, 15000);

  test('standalone Batch 2 screens render cleanly', async () => {
    const noopToast = jest.fn();
    const screens = [
      <LeaderTeamsScreen key="lt" onShowToast={noopToast} />,
      <LeaderProjectsScreen key="lp" onShowToast={noopToast} />,
      <LeaderTasksScreen key="ltk" onShowToast={noopToast} />,
      <LeaderWorkLogsScreen key="lwl" onShowToast={noopToast} />,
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
  });
});
