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
import { HRProfileScreen } from '../src/screens/hr/HRProfileScreen';
import { AuthSession } from '../src/services/mockAuthService';
import { HRDocumentKey, HR_DOCUMENT_LABELS } from '../src/services/mockHRService';
import {
  getManagerProfileMock,
  getManagerVerificationUsersMock,
  resetMockManagerStore,
  updateManagerProfileMock,
  verifyManagerUserDocumentMock,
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

describe('Manager Batch 3 — Verification, Profile & Final Parity', () => {
  beforeEach(() => {
    resetMockManagerStore();
  });

  test('Manager Profile Verification supports Verify, Reject, Unverify across all 9 docs', async () => {
    const keys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
    expect(keys.length).toBe(9);

    const users = await getManagerVerificationUsersMock();
    const pending = users.find(u => !u.profileVerified)!;

    const rejected = await verifyManagerUserDocumentMock(
      pending._id,
      'aadharFront',
      false,
      'Corner cropped',
    );
    expect(rejected.documents.aadharFront.rejectionReason).toBe('Corner cropped');

    let latest = rejected;
    for (const k of keys) {
      latest = await verifyManagerUserDocumentMock(pending._id, k, true);
    }
    expect(latest.profileVerified).toBe(true);

    const unverified = await verifyManagerUserDocumentMock(
      pending._id,
      'aadharFront',
      false,
    );
    expect(unverified.profileVerified).toBe(false);
  });

  test('Manager Profile updates fields and hides Organization Hierarchy', async () => {
    const profile = await getManagerProfileMock();
    expect(profile.department).toBe('Management');
    expect(Object.keys(profile.documents).length).toBe(9);

    const updated = await updateManagerProfileMock(
      { phone: '+91 91111 22222', bankName: 'HDFC Bank' },
      ['cv'],
    );
    expect(updated.phone).toBe('+91 91111 22222');
    expect(updated.bankName).toBe('HDFC Bank');
    expect(updated.documents.cv.verified).toBe(false);

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HRProfileScreen
          onShowToast={jest.fn()}
          hideOrganizationHierarchy
          getProfileFn={getManagerProfileMock}
          updateProfileFn={updateManagerProfileMock}
        />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });
    const text = collectText(renderer.toJSON());
    expect(text).toContain('Sanjay Kapoor');
    expect(text).toContain('Personal Information');
    expect(text).toContain('Financial Profile');
    expect(text).not.toContain('Organization Hierarchy');

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('ManagerNavigator opens Profile Verification and Profile with zero placeholders', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ManagerNavigator session={mockManagerSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const targets = ['Profile Verification', 'Profile'];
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
      expect(text).not.toContain('Scheduled for Manager Batch 3');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
