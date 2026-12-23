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
    getAdminSalariesApi: () => mock.getAdminSalariesMock(),
    calculateAdminSalaryApi: (id: string, payload: any) =>
      mock.calculateAdminSalaryMock(id, payload),
    creditAdminSalaryApi: (id: string) => mock.creditAdminSalaryMock(id),
    getAdminLetterUsersApi: () => mock.getAdminManagedUsersMock(),
    getAdminSentLettersApi: () => mock.getAdminSentLettersMock(),
    sendAdminLetterApi: (payload: any) => mock.sendAdminLetterMock(payload),
    getAdminHiringCandidatesApi: () => mock.getAdminHiringCandidatesMock(),
    getAdminHiringVacanciesForPipelineApi: () =>
      mock.getAdminHiringVacanciesForPipelineMock(),
    getAdminEligibleInterviewersApi: () =>
      mock.getAdminEligibleInterviewersMock(),
    parseAdminResumeApi: (fileName: string) => mock.parseAdminResumeMock(fileName),
    createAdminHiringCandidateApi: (payload: any) =>
      mock.createAdminHiringCandidateMock(payload),
    updateAdminHiringCandidateApi: (id: string, patch: any) =>
      mock.updateAdminHiringCandidateMock(id, patch),
    assignAdminInterviewersApi: (id: string, ids: string[], date?: string) =>
      mock.assignAdminInterviewersMock(id, ids, date),
    sendAdminHiringEmailApi: (id: string, payload: any) =>
      mock.sendAdminHiringEmailMock(id, payload),
    getAdminReportUsersApi: () => mock.getAdminManagedUsersMock(),
    getAdminReportApi: (params: any) => mock.getAdminReportMock(params),
    exportAdminReportCsvApi: jest.fn(async () => 'Date,Name\n'),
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
import { AdminVacanciesScreen } from '../src/screens/admin/AdminVacanciesScreen';
import { HRWorkLogsScreen } from '../src/screens/hr/HRWorkLogsScreen';
import {
  calculateAdminSalaryMock,
  creditAdminSalaryMock,
  getAdminManagedUsersMock,
  getAdminReportMock,
  getAdminSalariesMock,
  getAdminVacanciesMock,
  getAdminWorkLogsMock,
  resetMockAdminStore,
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

describe('Admin Batch 3 — Vacancies, Reports, Salary & Work Logs', () => {
  beforeEach(() => {
    resetMockAdminStore();
  });

  test('Hiring & Vacancies service returns open and closed vacancies read-only', async () => {
    const list = await getAdminVacanciesMock();
    expect(list.some(v => v.status === 'Active')).toBe(true);
    expect(list.some(v => v.status === 'Closed')).toBe(true);
  });

  test('AdminVacanciesScreen and Work Logs remain strictly read-only', async () => {
    let vacRenderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      vacRenderer = ReactTestRenderer.create(
        <AdminVacanciesScreen onShowToast={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });
    const vacText = collectText(vacRenderer.toJSON());
    expect(vacText).toContain('Read-only view for Admin');
    expect(vacText).not.toContain('Create Vacancy');
    expect(vacText).not.toContain('Delete');
    await ReactTestRenderer.act(async () => {
      vacRenderer.unmount();
    });

    let wlRenderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      wlRenderer = ReactTestRenderer.create(
        <HRWorkLogsScreen
          onShowToast={jest.fn()}
          readOnlyNotice="Read-only view for Admin — work activity log mutations are restricted."
          getWorkLogsFn={getAdminWorkLogsMock}
          getUsersFn={getAdminManagedUsersMock}
        />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });
    const wlText = collectText(wlRenderer.toJSON());
    expect(wlText).toContain('Read-only view for Admin');
    expect(wlText).not.toContain('Add Log');
    expect(wlText).not.toContain('Delete');
    await ReactTestRenderer.act(async () => {
      wlRenderer.unmount();
    });
  }, 15000);

  test('Reports service generates Attendance, Tasks, Delays and User Data reports', async () => {
    for (const kind of ['attendance', 'tasks', 'delays', 'user-data'] as const) {
      const rep = await getAdminReportMock({ kind });
      expect(rep.kind).toBe(kind);
      expect(rep.summaryMetrics.length).toBe(3);
      expect(rep.rows.length).toBeGreaterThan(0);
    }
  });

  test('Admin Salary service calculates and credits payroll', async () => {
    const salaries = await getAdminSalariesMock();
    const pending = salaries.find(s => !s.isCredited && s.salaryPaymentStatus === 'Paid');
    expect(pending).toBeDefined();

    const recalc = await calculateAdminSalaryMock(pending!._id, {
      absentDays: 2,
      bonusAmount: 4000,
      pfEnabled: true,
    });
    expect(recalc.absentDays).toBe(2);
    expect(recalc.bonusAmount).toBe(4000);

    const credited = await creditAdminSalaryMock(pending!._id);
    expect(credited.isCredited).toBe(true);
  });

  test('AdminNavigator opens all 4 Batch 3 screens via More menu', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <AdminNavigator session={mockAdminSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const targets = [
      'Hiring & Vacancies',
      'Reports',
      'Salary Management',
      'Work Activity Logs',
    ];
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
      expect(text).not.toContain('Scheduled for Admin Batch 3');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
