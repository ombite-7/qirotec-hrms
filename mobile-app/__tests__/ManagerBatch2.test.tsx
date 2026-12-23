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
import { ManagerNavigator } from '../src/navigation/ManagerNavigator';
import { AuthSession } from '../src/services/mockAuthService';
import {
  approveManagerLeaveMock,
  assignManagerInterviewersMock,
  calculateManagerSalaryMock,
  createManagerHiringCandidateMock,
  creditManagerSalaryMock,
  getManagerEligibleInterviewersMock,
  getManagerHiringCandidatesMock,
  getManagerHiringVacanciesMock,
  getManagerLeavesMock,
  getManagerSalariesMock,
  getManagerSentLettersMock,
  getManagerUserLeaveAllowanceMock,
  parseManagerResumeMock,
  rejectManagerLeaveMock,
  resetMockManagerStore,
  sendManagerHiringEmailMock,
  sendManagerLetterMock,
  updateManagerHiringCandidateMock,
  updateManagerUserLeaveAllowanceMock,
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

describe('Manager Batch 2 — Salary, Leaves, Letters & Hiring', () => {
  beforeEach(() => {
    resetMockManagerStore();
  });

  test('Manager Salary calculates and credits payroll', async () => {
    const salaries = await getManagerSalariesMock();
    expect(salaries.every(s => s.userId !== 'u-admin-01' && s.userId !== 'u-mgr-01')).toBe(true);
    const target = salaries.find(s => !s.isCredited && s.salaryPaymentStatus === 'Paid')!;
    const recalc = await calculateManagerSalaryMock(target._id, {
      absentDays: 2,
      bonusAmount: 3500,
      pfEnabled: true,
    });
    expect(recalc.absentDays).toBe(2);
    expect(recalc.bonusAmount).toBe(3500);

    const credited = await creditManagerSalaryMock(target._id);
    expect(credited.isCredited).toBe(true);
  });

  test('Manager Leave Management supports Approve, Reject and allowance editing', async () => {
    const leaves = await getManagerLeavesMock();
    const pending = leaves.filter(l => l.status === 'Pending');
    expect(pending.length).toBeGreaterThanOrEqual(2);

    const approved = await approveManagerLeaveMock(pending[0]._id, 'Approved by Manager');
    expect(approved.status).toBe('Approved');

    const rejected = await rejectManagerLeaveMock(pending[1]._id, 'Sprint deadline');
    expect(rejected.status).toBe('Rejected');

    expect(await getManagerUserLeaveAllowanceMock('emp-101')).toBe(12);
    expect(await updateManagerUserLeaveAllowanceMock('emp-101', 16)).toBe(16);
  });

  test('Manager Generate Letter sends and logs letters', async () => {
    const sent = await sendManagerLetterMock({
      recipientName: 'Om Ganesh Bite',
      recipientEmail: 'ombite121@gmail.com',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Front-End Developer',
    });
    expect(sent.category).toBe('Offer Letter');
    const logs = await getManagerSentLettersMock();
    expect(logs.length).toBe(1);
  });

  test('Manager Hiring supports resume parsing, CRUD, interviewers and email', async () => {
    const initial = await getManagerHiringCandidatesMock();
    expect(initial.length).toBeGreaterThanOrEqual(1);

    const vacancies = await getManagerHiringVacanciesMock();
    expect(vacancies.length).toBeGreaterThan(0);

    const interviewers = await getManagerEligibleInterviewersMock();
    expect(interviewers.some(i => i.role === 'admin')).toBe(false);

    const parsed = await parseManagerResumeMock('Nikhil_CV.pdf');
    const created = await createManagerHiringCandidateMock({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      role: 'Front-End Developer',
      source: 'LinkedIn',
      status: 'Shortlisted',
      resumeName: parsed.fileName,
      assignedInterviewerIds: [interviewers[0]._id],
    });
    const updated = await updateManagerHiringCandidateMock(created._id, {
      status: 'Interview Scheduled',
    });
    expect(updated.status).toBe('Interview Scheduled');

    const reassigned = await assignManagerInterviewersMock(created._id, [
      interviewers[0]._id,
      interviewers[1]._id,
    ]);
    expect(reassigned.assignedInterviewerIds.length).toBe(2);

    const emailed = await sendManagerHiringEmailMock(
      created._id,
      'Technical Interview',
      'Scheduled at 3 PM.',
    );
    expect(emailed.lastEmailSent?.subject).toBe('Technical Interview');
  });

  test('ManagerNavigator opens all 4 Batch 2 screens via More menu', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ManagerNavigator session={mockManagerSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const targets = ['Salary', 'Leave Management', 'Generate Letter', 'Hiring'];
    for (const target of targets) {
      const moreBtn = renderer.root.findByProps({ testID: 'manager-bottom-tab-More' });
      await ReactTestRenderer.act(async () => {
        moreBtn.props.onPress();
        await flush();
      });
      const itemBtn = renderer.root.findByProps({ testID: `manager-more-${target}` });
      await ReactTestRenderer.act(async () => {
        itemBtn.props.onPress();
        await flush();
      });
      const text = collectText(renderer.toJSON());
      expect(text).not.toContain('Scheduled for Manager Batch 2');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
