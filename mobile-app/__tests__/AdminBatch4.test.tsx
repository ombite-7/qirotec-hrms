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
import {
  assignAdminInterviewersMock,
  createAdminHiringCandidateMock,
  getAdminEligibleInterviewersMock,
  getAdminHiringCandidatesMock,
  getAdminHiringVacanciesForPipelineMock,
  getAdminSentLettersMock,
  getAdminVerificationUsersMock,
  parseAdminResumeMock,
  resetMockAdminStore,
  sendAdminHiringEmailMock,
  sendAdminLetterMock,
  updateAdminHiringCandidateMock,
  verifyAdminUserDocumentMock,
} from '../src/services/mockAdminService';
import { AuthSession } from '../src/services/mockAuthService';
import { HRDocumentKey, HR_DOCUMENT_LABELS } from '../src/services/mockHRService';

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

describe('Admin Batch 4 — Profile Verification, Letter, Hiring & Parity', () => {
  beforeEach(() => {
    resetMockAdminStore();
  });

  test('Admin Profile Verification supports Verify, Reject, Unverify across all 9 docs', async () => {
    const keys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
    expect(keys.length).toBe(9);

    const users = await getAdminVerificationUsersMock();
    const pending = users.find(u => !u.profileVerified)!;

    const rejected = await verifyAdminUserDocumentMock(
      pending._id,
      'panCard',
      false,
      'Blurry PAN image',
    );
    expect(rejected.documents.panCard.rejectionReason).toBe('Blurry PAN image');

    let latest = rejected;
    for (const k of keys) {
      latest = await verifyAdminUserDocumentMock(pending._id, k, true);
    }
    expect(latest.profileVerified).toBe(true);

    const unverified = await verifyAdminUserDocumentMock(pending._id, 'panCard', false);
    expect(unverified.profileVerified).toBe(false);
  });

  test('Admin Generate Letter sends and logs letters', async () => {
    const sent = await sendAdminLetterMock({
      recipientName: 'Meera Iyer',
      recipientEmail: 'meera.i@qirotech.com',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'BA',
    });
    expect(sent.category).toBe('Offer Letter');
    const logs = await getAdminSentLettersMock();
    expect(logs.length).toBe(1);
  });

  test('Admin Hiring pipeline supports resume parsing, CRUD, interviewers and email', async () => {
    const initial = await getAdminHiringCandidatesMock();
    expect(initial.length).toBeGreaterThanOrEqual(1);

    const vacancies = await getAdminHiringVacanciesForPipelineMock();
    expect(vacancies.length).toBeGreaterThan(0);

    const interviewers = await getAdminEligibleInterviewersMock();
    const parsed = await parseAdminResumeMock('Kabir_CV.pdf');
    expect(parsed.name).toBe('Kabir Sharma');

    const created = await createAdminHiringCandidateMock({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      role: 'Backend Developer',
      source: 'LinkedIn',
      status: 'Shortlisted',
      resumeName: parsed.fileName,
      assignedInterviewerIds: [interviewers[0]._id],
    });
    const updated = await updateAdminHiringCandidateMock(created._id, {
      status: 'Interview Scheduled',
    });
    expect(updated.status).toBe('Interview Scheduled');

    const reassigned = await assignAdminInterviewersMock(created._id, [
      interviewers[0]._id,
      interviewers[1]._id,
    ]);
    expect(reassigned.assignedInterviewerIds.length).toBe(2);

    const emailed = await sendAdminHiringEmailMock(
      created._id,
      'Interview Round 1',
      'Confirmed for tomorrow.',
    );
    expect(emailed.lastEmailSent?.subject).toBe('Interview Round 1');
  });

  test('AdminNavigator opens Profile Verification, Generate Letter and Hiring with zero placeholders', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <AdminNavigator session={mockAdminSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const targets = ['Profile Verification', 'Generate Letter', 'Hiring'];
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
      expect(text).not.toContain('Scheduled for Admin Batch 4');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
