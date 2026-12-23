jest.mock('../src/services/api/hrApi', () => {
  const actual = jest.requireActual('../src/services/api/hrApi');
  const mock = jest.requireActual('../src/services/mockHRService');
  return {
    ...actual,
    getHRDashboardSummaryApi: () => mock.getHRDashboardSummaryMock(),
    getHRAttendanceByDateApi: (d: string) =>
      mock.getHRAttendanceByDateMock(d),
    getHRHiringCandidatesApi: () => mock.getHRHiringCandidatesMock(),
    getHRHiringVacanciesApi: () => mock.getHRHiringVacanciesMock(),
    getHREligibleInterviewersApi: () => mock.getHREligibleInterviewersMock(),
    parseHRResumeApi: (f: string) => mock.parseHRResumeMock(f),
    createHRHiringCandidateApi: (p: any) => mock.createHRHiringCandidateMock(p),
    updateHRHiringCandidateApi: (id: string, p: any) =>
      mock.updateHRHiringCandidateMock(id, p),
    assignHRInterviewersApi: (id: string, ids: string[], d?: string) =>
      mock.assignHRInterviewersMock(id, ids, d),
    sendHRHiringEmailApi: (id: string, sub: string, body: string, st?: any) =>
      mock.sendHRHiringEmailMock(id, sub, body, st),
    getHRVerificationUsersApi: () => mock.getHRVerificationUsersMock(),
    verifyHRUserDocumentApi: (u: string, k: any, v: boolean, r?: string) =>
      mock.verifyHRUserDocumentMock(u, k, v, r),
    getHRProfileApi: () => mock.getHRProfileMock(),
    updateHRProfileApi: (p: any, k?: any) => mock.updateHRProfileMock(p, k),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockHRService');
  return {
    getNotificationsApi: () => mock.getHRNotificationsMock(),
    markNotificationReadApi: (id: string) =>
      mock.markHRNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllHRNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { HRNavigator } from '../src/navigation/HRNavigator';
import { AuthSession } from '../src/services/mockAuthService';
import {
  HRDocumentKey,
  HR_DOCUMENT_LABELS,
  assignHRInterviewersMock,
  createHRHiringCandidateMock,
  getHREligibleInterviewersMock,
  getHRHiringCandidatesMock,
  getHRHiringVacanciesMock,
  getHRProfileMock,
  getHRVerificationUsersMock,
  parseHRResumeMock,
  resetMockHRStore,
  sendHRHiringEmailMock,
  summarizeHRDecisions,
  updateHRHiringCandidateMock,
  updateHRProfileMock,
  verifyHRUserDocumentMock,
} from '../src/services/mockHRService';

const mockHRSession: AuthSession = {
  id: 'u-hr-01',
  token: 'mock-hr-token',
  role: 'hr',
  name: 'Priya Shah',
  email: 'hr@qirotech.com',
  position: 'HR Manager',
};

const flush = () => new Promise<void>(resolve => setTimeout(() => resolve(), 140));

const collectText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return node.children ? node.children.map(collectText).join(' ') : '';
};

describe('HR Batch 3 — Hiring, Profile Verification & HR Profile', () => {
  beforeEach(() => {
    resetMockHRStore();
  });

  test('Hiring pipeline CRUD, resume parsing, panel assignment, decisions and email work', async () => {
    const initial = await getHRHiringCandidatesMock();
    expect(initial.length).toBeGreaterThanOrEqual(3);

    const vacancies = await getHRHiringVacanciesMock();
    expect(vacancies.length).toBeGreaterThanOrEqual(2);

    const interviewers = await getHREligibleInterviewersMock();
    expect(interviewers.length).toBeGreaterThanOrEqual(3);

    const parsed = await parseHRResumeMock('Devika_CV.pdf');
    expect(parsed.name).toBe('Devika Joshi');

    const created = await createHRHiringCandidateMock({
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone,
      role: 'Backend Developer',
      source: 'LinkedIn',
      status: 'Shortlisted',
      resumeName: parsed.fileName,
      assignedInterviewerIds: [interviewers[0]._id],
    });
    expect(created.decisions.length).toBe(1);

    const updated = await updateHRHiringCandidateMock(created._id, {
      status: 'Interview Scheduled',
    });
    expect(updated.status).toBe('Interview Scheduled');

    const reassigned = await assignHRInterviewersMock(created._id, [
      interviewers[0]._id,
      interviewers[1]._id,
    ]);
    expect(reassigned.assignedInterviewerIds.length).toBe(2);

    const emailed = await sendHRHiringEmailMock(
      created._id,
      'Interview Invitation',
      'Please join at 11 AM.',
    );
    expect(emailed.lastEmailSent?.subject).toBe('Interview Invitation');

    const summary = summarizeHRDecisions([
      {
        interviewerId: '1',
        interviewerName: 'A',
        role: 'Team Lead',
        decision: 'Selected',
      },
      {
        interviewerId: '2',
        interviewerName: 'B',
        role: 'HR',
        decision: 'Selected',
      },
    ]);
    expect(summary.overall).toBe('Selected');
    expect(summary.counts.Selected).toBe(2);
  });

  test('Profile Verification supports Verify, Reject, Unverify and all 9 docs', async () => {
    const docKeys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
    expect(docKeys.length).toBe(9);

    const users = await getHRVerificationUsersMock();
    const pendingUser = users.find(u => u._id === 'emp-101')!;
    expect(pendingUser.profileVerified).toBe(false);

    const rejected = await verifyHRUserDocumentMock(
      pendingUser._id,
      'panCard',
      false,
      'Expired or illegible scan',
    );
    expect(rejected.documents.panCard.verified).toBe(false);
    expect(rejected.documents.panCard.rejectionReason).toBe(
      'Expired or illegible scan',
    );

    let latest = rejected;
    for (const key of docKeys) {
      latest = await verifyHRUserDocumentMock(pendingUser._id, key, true);
    }
    expect(latest.profileVerified).toBe(true);

    const unverified = await verifyHRUserDocumentMock(
      pendingUser._id,
      'panCard',
      false,
    );
    expect(unverified.profileVerified).toBe(false);
    expect(unverified.documents.panCard.verified).toBe(false);
  });

  test('HR Profile loads all 9 documents and updates fields + queued uploads', async () => {
    const profile = await getHRProfileMock();
    expect(Object.keys(profile.documents).length).toBe(9);
    expect(profile.department).toBe('HR');

    const updated = await updateHRProfileMock(
      { phone: '+91 90000 11111', bankName: 'ICICI Bank', isMarried: true },
      ['cv'],
    );
    expect(updated.phone).toBe('+91 90000 11111');
    expect(updated.bankName).toBe('ICICI Bank');
    expect(updated.isMarried).toBe(true);
    expect(updated.documents.cv.verified).toBe(false);
  });

  test('HRNavigator renders Hiring, Profile Verification and Profile with zero placeholders', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HRNavigator session={mockHRSession} onLogout={jest.fn()} />,
      );
      await flush();
    });

    const targets = ['Hiring', 'Profile Verification', 'Profile'];

    for (const target of targets) {
      const moreBtn = renderer.root.findByProps({
        testID: 'hr-bottom-tab-More',
      });
      await ReactTestRenderer.act(async () => {
        moreBtn.props.onPress();
        await flush();
      });

      const itemBtn = renderer.root.findByProps({
        testID: `hr-more-${target}`,
      });
      await ReactTestRenderer.act(async () => {
        itemBtn.props.onPress();
        await flush();
      });

      const text = collectText(renderer.toJSON());
      expect(text).toContain(target);
      expect(text).not.toContain('Scheduled for HR Batch 3');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });
});
