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
    getLeaderTeamAttendanceApi: (d: string) =>
      mock.getLeaderTeamAttendanceMock(d),
    getLeaderProjectsApi: () => mock.getLeaderProjectsMock(),
    deleteLeaderIssueApi: (id: string) => mock.deleteLeaderIssueMock(id),
    getLeaderWorkLogsApi: (p?: any) =>
      mock.getLeaderWorkLogsMock(p?.date, p?.userId),
    getLeaderWorkLogAvailabilityApi: (d: string) =>
      mock.getLeaderWorkLogAvailabilityMock(d),
    addLeaderWorkLogEntryApi: (p: any) => mock.addLeaderWorkLogEntryMock(p),
  };
});

jest.mock('../src/services/api/employeeApi', () => {
  const actual = jest.requireActual('../src/services/api/employeeApi');
  const mock = jest.requireActual('../src/services/mockLeaderService');
  return {
    ...actual,
    getEmployeeIssuesApi: () => mock.getLeaderIssuesMock(),
    getEmployeeIssueRecipientsApi: () => mock.getLeaderIssueRecipientsMock(),
    createEmployeeIssueApi: (p: any) => mock.createLeaderIssueMock(p),
    updateEmployeeIssueApi: (id: string, p: any) =>
      mock.updateLeaderIssueMock(id, p),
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
import ReactTestRenderer from 'react-test-renderer';
import { LEADER_DRAWER_ITEMS } from '../src/components/leader/LeaderDrawer';
import { LeaderNavigator } from '../src/navigation/LeaderNavigator';
import { EmployeeIssuesScreen } from '../src/screens/employee/EmployeeIssuesScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  WORK_LOG_TIME_SLOTS,
  addWorkLogEntryMock,
  employeeCheckInMock,
  employeeCheckOutMock,
  getEmployeeIssueRecipientsMock,
  raiseEmployeeIssueMock,
  resetMockEmployeeStore,
  updateEmployeeIssueMock,
} from '../src/services/mockEmployeeService';
import {
  LEADER_WORK_LOG_SLOTS,
  addLeaderWorkLogEntryMock,
  createLeaderIssueMock,
  deleteLeaderIssueMock,
  getLeaderIssueRecipientsMock,
  getLeaderIssuesMock,
  leaderCheckInMock,
  leaderCheckOutMock,
  resetMockLeaderStore,
  updateLeaderIssueMock,
} from '../src/services/mockLeaderService';
import { getTodayISTKey } from '../src/utils/dateUtils';

const mockLeaderSession: AuthSession = {
  id: 'u-leader-01',
  token: 'mock-leader-token',
  role: 'team_lead',
  name: 'Aarav Mehta',
  email: 'leader@qirotech.com',
  position: 'Team Lead',
};

const flush = () => new Promise<void>(resolve => setTimeout(() => resolve(), 180));

const collectText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return node.children ? node.children.map(collectText).join(' ') : '';
};

describe('Batch 1 — Updated Website Changes: Issues & Work Logs', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
    resetMockLeaderStore();
  });

  test('Employee Issues supports recipients, category, priority, attachments, comments & hides Delete', async () => {
    expect(ISSUE_CATEGORIES).toEqual([
      'Bug / Error',
      'Blocker',
      'Access Issue',
      'Need Help',
      'Other',
    ]);
    expect(ISSUE_PRIORITIES).toEqual(['Low', 'Medium', 'High']);

    const recipients = await getEmployeeIssueRecipientsMock();
    expect(recipients.length).toBeGreaterThanOrEqual(2);

    const created = await raiseEmployeeIssueMock({
      title: 'Token Refresh Race Condition',
      description: '401 triggers multiple logout alerts.',
      assignedToId: recipients[0]._id,
      category: 'Blocker',
      priority: 'High',
      attachments: [{ name: 'trace.png', url: 'https://ik.imagekit.io/qirotech/trace.png' }],
    });
    expect(created.assignedTo?._id).toBe(recipients[0]._id);
    expect(created.category).toBe('Blocker');
    expect(created.priority).toBe('High');
    expect(created.attachments?.length).toBe(1);

    const commented = await updateEmployeeIssueMock(created._id, {
      status: 'In Progress',
      comment: 'Reproduced on emulator.',
    });
    expect(commented.status).toBe('In Progress');
    expect(commented.comments?.length).toBe(1);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <EmployeeIssuesScreen onShowToast={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });
    const deleteBtns = renderer.root.findAll(
      node => typeof node.props?.testID === 'string' && node.props.testID.startsWith('issue-delete-'),
    );
    expect(deleteBtns.length).toBe(0);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('Leader Issues supports CRUD, comments, delete & LeaderNavigator routing', async () => {
    expect(LEADER_DRAWER_ITEMS.some(i => i.id === 'Issues')).toBe(true);

    const recipients = await getLeaderIssueRecipientsMock();
    const created = await createLeaderIssueMock({
      title: 'Staging Redis Cache Eviction',
      description: 'Sessions expire prematurely on staging.',
      assignedToId: recipients[0]._id,
      category: 'Need Help',
      priority: 'Medium',
    });
    expect(created.status).toBe('Open');

    const updated = await updateLeaderIssueMock(created._id, {
      status: 'Resolved',
      comment: 'Fixed TTL config.',
    });
    expect(updated.status).toBe('Resolved');
    expect(updated.comments?.length).toBe(1);

    await deleteLeaderIssueMock(created._id);
    const list = await getLeaderIssuesMock();
    expect(list.find(i => i._id === created._id)).toBeUndefined();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <LeaderNavigator session={mockLeaderSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const moreBtn = renderer.root.findByProps({ testID: 'leader-bottom-tab-More' });
    await ReactTestRenderer.act(async () => {
      moreBtn.props.onPress();
      await flush();
    });
    const issuesBtn = renderer.root.findByProps({ testID: 'leader-more-Issues' });
    await ReactTestRenderer.act(async () => {
      issuesBtn.props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      await flush();
      await flush();
    });
    const text = collectText(renderer.toJSON());
    expect(text).toContain('CI Build Timeout on Android Release');

    const deleteBtns = renderer.root.findAll(
      node => typeof node.props?.testID === 'string' && node.props.testID.startsWith('issue-delete-'),
    );
    expect(deleteBtns.length).toBeGreaterThan(0);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);

  test('Work Log Time Slots use 09:30 AM - 08:30 PM and reject old 09:00 AM slot', async () => {
    expect(WORK_LOG_TIME_SLOTS[0]).toBe('09:30 AM - 10:30 AM');
    expect(WORK_LOG_TIME_SLOTS[WORK_LOG_TIME_SLOTS.length - 1]).toBe('07:30 PM - 08:30 PM');
    expect(LEADER_WORK_LOG_SLOTS[0]).toBe('09:30 AM - 10:30 AM');
    expect(LEADER_WORK_LOG_SLOTS[LEADER_WORK_LOG_SLOTS.length - 1]).toBe('07:30 PM - 08:30 PM');

    await expect(
      addWorkLogEntryMock({
        date: getTodayISTKey(),
        timeSlot: '09:00 AM - 10:00 AM',
        activity: 'Old slot test',
      }),
    ).rejects.toThrow('Invalid activity time slot');
  });

  test('Post-checkout work log restriction blocks same-date logs for Employee & Leader', async () => {
    const today = getTodayISTKey();

    await employeeCheckInMock();
    await employeeCheckOutMock();

    await expect(
      addWorkLogEntryMock({
        date: today,
        timeSlot: '11:30 AM - 12:30 PM',
        activity: 'Should fail after checkout',
      }),
    ).rejects.toThrow(
      'You have already checked out for this date. Work logs cannot be added after checkout.',
    );

    // Other date (future date with no checkout) should still be allowed
    const otherDate = '2027-01-15';
    const otherRes = await addWorkLogEntryMock({
      date: otherDate,
      timeSlot: '09:30 AM - 10:30 AM',
      activity: 'Allowed on another date',
    });
    expect(otherRes.date).toBe(otherDate);

    await leaderCheckInMock();
    await leaderCheckOutMock();

    await expect(
      addLeaderWorkLogEntryMock({
        date: today,
        timeSlot: '11:30 AM - 12:30 PM',
        activity: 'Leader should fail after checkout',
        status: 'Completed',
      }),
    ).rejects.toThrow(
      'You have already checked out for this date. Work logs cannot be added after checkout.',
    );
  });
});
