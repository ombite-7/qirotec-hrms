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
import { LeaderHiringScreen } from '../src/screens/leader/LeaderHiringScreen';
import { LeaderLeavesScreen } from '../src/screens/leader/LeaderLeavesScreen';
import { LeaderProfileScreen } from '../src/screens/leader/LeaderProfileScreen';
import { LeaderTasksScreen } from '../src/screens/leader/LeaderTasksScreen';
import { LeaderWorkLogsScreen } from '../src/screens/leader/LeaderWorkLogsScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  addLeaderWorkLogEntryApi,
  applyLeaderLeaveApi,
  assignLeaderTaskApi,
  createLeaderVacancyApi,
  deleteLeaderIssueApi,
  deleteLeaderTaskApi,
  deleteLeaderVacancyApi,
  getLeaderAssignedInterviewsApi,
  getLeaderMyAssignedTasksApi,
  getLeaderMyLeavesApi,
  getLeaderProfileApi,
  getLeaderTeamLeavesApi,
  getLeaderTeamMembersByProjectApi,
  getLeaderVacanciesApi,
  getLeaderWorkLogAvailabilityApi,
  getLeaderWorkLogsApi,
  submitLeaderInterviewDecisionApi,
  updateLeaderMyLeaveApi,
  updateLeaderProfileApi,
  updateLeaderTaskApi,
  updateLeaderVacancyApi,
  updateLeaderWorkLogEntryApi,
} from '../src/services/api/leaderApi';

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

