import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

const mockGetGenericPassword = jest.fn();

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly',
  },
  setGenericPassword: jest.fn(async () => ({
    service: 'com.qirotechrmsmobile.auth',
  })),
  getGenericPassword: (...args: unknown[]) => mockGetGenericPassword(...args),
  resetGenericPassword: jest.fn(async () => true),
}));

import { EmployeeIssuesScreen } from '../src/screens/employee/EmployeeIssuesScreen';
import { EmployeeProjectsScreen } from '../src/screens/employee/EmployeeProjectsScreen';
import { EmployeeTasksScreen } from '../src/screens/employee/EmployeeTasksScreen';
import { EmployeeTeamsScreen } from '../src/screens/employee/EmployeeTeamsScreen';
import {
  createEmployeeIssueApi,
  employeeCheckInApi,
  employeeCheckOutApi,
  employeeEndBreakApi,
  employeeStartBreakApi,
  getEmployeeAttendanceByDateApi,
  getEmployeeAttendanceRangeApi,
  getEmployeeDashboardApi,
  getEmployeeHolidaysRangeApi,
  getEmployeeIssueRecipientsApi,
  getEmployeeIssuesApi,
  getEmployeeProjectsApi,
  getEmployeeTasksApi,
  getEmployeeTeamsApi,
  getTodayCelebrationsApi,
  updateEmployeeIssueApi,
  updateEmployeeTaskStatusApi,
} from '../src/services/api/employeeApi';

const flush = (ms = 80) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string =>
  node.children
    .map(child => (typeof child === 'string' ? child : extractText(child)))
    .join(' ');

const mockResponse = (status: number, body: unknown, statusText = 'OK'): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    statusText,
    text: async () =>
      body === undefined || body === null
        ? ''
        : typeof body === 'string'
        ? body
        : JSON.stringify(body),
  }) as unknown as Response;

