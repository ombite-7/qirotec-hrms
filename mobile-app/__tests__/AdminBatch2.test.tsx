jest.mock('../src/services/api/adminApi', () => {
  const actual = jest.requireActual('../src/services/api/adminApi');
  const mock = jest.requireActual('../src/services/mockAdminService');
  return {
    ...actual,
    getAdminDashboardSummaryApi: () => mock.getAdminDashboardSummaryMock(),
    getAdminManagedUsersApi: () => mock.getAdminManagedUsersMock(),
    getAdminReportingAuthoritiesApi: () => mock.getAdminReportingAuthoritiesMock(),
    getAdminAttendanceByDateApi: (dateStr?: string) =>
      mock.getAdminAttendanceByDateMock(dateStr),
    getAdminPresenceReportApi: (startDate?: string) =>
      mock.getAdminPresenceReportMock(startDate),
    getAdminHolidaysApi: (year: number, month?: number) =>
      mock.getAdminHolidaysMock(year, month),
    createAdminHolidayApi: (date: string, description: string) =>
      mock.createAdminHolidayMock(date, description),
    deleteAdminHolidayApi: (holiday: any) =>
      mock.deleteAdminHolidayMock(holiday),
    getAdminLeavesApi: () => mock.getAdminLeavesMock(),
    approveAdminLeaveApi: (leaveId: string, remarks?: string) =>
      mock.approveAdminLeaveMock(leaveId, remarks),
    rejectAdminLeaveApi: (leaveId: string, remarks?: string) =>
      mock.rejectAdminLeaveMock(leaveId, remarks),
    getAdminUserLeaveAllowanceApi: (userId: string) =>
      mock.getAdminUserLeaveAllowanceMock(userId),
    updateAdminUserLeaveAllowanceApi: (userId: string, leaveAllowance: number) =>
      mock.updateAdminUserLeaveAllowanceMock(userId, leaveAllowance),
    getAdminTeamsApi: () => mock.getAdminTeamsMock(),
    getAdminProjectsApi: () => mock.getAdminProjectsMock(),
    getAdminTasksApi: () => mock.getAdminTasksMock(),
    getAdminWorkLogsApi: (dateStr?: string, userId?: string) =>
      mock.getAdminWorkLogsMock(dateStr, userId),
    getAdminWorkLogUsersApi: () => mock.getAdminManagedUsersMock(),
    getAdminVacanciesApi: () => mock.getAdminVacanciesMock(),
    getAdminVerificationUsersApi: () => mock.getAdminVerificationUsersMock(),
    verifyAdminUserDocumentApi: (
      userId: string,
      docKey: any,
      verified: boolean,
      rejectionReason?: string,
    ) => mock.verifyAdminUserDocumentMock(userId, docKey, verified, rejectionReason),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockAdminService');
  return {
    getNotificationsApi: () => mock.getAdminNotificationsMock(),
    markNotificationReadApi: (id: string) => mock.markAdminNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllAdminNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AdminNavigator } from '../src/navigation/AdminNavigator';
import { AdminProjectsScreen } from '../src/screens/admin/AdminProjectsScreen';
import { AdminTasksScreen } from '../src/screens/admin/AdminTasksScreen';
import { AdminTeamsScreen } from '../src/screens/admin/AdminTeamsScreen';
import {
  approveAdminLeaveMock,
  getAdminLeavesMock,
  getAdminProjectsMock,
  getAdminTasksMock,
  getAdminTeamsMock,
  getAdminUserLeaveAllowanceMock,
  rejectAdminLeaveMock,
  resetMockAdminStore,
  updateAdminUserLeaveAllowanceMock,
} from '../src/services/mockAdminService';
import { AuthSession } from '../src/services/mockAuthService';

const mockAdminSession: AuthSession = {
  id: 'u-admin-01',
  token: 'mock-admin-token',
  role: 'admin',
  name: 'Vikram Rao',
  email: 'admin@qirotech.com',
  position: 'Admin',
};

const flush = () => new Promise<void>(resolve => setTimeout(() => resolve(), 180));

const collectText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return node.children ? node.children.map(collectText).join(' ') : '';
};

describe('Admin Batch 2 — Leaves & Strictly Read-Only Operations', () => {
  beforeEach(() => {
    resetMockAdminStore();
  });

  test('Leave Management supports Approve, Reject and allowance editing', async () => {
    const leaves = await getAdminLeavesMock();
    const pending = leaves.filter(l => l.status === 'Pending');
    expect(pending.length).toBeGreaterThanOrEqual(2);

    const approved = await approveAdminLeaveMock(pending[0]._id, 'Enjoy your day off');
    expect(approved.status).toBe('Approved');

    const rejected = await rejectAdminLeaveMock(pending[1]._id, 'Release day');
    expect(rejected.status).toBe('Rejected');

    const currentAllowance = await getAdminUserLeaveAllowanceMock('emp-101');
    expect(currentAllowance).toBe(12);

    const nextAllowance = await updateAdminUserLeaveAllowanceMock('emp-101', 18);
    expect(nextAllowance).toBe(18);
  });

  test('Teams, Projects and Tasks services return read-only data', async () => {
    const [teams, projects, tasks] = await Promise.all([
      getAdminTeamsMock(),
      getAdminProjectsMock(),
      getAdminTasksMock(),
    ]);
    expect(teams.length).toBeGreaterThanOrEqual(3);
    expect(projects.length).toBeGreaterThanOrEqual(4);
    expect(tasks.some(t => t.isDelayed)).toBe(true);
  });

  test('Teams, Projects and Tasks screens are strictly read-only', async () => {
    const screens = [
      { el: <AdminTeamsScreen onShowToast={jest.fn()} />, banner: 'Read-only view for Admin' },
      { el: <AdminProjectsScreen onShowToast={jest.fn()} />, banner: 'Read-only view for Admin' },
      { el: <AdminTasksScreen onShowToast={jest.fn()} />, banner: 'Read-only view for Admin' },
    ];

    for (const s of screens) {
      let renderer!: ReactTestRenderer.ReactTestRenderer;
      await ReactTestRenderer.act(async () => {
        renderer = ReactTestRenderer.create(s.el);
      });
      await ReactTestRenderer.act(async () => {
        await flush();
      });
      const text = collectText(renderer.toJSON());
      expect(text).toContain(s.banner);
      expect(text).not.toContain('Create ');
      expect(text).not.toContain('Delete');
      await ReactTestRenderer.act(async () => {
        renderer.unmount();
      });
    }
  }, 15000);

  test('AdminNavigator opens all 4 Admin Batch 2 screens via More menu', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <AdminNavigator session={mockAdminSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const targets = ['Leaves', 'Teams', 'Projects', 'Tasks'];
    for (const target of targets) {
      const moreBtn = renderer.root.findByProps({ testID: 'admin-bottom-tab-More' });
      await ReactTestRenderer.act(async () => {
        moreBtn.props.onPress();
        await flush();
      });
      const itemBtn = renderer.root.findByProps({ testID: `admin-more-${target}` });
      await ReactTestRenderer.act(async () => {
        itemBtn.props.onPress();
        await flush();
      });
      const text = collectText(renderer.toJSON());
      expect(text).not.toContain('Scheduled for Admin Batch 2');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