describe('Team Lead Batch 2 (Final) Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Assigned Task API handles team members, assign (JSON & FormData), update, delete, and validation', async () => {
    mockedApi.get.mockResolvedValueOnce([
      { _id: 'e-1', name: 'Sneha Nair', email: 'sneha@qirotec.com', isOnHoliday: true },
    ]);
    const members = await getLeaderTeamMembersByProjectApi('p-1');
    expect(mockedApi.get).toHaveBeenCalledWith('/leader/team-members?projectId=p-1');
    expect(members[0].isOnHoliday).toBe(true);

    await expect(
      assignLeaderTaskApi({ description: '', assignedTo: [] }),
    ).rejects.toThrow('Employee and task description are required');

    mockedApi.post.mockResolvedValueOnce({
      tasks: [
        {
          _id: 't-1',
          description: 'Ship Batch 2',
          status: 'Pending',
          assignedTo: { _id: 'e-1', name: 'Sneha Nair' },
        },
      ],
    });
    const created = await assignLeaderTaskApi({
      description: 'Ship Batch 2',
      assignedTo: ['e-1'],
      files: [
        { uri: 'content://docs/spec.pdf', name: 'spec.pdf', type: 'application/pdf' },
      ],
    });
    expect(mockedApi.post).toHaveBeenCalledWith(
      '/leader/assign-task',
      expect.any(FormData),
    );
    expect(created).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([{ _id: 't-1', description: 'Ship Batch 2', status: 'Pending' }]);
    expect(await getLeaderMyAssignedTasksApi()).toHaveLength(1);

    mockedApi.put.mockResolvedValueOnce({
      task: { _id: 't-1', description: 'Ship Batch 2 Updated', status: 'In Progress' },
    });
    expect(
      (
        await updateLeaderTaskApi('t-1', {
          description: 'Ship Batch 2 Updated',
          status: 'In Progress',
        })
      ).status,
    ).toBe('In Progress');

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderTaskApi('t-1');
    expect(mockedApi.delete).toHaveBeenCalledWith('/leader/tasks/t-1');
  });

  test('Work Activity Logs and Issues APIs map logs, availability, add/update, and delete issue', async () => {
    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'lwl-1',
        date: '2026-12-23',
        user: { _id: 'e-1', name: 'Sneha Nair', role: 'employee' },
        entries: [
          {
            _id: 'ent-1',
            timeSlot: '09:30 AM - 10:30 AM',
            activity: 'Testing API',
            status: 'Blocked',
          },
        ],
      },
    ]);
    const logs = await getLeaderWorkLogsApi({ date: '2026-12-23', userId: 'e-1' });
    expect(mockedApi.get).toHaveBeenCalledWith(
      '/leader/work-logs?date=2026-12-23&userId=e-1',
    );
    expect(logs[0].entries[0].status).toBe('Error');

    mockedApi.get.mockResolvedValueOnce({
      date: '2026-12-23',
      submittedTimeSlots: ['09:30 AM - 10:30 AM'],
    });
    const avail = await getLeaderWorkLogAvailabilityApi('2026-12-23');
    expect(avail.submittedTimeSlots).toContain('09:30 AM - 10:30 AM');

    mockedApi.post.mockResolvedValueOnce({
      dailyLog: { _id: 'lwl-1', date: '2026-12-23', entries: [] },
    });
    await addLeaderWorkLogEntryApi({
      date: '2026-12-23',
      timeSlot: '10:30 AM - 11:30 AM',
      activity: 'Reviewed PR',
    });
    expect(mockedApi.post).toHaveBeenCalledWith(
      '/leader/work-logs',
      expect.objectContaining({ activity: 'Reviewed PR' }),
    );

    mockedApi.put.mockResolvedValueOnce({
      dailyLog: { _id: 'lwl-1', date: '2026-12-23', entries: [] },
    });
    await updateLeaderWorkLogEntryApi('e-1', 'ent-1', {
      activity: 'Updated log',
      status: 'Completed',
    });
    expect(mockedApi.put).toHaveBeenCalledWith(
      '/leader/work-logs/e-1/ent-1',
      expect.objectContaining({ status: 'Completed' }),
    );

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderIssueApi('iss-1');
    expect(mockedApi.delete).toHaveBeenCalledWith('/issues/iss-1');
  });

  test('Leaves API fetches personal & read-only team leaves, applies, and updates pending leaves', async () => {
    mockedApi.get.mockResolvedValueOnce({
      leaves: [
        {
          _id: 'lv-1',
          reason: 'Personal',
          fromDate: '2026-12-25',
          toDate: '2026-12-25',
          totalDays: 1,
          status: 'Pending',
        },
      ],
      leaveAllowance: 12,
    });
    const myLeaves = await getLeaderMyLeavesApi();
    expect(myLeaves.leaveAllowance).toBe(12);
    expect(myLeaves.leaves).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'tlv-1',
        user: { _id: 'e-1', name: 'Sneha Nair', employeeId: 'EMP01' },
        reason: 'Medical',
        fromDate: '2026-12-26',
        toDate: '2026-12-26',
        totalDays: 1,
        status: 'Pending',
      },
    ]);
    const teamLeaves = await getLeaderTeamLeavesApi();
    expect(teamLeaves[0].employee.name).toBe('Sneha Nair');

    mockedApi.post.mockResolvedValueOnce({
      _id: 'lv-2',
      reason: 'Vacation',
      fromDate: '2026-12-28',
      toDate: '2026-12-29',
      totalDays: 2,
      status: 'Pending',
    });
    expect(
      (
        await applyLeaderLeaveApi({
          fromDate: '2026-12-28',
          toDate: '2026-12-29',
          reason: 'Vacation',
          halfDay: false,
        })
      ).totalDays,
    ).toBe(2);

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'lv-1',
      reason: 'Updated personal',
      fromDate: '2026-12-25',
      toDate: '2026-12-25',
      totalDays: 1,
      status: 'Pending',
    });
    expect(
      (
        await updateLeaderMyLeaveApi('lv-1', {
          reason: 'Updated personal',
        })
      ).reason,
    ).toBe('Updated personal');
  });

  test('Hiring Requirement and Leader Profile APIs support vacancies, interview decisions, and FormData profile upload', async () => {
    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'v-1',
        jobRole: 'React Native Dev',
        positionTitle: 'Mobile Engineer',
        department: 'Technical',
        numberOfEmployeesRequired: 2,
        status: 'Active',
      },
    ]);
    const vacancies = await getLeaderVacanciesApi();
    expect(vacancies[0].numberOfEmployeesRequired).toBe(2);

    mockedApi.post.mockResolvedValueOnce({
      _id: 'v-2',
      jobRole: 'QA Engineer',
      positionTitle: 'QA Lead',
      department: 'Technical',
      numberOfEmployeesRequired: 1,
      status: 'Active',
    });
    const createdVac = await createLeaderVacancyApi({
      jobRole: 'QA Engineer',
      positionTitle: 'QA Lead',
      department: 'Technical',
      requiredSkills: 'Jest, Appium',
      employmentType: 'Full-Time',
      priorityLevel: 'High',
      numberOfEmployeesRequired: 1,
      jobDescription: 'Lead mobile QA',
    });
    expect(createdVac._id).toBe('v-2');

    mockedApi.put.mockResolvedValueOnce({ ...createdVac, status: 'Closed' });
    expect((await updateLeaderVacancyApi('v-2', { status: 'Closed' })).status).toBe(
      'Closed',
    );

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderVacancyApi('v-2');
    expect(mockedApi.delete).toHaveBeenCalledWith('/vacancies/v-2');

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'c-1', name: 'Riya Sen', interviewStatus: 'Scheduled' },
    ]);
    expect(await getLeaderAssignedInterviewsApi()).toHaveLength(1);

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'c-1',
      name: 'Riya Sen',
      interviewStatus: 'Completed',
    });
    await submitLeaderInterviewDecisionApi('c-1', {
      decision: 'Selected',
      notes: 'Strong RN skills',
    });
    expect(mockedApi.patch).toHaveBeenCalledWith(
      '/leader/hiring/candidates/c-1/interview-decision',
      { decision: 'Selected', notes: 'Strong RN skills' },
    );

    mockedApi.get.mockResolvedValueOnce({
      _id: 'leader-1',
      name: 'Aarav Mehta',
      email: 'aarav@qirotec.com',
      role: 'leader',
      documents: { panCard: { path: 'https://cdn/pan.pdf', verified: true } },
    });
    const profile = await getLeaderProfileApi();
    expect(profile.documents?.panCard?.verified).toBe(true);

    mockedApi.put.mockResolvedValueOnce({
      message: 'Profile updated successfully',
      user: { _id: 'leader-1', name: 'Aarav Mehta', email: 'aarav@qirotec.com', phone: '9999999999' },
    });
    const updatedProfile = await updateLeaderProfileApi({
      phone: '9999999999',
      uploadedDocuments: {
        cv: { uri: 'content://docs/cv.pdf', name: 'cv.pdf', type: 'application/pdf' },
      },
    });
    expect(mockedApi.put).toHaveBeenCalledWith(
      '/leader/profile',
      expect.any(FormData),
    );
    expect(updatedProfile.phone).toBe('9999999999');
  });

  test('Batch 2 screens display error & Retry on API failure without silent mock fallback', async () => {
    mockedApi.get.mockRejectedValue(new Error('Backend connection refused'));

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <LeaderTasksScreen onShowToast={jest.fn()} />,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Backend connection refused');
      expect(collectText(tree!.root)).toContain('Retry');

      await ReactTestRenderer.act(async () => {
        tree!.update(<LeaderWorkLogsScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Backend connection refused');

      await ReactTestRenderer.act(async () => {
        tree!.update(<LeaderLeavesScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Backend connection refused');

      await ReactTestRenderer.act(async () => {
        tree!.update(<LeaderHiringScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Backend connection refused');

      await ReactTestRenderer.act(async () => {
        tree!.update(
          <LeaderProfileScreen
            userName="Aarav Mehta"
            userEmail="aarav@qirotec.com"
            onShowToast={jest.fn()}
          />,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Backend connection refused');
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  }, 15000);
});
