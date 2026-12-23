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
import { LEADER_DRAWER_ITEMS } from '../src/components/leader/LeaderDrawer';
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

describe('Tech Lead Batch 2 (Next 5 Website Modules) Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Remaining 5 website modules match LEADER_DRAWER_ITEMS order', () => {
    const labels = LEADER_DRAWER_ITEMS.map(item => item.label);
    expect(labels.slice(5)).toEqual([
      'Assigned Task',
      'Work Activity Logs',
      'Issues',
      'Leaves',
      'Hiring Requirement',
      'Profile',
    ]);
  });

  test('Assigned Task & Work Activity Logs APIs work for Tech Lead org-wide scope', async () => {
    mockedApi.get.mockResolvedValueOnce([
      { _id: 't-1', description: 'Org-wide Task 1', status: 'In Progress' },
      { _id: 't-2', description: 'Org-wide Task 2', status: 'Pending' },
    ]);
    expect(await getLeaderMyAssignedTasksApi()).toHaveLength(2);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'e-1', name: 'Sneha Nair', email: 'sneha@qirotec.com', isOnHoliday: false },
    ]);
    expect(await getLeaderTeamMembersByProjectApi('p-1')).toHaveLength(1);

    mockedApi.post.mockResolvedValueOnce({
      tasks: [{ _id: 't-3', description: 'New TL Task', status: 'Pending' }],
    });
    expect(
      (
        await assignLeaderTaskApi({
          description: 'New TL Task',
          assignedTo: ['e-1'],
        })
      )[0]._id,
    ).toBe('t-3');

    mockedApi.put.mockResolvedValueOnce({
      task: { _id: 't-3', description: 'New TL Task', status: 'Completed' },
    });
    expect(
      (await updateLeaderTaskApi('t-3', { status: 'Completed' })).status,
    ).toBe('Completed');

    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderTaskApi('t-3');
    expect(mockedApi.delete).toHaveBeenCalledWith('/leader/tasks/t-3');

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'lwl-1',
        date: '2026-12-23',
        user: { _id: 'e-1', name: 'Sneha Nair', role: 'employee' },
        entries: [
          { _id: 'ent-1', timeSlot: '09:30 AM - 10:30 AM', activity: 'Code review', status: 'Completed' },
        ],
      },
    ]);
    expect(await getLeaderWorkLogsApi({ date: '2026-12-23' })).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce({
      date: '2026-12-23',
      submittedTimeSlots: ['09:30 AM - 10:30 AM'],
    });
    expect(
      (await getLeaderWorkLogAvailabilityApi('2026-12-23')).submittedTimeSlots,
    ).toContain('09:30 AM - 10:30 AM');

    mockedApi.post.mockResolvedValueOnce({
      dailyLog: { _id: 'lwl-1', date: '2026-12-23', entries: [] },
    });
    await addLeaderWorkLogEntryApi({
      date: '2026-12-23',
      timeSlot: '10:30 AM - 11:30 AM',
      activity: 'Architecture review',
    });

    mockedApi.put.mockResolvedValueOnce({
      dailyLog: { _id: 'lwl-1', date: '2026-12-23', entries: [] },
    });
    await updateLeaderWorkLogEntryApi('e-1', 'ent-1', { status: 'In Progress' });
  });

  test('Leaves, Hiring Requirement, and Tech Lead Profile APIs integrate cleanly', async () => {
    mockedApi.get.mockResolvedValueOnce({
      leaves: [
        {
          _id: 'lv-1',
          reason: 'Conference',
          fromDate: '2026-12-28',
          toDate: '2026-12-28',
          totalDays: 1,
          status: 'Pending',
        },
      ],
      leaveAllowance: 12,
    });
    expect((await getLeaderMyLeavesApi()).leaves).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([]);
    expect(await getLeaderTeamLeavesApi()).toEqual([]);

    mockedApi.post.mockResolvedValueOnce({
      _id: 'lv-2',
      reason: 'Personal',
      fromDate: '2026-12-29',
      toDate: '2026-12-29',
      totalDays: 1,
      status: 'Pending',
    });
    expect(
      (
        await applyLeaderLeaveApi({
          fromDate: '2026-12-29',
          toDate: '2026-12-29',
          reason: 'Personal',
          halfDay: false,
        })
      )._id,
    ).toBe('lv-2');

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'lv-1',
      reason: 'Tech Conference',
      fromDate: '2026-12-28',
      toDate: '2026-12-28',
      totalDays: 1,
      status: 'Pending',
    });
    expect(
      (await updateLeaderMyLeaveApi('lv-1', { reason: 'Tech Conference' }))
        .reason,
    ).toBe('Tech Conference');

    mockedApi.get.mockResolvedValueOnce([]);
    expect(await getLeaderVacanciesApi()).toEqual([]);

    mockedApi.post.mockResolvedValueOnce({
      _id: 'v-1',
      jobRole: 'Backend Eng',
      positionTitle: 'Node.js Developer',
      department: 'Technical',
      numberOfEmployeesRequired: 1,
      status: 'Active',
    });
    const vac = await createLeaderVacancyApi({
      jobRole: 'Backend Eng',
      positionTitle: 'Node.js Developer',
      department: 'Technical',
      requiredSkills: 'Node, MongoDB',
      employmentType: 'Full-Time',
      priorityLevel: 'High',
      numberOfEmployeesRequired: 1,
      jobDescription: 'Build APIs',
    });
    expect(vac._id).toBe('v-1');

    mockedApi.put.mockResolvedValueOnce({ ...vac, status: 'Closed' });
    expect((await updateLeaderVacancyApi('v-1', { status: 'Closed' })).status).toBe(
      'Closed',
    );
    mockedApi.delete.mockResolvedValueOnce(undefined);
    await deleteLeaderVacancyApi('v-1');

    mockedApi.get.mockResolvedValueOnce([]);
    expect(await getLeaderAssignedInterviewsApi()).toEqual([]);

    mockedApi.patch.mockResolvedValueOnce({
      _id: 'c-1',
      name: 'Devika',
      interviewStatus: 'Completed',
    });
    await submitLeaderInterviewDecisionApi('c-1', {
      decision: 'Selected',
      notes: 'Great system design',
    });

    mockedApi.get.mockResolvedValueOnce({
      _id: 'tl-tech-1',
      name: 'Kunal Joshi',
      email: 'kunal@qirotec.com',
      role: 'tech_lead',
      position: 'Tech Lead',
      technicalReporting: { _id: 'mgr-1', name: 'Vikramaditya Rao' },
    });
    const prof = await getLeaderProfileApi();
    expect(prof.role).toBe('tech_lead');

    mockedApi.put.mockResolvedValueOnce({
      message: 'Profile updated successfully',
      user: { _id: 'tl-tech-1', name: 'Kunal Joshi', email: 'kunal@qirotec.com', phone: '9823910020' },
    });
    expect(
      (await updateLeaderProfileApi({ phone: '9823910020' })).phone,
    ).toBe('9823910020');
  });

  test('Tech Lead Batch 2 screens display error & Retry on API failure without mock fallback', async () => {
    mockedApi.get.mockRejectedValue(new Error('Tech Lead Batch 2 API offline'));

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <LeaderTasksScreen onShowToast={jest.fn()} />,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Tech Lead Batch 2 API offline');
      expect(collectText(tree!.root)).toContain('Retry');

      await ReactTestRenderer.act(async () => {
        tree!.update(<LeaderWorkLogsScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Tech Lead Batch 2 API offline');
      expect(collectText(tree!.root)).not.toContain('Aarav Mehta (You)');

      await ReactTestRenderer.act(async () => {
        tree!.update(<LeaderLeavesScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Tech Lead Batch 2 API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(<LeaderHiringScreen onShowToast={jest.fn()} />);
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Tech Lead Batch 2 API offline');

      await ReactTestRenderer.act(async () => {
        tree!.update(
          <LeaderProfileScreen
            userName="Kunal Joshi"
            userEmail="kunal@qirotec.com"
            userRole="tech_lead"
            userPosition="Tech Lead"
            onShowToast={jest.fn()}
          />,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Tech Lead Batch 2 API offline');
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  }, 15000);
});
