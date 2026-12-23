jest.mock('../src/services/api/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('../src/services/api/notificationsApi', () => ({
  getNotificationsApi: jest.fn(async () => []),
  markNotificationReadApi: jest.fn(async () => undefined),
  markAllNotificationsReadApi: jest.fn(async () => undefined),
  subscribeNewNotifications: jest.fn(() => () => {}),
}));

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { HRHiringScreen } from '../src/screens/hr/HRHiringScreen';
import { HRLeavesScreen } from '../src/screens/hr/HRLeavesScreen';
import { HRProfileScreen } from '../src/screens/hr/HRProfileScreen';
import { HRProfileVerificationScreen } from '../src/screens/hr/HRProfileVerificationScreen';
import { HRSalaryScreen } from '../src/screens/hr/HRSalaryScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  applyHRLeaveApi,
  assignHRInterviewersApi,
  calculateHRSalaryApi,
  createHRHiringCandidateApi,
  creditHRSalaryApi,
  getHREligibleInterviewersApi,
  getHRHiringCandidatesApi,
  getHRHiringVacanciesApi,
  getHRLetterUsersApi,
  getHRManagedLeavesApi,
  getHRMyLeavesApi,
  getHRProfileApi,
  getHRSalariesApi,
  getHRVerificationUsersApi,
  parseHRResumeApi,
  sendHRHiringEmailApi,
  sendHRLetterApi,
  updateHRHiringCandidateApi,
  updateHRManagedLeaveStatusApi,
  updateHRMyLeaveApi,
  updateHRProfileApi,
  verifyHRUserDocumentApi,
} from '../src/services/api/hrApi';

const mockedApi = apiClient as jest.Mocked<typeof apiClient>;

const flushPromises = () =>
  new Promise<void>(resolve => setTimeout(() => resolve(), 0));

const collectText = (root: ReactTestRenderer.ReactTestInstance): string =>
  root
    .findAll(node => node.type === ('Text' as any))
    .map(n =>
      n.children
        .map(c => (typeof c === 'string' || typeof c === 'number' ? String(c) : ''))
        .join(''),
    )
    .join(' | ');

