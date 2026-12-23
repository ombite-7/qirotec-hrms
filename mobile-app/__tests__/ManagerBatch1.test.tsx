jest.mock('../src/services/api/managerApi', () => {
  const actual = jest.requireActual('../src/services/api/managerApi');
  const mock = jest.requireActual('../src/services/mockManagerService');
  return {
    ...actual,
    getManagerDashboardSummaryApi: () => mock.getManagerDashboardSummaryMock(),
    getManagerAttendanceByDateApi: (d?: string) =>
      mock.getManagerAttendanceByDateMock(d),
    getManagerPresenceReportApi: (s?: string) =>
      mock.getManagerPresenceReportMock(s),
    getManagerManagedUsersApi: () => mock.getManagerManagedUsersMock(),
    getManagerReportingAuthoritiesApi: () =>
      mock.getManagerReportingAuthoritiesMock(),
    createManagerManagedUserApi: (p: any) => mock.createManagerManagedUserMock(p),
    updateManagerManagedUserApi: (id: string, p: any) =>
      mock.updateManagerManagedUserMock(id, p),
    deleteManagerManagedUserApi: (id: string) =>
      mock.deleteManagerManagedUserMock(id),
    getManagerUserFullViewApi: jest.fn(async () => null),
    getManagerWorkLogsApi: (d?: string, u?: string) =>
      mock.getManagerWorkLogsMock(d, u),
    getManagerWorkLogUsersApi: () => mock.getManagerManagedUsersMock(),
    getManagerWorkLogProjectsApi: () => mock.getManagerWorkLogProjectsMock(),
    updateManagerWorkLogEntryApi: (uid: string, eid: string, p: any) =>
      mock.updateManagerWorkLogEntryMock(uid, eid, p),
    getManagerSalariesApi: () => mock.getManagerSalariesMock(),
    calculateManagerSalaryApi: (id: string, p: any) =>
      mock.calculateManagerSalaryMock(id, p),
    creditManagerSalaryApi: (id: string) => mock.creditManagerSalaryMock(id),
    downloadManagerPayslipPdfApi: jest.fn(async () => ({
      filePath: '/tmp/slip.pdf',
      shared: true,
    })),
    getManagerLeavesApi: () => mock.getManagerLeavesMock(),
    approveManagerLeaveApi: (id: string, r?: string) =>
      mock.approveManagerLeaveMock(id, r),
    rejectManagerLeaveApi: (id: string, r?: string) =>
      mock.rejectManagerLeaveMock(id, r),
    getManagerUserLeaveAllowanceApi: (id: string) =>
      mock.getManagerUserLeaveAllowanceMock(id),
    updateManagerUserLeaveAllowanceApi: (id: string, a: number) =>
      mock.updateManagerUserLeaveAllowanceMock(id, a),
    getManagerLetterUsersApi: () => mock.getManagerManagedUsersMock(),
    getManagerSentLettersApi: () => mock.getManagerSentLettersMock(),
    sendManagerLetterApi: (p: any) => mock.sendManagerLetterMock(p),
    exportManagerLetterPdfApi: jest.fn(async () => ({
      filePath: '/tmp/letter.pdf',
      shared: true,
    })),
    exportManagerLetterDocApi: jest.fn(async () => ({
      filePath: '/tmp/letter.doc',
      shared: true,
    })),
    getManagerHiringCandidatesApi: () => mock.getManagerHiringCandidatesMock(),
    getManagerHiringVacanciesApi: () => mock.getManagerHiringVacanciesMock(),
    getManagerEligibleInterviewersApi: () =>
      mock.getManagerEligibleInterviewersMock(),
    parseManagerResumeApi: (f: string) => mock.parseManagerResumeMock(f),
    createManagerHiringCandidateApi: (p: any) =>
      mock.createManagerHiringCandidateMock(p),
    updateManagerHiringCandidateApi: (id: string, p: any) =>
      mock.updateManagerHiringCandidateMock(id, p),
    assignManagerInterviewersApi: (id: string, ids: string[]) =>
      mock.assignManagerInterviewersMock(id, ids),
    sendManagerHiringEmailApi: (id: string, s: string, b: string) =>
      mock.sendManagerHiringEmailMock(id, s, b),
    getManagerVerificationUsersApi: () => mock.getManagerVerificationUsersMock(),
    verifyManagerUserDocumentApi: (
      uid: string,
      k: any,
      v: boolean,
      r?: string,
    ) => mock.verifyManagerUserDocumentMock(uid, k, v, r),
    getManagerProfileApi: () => mock.getManagerProfileMock(),
    updateManagerProfileApi: (p: any, u?: any) =>
      mock.updateManagerProfileMock(p, u),
    pickManagerProfileDocumentApi: jest.fn(async () => null),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockManagerService');
  return {
    getNotificationsApi: () => mock.getManagerNotificationsMock(),
    markNotificationReadApi: (id: string) => mock.markManagerNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllManagerNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { MANAGER_DRAWER_ITEMS } from '../src/components/manager/ManagerDrawer';
import { ManagerNavigator } from '../src/navigation/ManagerNavigator';
import { AuthSession } from '../src/services/mockAuthService';
import {
  createManagerManagedUserMock,
  deleteManagerManagedUserMock,
  getManagerAttendanceByDateMock,
  getManagerDashboardSummaryMock,
  getManagerManagedUsersMock,
  getManagerPresenceReportMock,
  getManagerWorkLogsMock,
  resetMockManagerStore,
  updateManagerManagedUserMock,
  updateManagerWorkLogEntryMock,
} from '../src/services/mockManagerService';

const mockManagerSession: AuthSession = {
  id: 'u-mgr-01',
  token: 'mock-manager-token',
  role: 'manager',
  name: 'Sanjay Kapoor',
  email: 'manager@qirotech.com',
  position: 'Manager',
};

const flush = () => new Promise<void>(resolve => setTimeout(() => resolve(), 180));

const collectText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return node.children ? node.children.map(collectText).join(' ') : '';
};

describe('Manager Batch 1 — Shell, Restricted Users, Attendance & Editable Logs', () => {
  beforeEach(() => {
    resetMockManagerStore();
  });

  test('MANAGER_DRAWER_ITEMS matches exact 10 MANAGER_TABS', () => {
    expect(MANAGER_DRAWER_ITEMS.map(i => i.id)).toEqual([
      'Dashboard',
      'Attendance',
      'Employee Management',
      'Work Activity Logs',
      'Salary',
      'Leave Management',
      'Generate Letter',
      'Hiring',
      'Profile Verification',
      'Profile',
    ]);
  });

  test('Employee Management strictly enforces denyManagerAdminManagement', async () => {
    const users = await getManagerManagedUsersMock();
    expect(users.some(u => u.role === 'admin' || u.role === 'manager')).toBe(false);

    await expect(
      createManagerManagedUserMock({
        name: 'Forbidden Admin',
        email: 'bad@qirotech.com',
        role: 'admin',
        position: 'Admin',
        department: 'Management',
      }),
    ).rejects.toThrow('Managers cannot manage Admin or Manager accounts');

    await expect(
      createManagerManagedUserMock({
        name: 'Forbidden Manager',
        email: 'badmgr@qirotech.com',
        role: 'manager',
        position: 'Manager',
        department: 'Management',
      }),
    ).rejects.toThrow('Managers cannot manage Admin or Manager accounts');

    const created = await createManagerManagedUserMock({
      name: 'Riya Patel',
      email: 'riya.p@qirotech.com',
      role: 'employee',
      position: 'QA Engineer',
      department: 'Technical',
      salary: 500000,
    });
    expect(created.role).toBe('employee');

    const updated = await updateManagerManagedUserMock(created._id, {
      position: 'Senior QA Engineer',
    });
    expect(updated.position).toBe('Senior QA Engineer');

    await deleteManagerManagedUserMock(created._id);
  });

  test('Manager Dashboard, Attendance & Presence Report work cleanly', async () => {
    const sum = await getManagerDashboardSummaryMock();
    expect(sum.totalProjects).toBeGreaterThan(0);

    const rows = await getManagerAttendanceByDateMock();
    expect(rows.every(r => r.user.role !== 'admin' && r.user.role !== 'manager')).toBe(true);

    const report = await getManagerPresenceReportMock();
    expect(report.totalHeadcount).toBe(rows.length);
  });

  test('Manager Work Activity Logs support editing entries', async () => {
    const logs = await getManagerWorkLogsMock();
    expect(logs.length).toBeGreaterThan(0);
    const firstLog = logs[0];
    const firstEntry = firstLog.entries[0];

    const updated = await updateManagerWorkLogEntryMock(
      firstLog.user._id,
      firstEntry._id,
      {
        timeSlot: '11:00 AM - 12:00 PM',
        activity: 'Edited by Manager during sprint review.',
        status: 'Completed',
        projectId: 'mgr-proj-2',
      },
    );
    expect(updated.activity).toBe('Edited by Manager during sprint review.');
    expect(updated.project?.name).toBe('Payroll Compliance Engine');
  });

  test('ManagerNavigator navigates cleanly across all 4 Batch 1 screens', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ManagerNavigator session={mockManagerSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const dashText = collectText(renderer.toJSON());
    expect(dashText).toContain('Project Summary');

    const tabs: { key: string; expected: string }[] = [
      { key: 'Attendance', expected: 'Presence Report' },
      { key: 'Employee Management', expected: 'Add User' },
      { key: 'Work Activity Logs', expected: 'Edit' },
    ];

    for (const t of tabs) {
      const btn = renderer.root.findByProps({
        testID: `manager-bottom-tab-${t.key}`,
      });
      await ReactTestRenderer.act(async () => {
        btn.props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush();
      });
      const text = collectText(renderer.toJSON());
      expect(text).toContain(t.expected);
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