describe('Employee Batch 1 Backend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGenericPassword.mockResolvedValue({
      username: 'session',
      password: JSON.stringify({
        token: 'employee-jwt-token',
        id: 'u-emp-1',
        name: 'Riya Sharma',
        email: 'riya@qirotech.com',
        role: 'employee',
        position: 'Full Stack Developer',
      }),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('calls Dashboard, Tasks, Projects, Teams, and Leave summary endpoints', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/employee/dashboard')) {
        return mockResponse(200, { employeeName: 'Riya Sharma' });
      }
      if (url.endsWith('/employee/leave/my')) {
        return mockResponse(200, [
          {
            _id: 'lv-1',
            leaveType: 'Casual',
            reason: 'Personal',
            fromDate: '2026-12-28T00:00:00.000Z',
            toDate: '2026-12-28T00:00:00.000Z',
            status: 'Pending',
          },
        ]);
      }
      if (url.endsWith('/employee/tasks')) {
        return mockResponse(200, [
          {
            _id: 't-1',
            description: 'Implement API client',
            status: 'In Progress',
            project: { _id: 'p-1', name: 'HRMS Mobile' },
            assignedBy: { _id: 'tl-1', name: 'Aarav Mehta' },
          },
        ]);
      }
      if (url.endsWith('/employee/projects')) {
        return mockResponse(200, [
          {
            _id: 'p-1',
            name: 'HRMS Mobile',
            status: 'In Progress',
            completion: 75,
            completedTasks: 3,
            totalTasks: 4,
            members: [{ _id: 'u-emp-1', name: 'Riya Sharma' }],
          },
        ]);
      }
      if (url.endsWith('/employee/teams')) {
        return mockResponse(200, [
          {
            _id: 'tm-1',
            name: 'Core Mobile Squad',
            leader: { _id: 'tl-1', name: 'Aarav Mehta' },
            members: [{ _id: 'u-emp-1', name: 'Riya Sharma' }],
          },
        ]);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const dash = await getEmployeeDashboardApi('Riya Sharma');
    expect(dash.employeeName).toBe('Riya Sharma');
    expect(dash.leaves).toHaveLength(1);
    expect(dash.tasks).toHaveLength(1);
    expect(dash.projects).toHaveLength(1);

    const tasks = await getEmployeeTasksApi();
    expect(tasks[0].project?.name).toBe('HRMS Mobile');

    const projects = await getEmployeeProjectsApi();
    expect(projects[0].completion).toBe(75);

    const teams = await getEmployeeTeamsApi();
    expect(teams[0].leader?.name).toBe('Aarav Mehta');
  });

  it('calls Attendance check-in/out, break start/end, range, holidays, and celebrations', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/employee/attendance?date=')) {
        return mockResponse(200, {
          _id: 'att-1',
          date: '2026-12-22T00:00:00.000Z',
          checkIn: '2026-12-22T04:00:00.000Z',
          status: 'Present',
          breaks: [],
          total_break_minutes: 0,
        });
      }
      if (url.includes('/employee/attendance?start=')) {
        return mockResponse(200, {
          '2026-12-22': {
            checkIn: '2026-12-22T04:00:00.000Z',
            status: 'Present',
            breaks: [],
            total_break_minutes: 0,
          },
        });
      }
      if (url.endsWith('/employee/attendance/checkin') && init?.method === 'POST') {
        return mockResponse(200, {
          attendance: {
            _id: 'att-1',
            checkIn: '2026-12-22T04:00:00.000Z',
            status: 'Present',
            breaks: [],
          },
        });
      }
      if (url.endsWith('/employee/attendance/break/start') && init?.method === 'POST') {
        return mockResponse(200, {
          attendance: {
            _id: 'att-1',
            checkIn: '2026-12-22T04:00:00.000Z',
            breaks: [{ start: '2026-12-22T07:00:00.000Z', end: null }],
            is_on_break: true,
          },
        });
      }
      if (url.endsWith('/employee/attendance/break/end') && init?.method === 'POST') {
        return mockResponse(200, {
          attendance: {
            _id: 'att-1',
            checkIn: '2026-12-22T04:00:00.000Z',
            breaks: [{ start: '2026-12-22T07:00:00.000Z', end: '2026-12-22T07:15:00.000Z' }],
            total_break_minutes: 15,
            is_on_break: false,
          },
        });
      }
      if (url.endsWith('/employee/attendance/checkout') && init?.method === 'POST') {
        return mockResponse(200, {
          attendance: {
            _id: 'att-1',
            checkIn: '2026-12-22T04:00:00.000Z',
            checkOut: '2026-12-22T13:00:00.000Z',
            status: 'Present',
          },
        });
      }
      if (url.includes('/employee/holidays?')) {
        return mockResponse(200, [
          { _id: 'h-1', date: '2026-12-25', description: 'Christmas', type: 'CUSTOM' },
        ]);
      }
      if (url.endsWith('/employee/celebrations/today')) {
        return mockResponse(200, {
          birthdays: [{ id: 'u-2', name: 'Karan', email: 'k@q.com', role: 'employee', date: '1998-12-22' }],
          workAnniversaries: [],
          marriageAnniversaries: [],
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const today = await getEmployeeAttendanceByDateApi('2026-12-22');
    expect(today?.status).toBe('Present');

    const range = await getEmployeeAttendanceRangeApi('2026-12-01', '2026-12-31');
    expect(range['2026-12-22'].status).toBe('Present');

    expect((await employeeCheckInApi()).status).toBe('Present');
    expect((await employeeStartBreakApi()).is_on_break).toBe(true);
    expect((await employeeEndBreakApi()).total_break_minutes).toBe(15);
    expect((await employeeCheckOutApi()).checkOut).toBeTruthy();

    const holidays = await getEmployeeHolidaysRangeApi('2026-12-01', '2026-12-31');
    expect(holidays[0].description).toBe('Christmas');

    const celebrations = await getTodayCelebrationsApi();
    expect(celebrations.birthdays).toHaveLength(1);
  });

  it('calls PATCH /employee/tasks/:taskId/status and renders error/retry on Tasks, Projects, and Teams', async () => {
    let failTasks = true;
    let failProjects = true;
    let failTeams = true;

    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/employee/tasks')) {
        if (failTasks) {
          failTasks = false;
          return mockResponse(500, { message: 'Tasks failed' });
        }
        return mockResponse(200, [
          {
            _id: 't-1',
            description: 'Implement API client',
            status: 'In Progress',
            project: { _id: 'p-1', name: 'HRMS Mobile' },
          },
        ]);
      }
      if (url.endsWith('/employee/tasks/t-1/status') && init?.method === 'PATCH') {
        return mockResponse(200, {
          message: 'Task status updated',
          task: {
            _id: 't-1',
            description: 'Implement API client',
            status: 'Completed',
            completedAt: '2026-12-22T10:00:00.000Z',
          },
        });
      }
      if (url.endsWith('/employee/projects')) {
        if (failProjects) {
          failProjects = false;
          return mockResponse(500, { message: 'Projects failed' });
        }
        return mockResponse(200, [
          { _id: 'p-1', name: 'HRMS Mobile', status: 'In Progress', completion: 80 },
        ]);
      }
      if (url.endsWith('/employee/teams')) {
        if (failTeams) {
          failTeams = false;
          return mockResponse(500, { message: 'Teams failed' });
        }
        return mockResponse(200, [
          {
            _id: 'tm-1',
            name: 'Core Mobile Squad',
            leader: { _id: 'tl-1', name: 'Aarav Mehta' },
            members: [],
          },
        ]);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const updatedTask = await updateEmployeeTaskStatusApi('t-1', 'Completed', {
      completionDescription: 'Done',
    });
    expect(updatedTask.status).toBe('Completed');

    let taskTree!: ReactTestRenderer.ReactTestRenderer;
    let projTree!: ReactTestRenderer.ReactTestRenderer;
    let teamTree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      taskTree = ReactTestRenderer.create(<EmployeeTasksScreen onShowToast={jest.fn()} />);
      projTree = ReactTestRenderer.create(<EmployeeProjectsScreen onShowToast={jest.fn()} />);
      teamTree = ReactTestRenderer.create(<EmployeeTeamsScreen onShowToast={jest.fn()} />);
      await flush(120);
    });

    expect(taskTree.root.findByProps({ testID: 'emp-tasks-error' })).toBeTruthy();
    expect(projTree.root.findByProps({ testID: 'emp-projects-error' })).toBeTruthy();
    expect(teamTree.root.findByProps({ testID: 'emp-teams-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      taskTree.root.findByProps({ testID: 'emp-tasks-retry' }).props.onPress();
      projTree.root.findByProps({ testID: 'emp-projects-retry' }).props.onPress();
      teamTree.root.findByProps({ testID: 'emp-teams-retry' }).props.onPress();
      await flush(120);
    });

    expect(extractText(taskTree.root)).toContain('Implement API client');
    expect(extractText(projTree.root)).toContain('HRMS Mobile');
    expect(extractText(teamTree.root)).toContain('Core Mobile Squad');

    await ReactTestRenderer.act(async () => {
      taskTree.unmount();
      projTree.unmount();
      teamTree.unmount();
    });
  });

  it('calls Raise Ticket (/api/issues) endpoints, validates required fields, and renders EmployeeIssuesScreen', async () => {
    const issueFixture = {
      _id: 'iss-1',
      title: 'VPN Access Issue',
      description: 'Cannot connect to staging VPN',
      priority: 'High',
      category: 'Access Issue',
      status: 'Open',
      raisedBy: { _id: 'u-emp-1', name: 'Riya Sharma', role: 'employee' },
      assignedTo: { _id: 'tl-1', name: 'Aarav Mehta', role: 'team_lead' },
      comments: [],
      attachments: [],
      createdAt: '2026-12-22T08:00:00.000Z',
    };

    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/issues/recipients')) {
        return mockResponse(200, [
          { _id: 'tl-1', name: 'Aarav Mehta', role: 'team_lead', position: 'Team Lead' },
        ]);
      }
      if (url.endsWith('/issues') && (!init?.method || init.method === 'GET')) {
        return mockResponse(200, [issueFixture]);
      }
      if (url.endsWith('/issues') && init?.method === 'POST') {
        return mockResponse(201, issueFixture);
      }
      if (url.endsWith('/issues/iss-1') && init?.method === 'PATCH') {
        return mockResponse(200, { ...issueFixture, status: 'In Progress' });
      }
      if (url.endsWith('/employee/projects')) {
        return mockResponse(200, []);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const recipients = await getEmployeeIssueRecipientsApi();
    expect(recipients[0].name).toBe('Aarav Mehta');

    await expect(
      createEmployeeIssueApi({
        title: '',
        description: 'Missing title',
        assignedToId: 'tl-1',
      }),
    ).rejects.toThrow('Title, description, and recipient');

    const created = await createEmployeeIssueApi({
      title: 'VPN Access Issue',
      description: 'Cannot connect to staging VPN',
      assignedToId: 'tl-1',
      category: 'Access Issue',
      priority: 'High',
    });
    expect(created.title).toBe('VPN Access Issue');

    const updated = await updateEmployeeIssueApi('iss-1', {
      status: 'In Progress',
      comment: 'Investigating',
    });
    expect(updated.status).toBe('In Progress');

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeIssuesScreen
          onShowToast={jest.fn()}
          getIssuesFn={getEmployeeIssuesApi}
          getRecipientsFn={getEmployeeIssueRecipientsApi}
          getProjectsFn={getEmployeeProjectsApi}
          createIssueFn={createEmployeeIssueApi}
          updateIssueFn={updateEmployeeIssueApi}
        />,
      );
      await flush(120);
    });

    const text = extractText(tree.root);
    expect(text).toContain('Raise Ticket');
    expect(text).toContain('VPN Access Issue');

    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