describe('HR Batch 2 (Final 6 Modules) Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Salary Management & Generate Letter APIs integrate /hr/salary/* and /hr/send-letter', async () => {
    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'sal-1',
        user: { _id: 'u-1', name: 'Sneha Nair', employeeId: 'EMP01', salary: 600000 },
        month: 'December',
        year: 2026,
        netSalary: 45000,
        isCredited: false,
      },
    ]);
    const list = await getHRSalariesApi();
    expect(mockedApi.get).toHaveBeenCalledWith('/hr/salary');
    expect(list[0].calc.netSalary).toBe(45000);

    mockedApi.post.mockResolvedValueOnce({
      salary: { _id: 'sal-1', netSalary: 47000, bonusAmount: 2000 },
    });
    expect(
      (
        await calculateHRSalaryApi('sal-1', {
          absentDays: 0,
          bonusAmount: 2000,
          pfEnabled: true,
        })
      ).calc.netSalary,
    ).toBe(47000);

    mockedApi.post.mockResolvedValueOnce({
      salary: { _id: 'sal-1', isCredited: true },
    });
    expect((await creditHRSalaryApi('sal-1')).isCredited).toBe(true);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'u-1', name: 'Sneha Nair', email: 'sneha@qirotec.com', salary: 600000 },
    ]);
    expect(await getHRLetterUsersApi()).toHaveLength(1);

    await expect(
      sendHRLetterApi({
        recipientName: '',
        recipientEmail: '',
        employeeType: 'Full-Time',
        category: 'Offer Letter',
        position: 'Developer',
      }),
    ).rejects.toThrow('Recipient name and email are required');

    mockedApi.post.mockResolvedValueOnce({ message: 'Sent' });
    const sent = await sendHRLetterApi({
      recipientName: 'Sneha Nair',
      recipientEmail: 'sneha@qirotec.com',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Mobile Developer',
    });
    expect(mockedApi.post).toHaveBeenLastCalledWith(
      '/hr/send-letter',
      expect.any(FormData),
    );
    expect(sent.recipientEmail).toBe('sneha@qirotec.com');
  });

  test('Leave Management API integrates personal & employee leave workflows', async () => {
    mockedApi.get.mockResolvedValueOnce({
      leaves: [
        { _id: 'lv-1', reason: 'Personal', fromDate: '2026-12-25', toDate: '2026-12-25', status: 'Pending' },
      ],
      leaveAllowance: 12,
      approvedUsedDays: 1,
      unpaidUsedDays: 0,
    });
    expect((await getHRMyLeavesApi()).leaves).toHaveLength(1);

    mockedApi.post.mockResolvedValueOnce({
      _id: 'lv-2',
      reason: 'Sick',
      fromDate: '2026-12-26',
      toDate: '2026-12-26',
      totalDays: 1,
    });
    expect(
      (
        await applyHRLeaveApi({
          fromDate: '2026-12-26',
          toDate: '2026-12-26',
          leaveType: 'Sick',
          reason: 'Sick',
          halfDay: false,
        })
      )._id,
    ).toBe('lv-2');

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'lv-1',
      reason: 'Updated personal',
      fromDate: '2026-12-25',
      toDate: '2026-12-25',
      status: 'Pending',
    });
    expect(
      (await updateHRMyLeaveApi('lv-1', { reason: 'Updated personal' })).reason,
    ).toBe('Updated personal');

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'mlv-1',
        user: { _id: 'u-1', name: 'Sneha Nair', role: 'employee', department: 'Technical' },
        reason: 'Trip',
        fromDate: '2026-12-28',
        toDate: '2026-12-28',
        status: 'Pending',
      },
    ]);
    expect(await getHRManagedLeavesApi()).toHaveLength(1);

    mockedApi.put.mockResolvedValueOnce({
      _id: 'mlv-1',
      user: { _id: 'u-1', name: 'Sneha Nair', role: 'employee' },
      status: 'Approved',
    });
    expect(
      (await updateHRManagedLeaveStatusApi('mlv-1', 'Approved', 'Enjoy')).status,
    ).toBe('Approved');
  });

  test('Hiring, Profile Verification & HR Profile APIs integrate with FormData & verification endpoints', async () => {
    mockedApi.get.mockResolvedValueOnce([
      { _id: 'c-1', name: 'Riya Sen', email: 'riya@mail.com', role: 'Mobile Dev', status: 'New' },
    ]);
    expect(await getHRHiringCandidatesApi()).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([]);
    expect(await getHRHiringVacanciesApi()).toEqual([]);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'l-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' },
    ]);
    expect(await getHREligibleInterviewersApi()).toHaveLength(1);

    mockedApi.post.mockResolvedValueOnce({
      name: 'Riya Sen',
      email: 'riya@mail.com',
      phone: '9876543210',
      notes: 'Parsed',
    });
    const parsed = await parseHRResumeApi('riya.pdf', {
      uri: 'content://docs/riya.pdf',
      name: 'riya.pdf',
      type: 'application/pdf',
    });
    expect(parsed.name).toBe('Riya Sen');

    mockedApi.post.mockResolvedValueOnce({
      candidate: { _id: 'c-2', name: 'Kabir', email: 'kabir@mail.com', status: 'New' },
    });
    expect((await createHRHiringCandidateApi({ name: 'Kabir' }))._id).toBe('c-2');

    mockedApi.put.mockResolvedValueOnce({
      candidate: { _id: 'c-2', name: 'Kabir', status: 'Shortlisted' },
    });
    expect(
      (await updateHRHiringCandidateApi('c-2', { status: 'Shortlisted' })).status,
    ).toBe('Shortlisted');

    mockedApi.put.mockResolvedValueOnce({
      candidate: { _id: 'c-2', assignedInterviewerIds: ['l-1'] },
    });
    expect((await assignHRInterviewersApi('c-2', ['l-1'])).assignedInterviewerIds).toHaveLength(1);

    mockedApi.post.mockResolvedValueOnce({ message: 'Email sent' });
    await sendHRHiringEmailApi('c-2', 'Interview', 'Join at 3 PM');

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'u-1', name: 'Sneha Nair', role: 'employee', documents: {} },
    ]);
    expect(await getHRVerificationUsersApi()).toHaveLength(1);

    mockedApi.patch.mockResolvedValueOnce({
      user: { _id: 'u-1', name: 'Sneha Nair', profileVerified: true, documents: {} },
    });
    expect(
      (await verifyHRUserDocumentApi('u-1', 'panCard', true)).profileVerified,
    ).toBe(true);

    mockedApi.get.mockResolvedValueOnce({
      _id: 'hr-1',
      name: 'Priya Shah',
      email: 'hr@qirotec.com',
      role: 'hr',
      phone: '9876543210',
    });
    expect((await getHRProfileApi()).email).toBe('hr@qirotec.com');

    mockedApi.put.mockResolvedValueOnce({
      user: { _id: 'hr-1', name: 'Priya Shah', email: 'hr@qirotec.com', phone: '9999999999' },
    });
    expect(
      (
        await updateHRProfileApi({ phone: '9999999999' }, ['cv'], {
          cv: {
            uri: 'content://docs/hr-cv.pdf',
            name: 'hr-cv.pdf',
            type: 'application/pdf',
          },
        })
      ).phone,
    ).toBe('9999999999');
    expect(mockedApi.put).toHaveBeenLastCalledWith(
      '/hr/profile',
      expect.any(FormData),
    );
  });

  test('Batch 2 HR screens display error & Retry on API failure without silent mock fallback', async () => {
    mockedApi.get.mockRejectedValue(new Error('HR Batch 2 API offline'));

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <HRSalaryScreen onShowToast={jest.fn()} />,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR Batch 2 API offline');
      expect(collectText(tree!.root)).toContain('Retry');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRLeavesScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR Batch 2 API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRHiringScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR Batch 2 API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRProfileVerificationScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR Batch 2 API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<HRProfileScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('HR Batch 2 API offline');
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  }, 15000);
});
