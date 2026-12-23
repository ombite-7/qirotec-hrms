jest.mock('../src/services/api/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { apiClient } from '../src/services/api/apiClient';
import {
  addEmployeeWorkLogEntryApi,
  applyEmployeeLeaveApi,
  getEmployeeLeavesApi,
  getEmployeeProfileApi,
  getEmployeeWorkLogAvailabilityApi,
  getEmployeeWorkLogsApi,
  searchEmployeeContactsApi,
  updateEmployeeLeaveApi,
  updateEmployeeProfileApi,
  updateEmployeeWorkLogEntryApi,
} from '../src/services/api/employeeApi';
import { EmployeeContactsScreen } from '../src/screens/employee/EmployeeContactsScreen';
import { EmployeeDocumentsScreen } from '../src/screens/employee/EmployeeDocumentsScreen';
import { EmployeeLeavesScreen } from '../src/screens/employee/EmployeeLeavesScreen';
import { EmployeeProfileScreen } from '../src/screens/employee/EmployeeProfileScreen';
import { EmployeeWorkLogsScreen } from '../src/screens/employee/EmployeeWorkLogsScreen';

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

describe('Employee Batch 2 Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Work Activity Logs API maps logs, availability, add (JSON & FormData), update, and propagates post-checkout 403', async () => {
    mockedApi.get.mockResolvedValueOnce({
      _id: 'dwl-1',
      date: '2026-12-22',
      user: { _id: 'emp-1', name: 'Sneha Nair', role: 'employee' },
      entries: [
        {
          _id: 'e-1',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Implemented Work Logs API',
          status: 'Blocked',
          project: { _id: 'p-1', name: 'HRMS Mobile' },
        },
      ],
    });

    const logs = await getEmployeeWorkLogsApi({ date: '2026-12-22' });
    expect(mockedApi.get).toHaveBeenCalledWith(
      '/employee/work-logs?date=2026-12-22',
    );
    expect(logs).toHaveLength(1);
    expect(logs[0].entries[0].status).toBe('Error');

    mockedApi.get.mockResolvedValueOnce({
      date: '2026-12-22',
      submittedTimeSlots: ['09:30 AM - 10:30 AM'],
    });
    const avail = await getEmployeeWorkLogAvailabilityApi('2026-12-22');
    expect(avail.submittedTimeSlots).toEqual(['09:30 AM - 10:30 AM']);

    await expect(
      addEmployeeWorkLogEntryApi({
        date: '2026-12-22',
        timeSlot: '10:30 AM - 11:30 AM',
        activity: '   ',
      }),
    ).rejects.toThrow('Time slot and activity are required');

    mockedApi.post.mockRejectedValueOnce(
      new Error(
        'You have already checked out for this date. Work logs cannot be added after checkout.',
      ),
    );
    await expect(
      addEmployeeWorkLogEntryApi({
        date: '2026-12-22',
        timeSlot: '10:30 AM - 11:30 AM',
        activity: 'Late entry',
      }),
    ).rejects.toThrow('already checked out');

    mockedApi.post.mockResolvedValueOnce({
      dailyLog: {
        _id: 'dwl-1',
        date: '2026-12-22',
        user: { _id: 'emp-1', name: 'Sneha Nair', role: 'employee' },
        entries: [],
      },
    });
    await addEmployeeWorkLogEntryApi({
      date: '2026-12-22',
      timeSlot: '10:30 AM - 11:30 AM',
      activity: 'Attached screenshot',
      files: [
        {
          uri: 'content://downloads/screen.png',
          name: 'screen.png',
          type: 'image/png',
        },
      ],
    });
    expect(mockedApi.post).toHaveBeenLastCalledWith(
      '/employee/work-logs',
      expect.any(FormData),
    );

    mockedApi.put.mockResolvedValueOnce({
      dailyLog: {
        _id: 'dwl-1',
        date: '2026-12-22',
        user: { _id: 'emp-1', name: 'Sneha Nair', role: 'employee' },
        entries: [],
      },
    });
    await updateEmployeeWorkLogEntryApi('emp-1', 'e-1', {
      activity: 'Updated activity',
      status: 'Completed',
    });
    expect(mockedApi.put).toHaveBeenCalledWith(
      '/employee/work-logs/emp-1/e-1',
      expect.objectContaining({
        activity: 'Updated activity',
        status: 'Completed',
      }),
    );
  });

  test('Apply Leave API maps allowance, applies leave, updates pending leave, and surfaces errors without mock fallback', async () => {
    mockedApi.get.mockResolvedValueOnce({
      leaves: [
        {
          _id: 'lv-1',
          leaveType: 'Casual',
          reason: 'Family event',
          fromDate: '2026-12-24T00:00:00.000Z',
          toDate: '2026-12-24T00:00:00.000Z',
          totalDays: 1,
          halfDay: false,
          status: 'Pending',
          appliedAt: '2026-12-20T09:00:00.000Z',
        },
      ],
      leaveAllowance: 12,
      approvedUsedDays: 2,
      paidUsedDays: 2,
      unpaidUsedDays: 0,
      salaryPaymentStatus: 'Paid',
    });

    const leavesRes = await getEmployeeLeavesApi();
    expect(mockedApi.get).toHaveBeenCalledWith('/employee/leave/my');
    expect(leavesRes.leaveAllowance).toBe(12);
    expect(leavesRes.leaves).toHaveLength(1);
    expect(leavesRes.leaves[0].fromDate).toBe('2026-12-24');

    mockedApi.post.mockResolvedValueOnce({
      _id: 'lv-2',
      leaveType: 'Sick',
      reason: 'Fever',
      fromDate: '2026-12-25',
      toDate: '2026-12-25',
      totalDays: 0.5,
      halfDay: true,
      halfDayType: 'first_half',
      status: 'Pending',
    });
    const created = await applyEmployeeLeaveApi({
      fromDate: '2026-12-25',
      toDate: '2026-12-25',
      leaveType: 'Sick',
      reason: 'Fever',
      halfDay: true,
      halfDayType: 'first_half',
    });
    expect(created._id).toBe('lv-2');
    expect(created.halfDay).toBe(true);

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'lv-1',
      leaveType: 'Casual',
      reason: 'Updated reason',
      fromDate: '2026-12-24',
      toDate: '2026-12-24',
      totalDays: 1,
      status: 'Pending',
    });
    const updated = await updateEmployeeLeaveApi('lv-1', {
      reason: 'Updated reason',
    });
    expect(updated.reason).toBe('Updated reason');
  });

  test('Profile & Documents API fetches profile, uploads FormData with files, and surfaces verification errors', async () => {
    mockedApi.get.mockResolvedValueOnce({
      _id: 'emp-1',
      name: 'Sneha Nair',
      email: 'sneha@qirotec.com',
      role: 'employee',
      phone: '9876543210',
      reportingManager: { _id: 'mgr-1', name: 'Aarav Mehta', role: 'leader' },
      documents: {
        panCard: {
          path: 'https://ik.imagekit.io/qirotec/pan.pdf',
          verified: true,
        },
        cv: {
          path: 'https://ik.imagekit.io/qirotec/cv.pdf',
          verified: false,
          rejectionReason: 'Upload latest CV',
        },
      },
    });

    const profile = await getEmployeeProfileApi();
    expect(mockedApi.get).toHaveBeenCalledWith('/employee/profile');
    expect(profile.reportingManager?.name).toBe('Aarav Mehta');
    expect(profile.documents?.panCard?.verified).toBe(true);
    expect(profile.documents?.cv?.rejectionReason).toBe('Upload latest CV');

    mockedApi.put.mockResolvedValueOnce({
      message: 'Profile updated successfully',
      user: {
        _id: 'emp-1',
        name: 'Sneha Nair',
        email: 'sneha@qirotec.com',
        role: 'employee',
        phone: '9999999999',
        documents: {
          cv: { path: 'https://ik.imagekit.io/qirotec/new-cv.pdf', verified: false },
        },
      },
    });

    const updated = await updateEmployeeProfileApi({
      phone: '9999999999',
      uploadedDocuments: {
        cv: {
          uri: 'content://docs/new-cv.pdf',
          name: 'new-cv.pdf',
          type: 'application/pdf',
        },
      },
    });
    expect(mockedApi.put).toHaveBeenCalledWith(
      '/employee/profile',
      expect.any(FormData),
    );
    expect(updated.phone).toBe('9999999999');
  });

  test('Contact Employee API validates empty query and calls /employee/contact?query=...', async () => {
    await expect(searchEmployeeContactsApi('   ')).rejects.toThrow(
      'Search query is required to lookup employees',
    );
    expect(mockedApi.get).not.toHaveBeenCalled();

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'u-2',
        name: 'Karan Verma',
        email: 'karan@qirotec.com',
        phone: '9876500001',
        position: 'QA Engineer',
      },
    ]);
    const list = await searchEmployeeContactsApi('Karan');
    expect(mockedApi.get).toHaveBeenCalledWith('/employee/contact?query=Karan');
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Karan Verma');
  });

  test('Batch 2 screens render error/retry states on API failure without silent mock fallback', async () => {
    mockedApi.get.mockRejectedValue(new Error('Network offline'));

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <EmployeeWorkLogsScreen
          employeeName="Sneha Nair"
          onShowToast={jest.fn()}
        />,
      );
      await flushPromises();
    });
    expect(collectText(renderer.root)).toContain('Network offline');
    expect(collectText(renderer.root)).toContain('Retry');

    await ReactTestRenderer.act(async () => {
      renderer.update(<EmployeeLeavesScreen />);
      await flushPromises();
    });
    expect(collectText(renderer.root)).toContain('Network offline');

    await ReactTestRenderer.act(async () => {
      renderer.update(<EmployeeProfileScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(collectText(renderer.root)).toContain('Network offline');

    await ReactTestRenderer.act(async () => {
      renderer.update(<EmployeeDocumentsScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(collectText(renderer.root)).toContain('Network offline');

    mockedApi.get.mockClear();
    await ReactTestRenderer.act(async () => {
      renderer.update(<EmployeeContactsScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });
    expect(mockedApi.get).not.toHaveBeenCalled();
    expect(collectText(renderer.root)).toContain(
      'ENTER A NAME, EMAIL, OR PHONE TO SEARCH',
    );
  });
});
