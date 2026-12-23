import React from 'react';
import { Linking, TouchableOpacity } from 'react-native';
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

import { AdminTasksScreen } from '../src/screens/admin/AdminTasksScreen';
import { AdminVacanciesScreen } from '../src/screens/admin/AdminVacanciesScreen';
import { HRProfileVerificationScreen } from '../src/screens/hr/HRProfileVerificationScreen';
import { HRWorkLogsScreen } from '../src/screens/hr/HRWorkLogsScreen';
import {
  getAdminTasksApi,
  getAdminVacanciesApi,
  getAdminVerificationUsersApi,
  getAdminWorkLogUsersApi,
  getAdminWorkLogsApi,
  verifyAdminUserDocumentApi,
} from '../src/services/api/adminApi';

const flush = (ms = 60) =>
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

const tasksFixture = [
  {
    _id: 'task-1',
    description: 'Build Admin Batch 3 API integration',
    status: 'In Progress',
    priority: 'High',
    deadline: '2099-12-31T00:00:00.000Z',
    assignedTo: { _id: 'u-1', name: 'Riya Sharma' },
    assignedBy: { _id: 'tl-1', name: 'Aarav Mehta' },
    project: { _id: 'proj-1', name: 'HRMS Mobile App' },
  },
  {
    _id: 'task-2',
    description: 'Overdue legacy migration',
    status: 'Delayed',
    priority: 'Medium',
    deadline: '2020-01-01T00:00:00.000Z',
    assignedTo: { _id: 'u-2', name: 'Karan Verma' },
    assignedBy: { _id: 'tl-1', name: 'Aarav Mehta' },
    project: { _id: 'proj-2', name: 'Legacy Portal' },
  },
];

const workLogsFixture = [
  {
    _id: 'wl-1',
    date: '2026-12-22',
    user: {
      _id: 'u-1',
      name: 'Riya Sharma',
      role: 'employee',
      position: 'Full Stack Developer',
      department: 'Engineering',
      employeeId: 'QTI010',
    },
    entries: [
      {
        _id: 'entry-1',
        timeSlot: '09:30 AM - 10:30 AM',
        activity: 'Implemented Admin Tasks API mapper',
        status: 'Completed',
        project: { _id: 'proj-1', name: 'HRMS Mobile App' },
        createdAt: '2026-12-22T05:00:00.000Z',
      },
    ],
  },
];

const managedUsersFixture = [
  {
    _id: 'u-1',
    name: 'Riya Sharma',
    email: 'riya@qirotech.com',
    role: 'employee',
    position: 'Full Stack Developer',
    isActive: true,
  },
];

const vacanciesFixture = [
  {
    _id: 'vac-1',
    jobRole: 'React Native Developer',
    positionTitle: 'Senior Mobile Engineer',
    department: 'Engineering',
    requiredSkills: ['React Native', 'TypeScript'],
    experienceRequired: '3+ years',
    employmentType: 'Full-Time',
    numberOfEmployeesRequired: 2,
    priorityLevel: 'High',
    salaryRange: '12-16 LPA',
    jobDescription: 'Build Qirotec HRMS mobile workflows.',
    lastDateToApply: '2027-01-15T00:00:00.000Z',
    status: 'Active',
  },
  {
    _id: 'vac-2',
    jobRole: 'Talent Acquisition Specialist',
    positionTitle: 'HR Recruiter',
    department: 'Human Resources',
    requiredSkills: 'Sourcing, Screening',
    experienceRequired: '2+ years',
    employmentType: 'Full-Time',
    numberOfEmployeesRequired: 1,
    priorityLevel: 'Medium',
    salaryRange: '6-8 LPA',
    jobDescription: 'Manage hiring pipeline.',
    lastDateToApply: '2027-02-01T00:00:00.000Z',
    status: 'Closed',
  },
  {
    _id: 'vac-3',
    jobRole: 'UI/UX Intern',
    positionTitle: 'Product Design Intern',
    department: 'Design',
    requiredSkills: 'Figma, Prototyping',
    experienceRequired: '0-1 years',
    employmentType: 'Intern',
    numberOfEmployeesRequired: 1,
    priorityLevel: 'Low',
    salaryRange: '15k/mo',
    jobDescription: 'Design mobile screens.',
    lastDateToApply: '2027-02-15T00:00:00.000Z',
    status: 'Active',
  },
];

const verificationUsersFixture = [
  {
    _id: 'u-1',
    name: 'Riya Sharma',
    email: 'riya@qirotech.com',
    role: 'employee',
    profileVerified: false,
    documents: {
      aadharFront: {
        path: 'https://ik.imagekit.io/qirotec/aadhar-front.jpg',
        verified: false,
        rejectionReason: '',
      },
    },
  },
  {
    _id: 'tl-1',
    name: 'Aarav Mehta',
    email: 'aarav@qirotech.com',
    role: 'leader',
    position: 'Team Lead',
    profileVerified: true,
    documents: {
      panCard: {
        path: 'https://ik.imagekit.io/qirotec/pan.jpg',
        verified: true,
        rejectionReason: '',
      },
    },
  },
];

describe('Admin Batch 3 Backend Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGenericPassword.mockResolvedValue({
      username: 'session',
      password: JSON.stringify({
        token: 'admin-jwt-token',
        id: 'admin-1',
        name: 'Admin',
        email: 'admin@gmail.com',
        role: 'admin',
        position: 'Admin',
      }),
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('calls GET /admin/all-tasks and maps read-only task records', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/admin/all-tasks')) {
        return mockResponse(200, tasksFixture);
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const list = await getAdminTasksApi('Delayed', 'legacy');
    expect(fetchMock.mock.calls[0][0]).toContain(
      '/admin/all-tasks?status=Delayed&search=legacy',
    );
    expect(list).toHaveLength(2);
    expect(list[0].projectName).toBe('HRMS Mobile App');
    expect(list[0].assigneeName).toBe('Riya Sharma');
    expect(list[1].isDelayed).toBe(true);
  });

  it('calls GET /admin/work-logs and user list for read-only work logs', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/admin/work-logs')) {
        return mockResponse(200, workLogsFixture);
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, managedUsersFixture);
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const logs = await getAdminWorkLogsApi('2026-12-22', 'u-1');
    expect(fetchMock.mock.calls[0][0]).toContain(
      '/admin/work-logs?date=2026-12-22&userId=u-1',
    );
    expect(logs).toHaveLength(1);
    expect(logs[0].user.name).toBe('Riya Sharma');
    expect(logs[0].entries[0].timeSlot).toBe('09:30 AM - 10:30 AM');

    const users = await getAdminWorkLogUsersApi();
    expect(users).toEqual([{ _id: 'u-1', name: 'Riya Sharma' }]);
  });

  it('calls GET /vacancies and maps read-only vacancy records', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/vacancies')) {
        return mockResponse(200, vacanciesFixture);
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const vacancies = await getAdminVacanciesApi();
    expect(vacancies).toHaveLength(3);
    expect(vacancies[0].positionTitle).toBe('Senior Mobile Engineer');
    expect(vacancies[0].requiredSkills).toBe('React Native, TypeScript');
    expect(vacancies[0].status).toBe('Active');
  });

  it('calls verification endpoints and maps leader/employee roles and document verify/reject', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/verification/employees')) {
        return mockResponse(200, verificationUsersFixture);
      }
      if (
        url.endsWith('/admin/verification/u-1/document/aadharFront') &&
        init?.method === 'PATCH'
      ) {
        const body = JSON.parse(String(init.body || '{}'));
        return mockResponse(200, {
          message: 'Updated',
          user: {
            ...verificationUsersFixture[0],
            profileVerified: Boolean(body.verified),
            documents: {
              aadharFront: {
                path: 'https://ik.imagekit.io/qirotec/aadhar-front.jpg',
                verified: Boolean(body.verified),
                rejectionReason: body.rejectionReason || '',
              },
            },
          },
        });
      }
      return mockResponse(404, { message: 'Not found' });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const users = await getAdminVerificationUsersApi();
    expect(users).toHaveLength(2);
    expect(users[1].role).toBe('team_lead');

    const verified = await verifyAdminUserDocumentApi('u-1', 'aadharFront', true);
    expect(verified.profileVerified).toBe(true);
    expect(verified.documents.aadharFront.verified).toBe(true);

    const rejected = await verifyAdminUserDocumentApi(
      'u-1',
      'aadharFront',
      false,
      'Blurry image',
    );
    expect(rejected.profileVerified).toBe(false);
    expect(rejected.documents.aadharFront.rejectionReason).toBe('Blurry image');
  });

  it('renders AdminTasksScreen as strictly read-only with error/retry and Delayed filter', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/admin/all-tasks')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Tasks failed' });
        }
        return mockResponse(200, tasksFixture);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminTasksScreen initialStatus="Delayed" onShowToast={jest.fn()} />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'admin-tasks-readonly-banner' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'admin-tasks-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-tasks-retry' }).props.onPress();
      await flush();
    });

    const delayedText = extractText(tree.root);
    expect(delayedText).toContain('Overdue legacy migration');
    expect(delayedText).not.toContain('Build Admin Batch 3 API integration');
  });

  it('renders HRWorkLogsScreen for Admin as strictly read-only with error/retry', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.includes('/admin/work-logs')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Work logs failed' });
        }
        return mockResponse(200, workLogsFixture);
      }
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, managedUsersFixture);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <HRWorkLogsScreen
          onShowToast={jest.fn()}
          readOnlyNotice="Read-only view for Admin — work activity log mutations are restricted."
          getWorkLogsFn={getAdminWorkLogsApi}
          getUsersFn={getAdminWorkLogUsersApi}
        />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'hr-worklogs-readonly-banner' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'hr-worklogs-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-worklogs-retry' }).props.onPress();
      await flush();
    });

    const text = extractText(tree.root);
    expect(text).toContain('Riya Sharma');
    expect(text).toContain('Implemented Admin Tasks API mapper');
  });

  it('renders AdminVacanciesScreen as strictly read-only with error/retry', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/vacancies')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Vacancies failed' });
        }
        return mockResponse(200, vacanciesFixture);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminVacanciesScreen onShowToast={jest.fn()} />,
      );
      await flush();
    });

    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-readonly-banner' }),
    ).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'admin-vacancies-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-retry' }).props.onPress();
      await flush();
    });

    const text = extractText(tree.root);
    expect(text).toContain('Senior Mobile Engineer');
    expect(text).toContain('React Native, TypeScript');
    expect(text).toContain('HR Recruiter');
    expect(text).toContain('Product Design Intern');

    // Default selections highlighted in each group
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-status-All' }).props
        .accessibilityState.selected,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-priority-All' }).props
        .accessibilityState.selected,
    ).toBe(true);
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-dept-All' }).props
        .accessibilityState.selected,
    ).toBe(true);

    // Select High Priority -> highlights High with primary color, keeps Status & Dept All
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-priority-High' }).props.onPress();
    });
    const highChip = tree.root.findByProps({ testID: 'admin-vacancies-priority-High' });
    expect(highChip.props.accessibilityState.selected).toBe(true);
    expect(highChip.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ backgroundColor: '#12637E' })]),
    );
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-priority-All' }).props
        .accessibilityState.selected,
    ).toBe(false);
    expect(extractText(tree.root)).toContain('Senior Mobile Engineer');
    expect(extractText(tree.root)).not.toContain('HR Recruiter');

    // Switch repeatedly to Medium, Low, and back to All Priorities
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-priority-Medium' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-priority-Medium' }).props
        .accessibilityState.selected,
    ).toBe(true);
    expect(extractText(tree.root)).toContain('HR Recruiter');
    expect(extractText(tree.root)).not.toContain('Senior Mobile Engineer');

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-priority-Low' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-priority-Low' }).props
        .accessibilityState.selected,
    ).toBe(true);
    expect(extractText(tree.root)).toContain('Product Design Intern');

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-priority-All' }).props.onPress();
    });
    expect(
      tree.root.findByProps({ testID: 'admin-vacancies-priority-All' }).props
        .accessibilityState.selected,
    ).toBe(true);

    // Select Department -> highlights Human Resources, preserves Status & Priority
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'admin-vacancies-dept-Human Resources' })
        .props.onPress();
    });
    const hrDeptChip = tree.root.findByProps({
      testID: 'admin-vacancies-dept-Human Resources',
    });
    expect(hrDeptChip.props.accessibilityState.selected).toBe(true);
    expect(hrDeptChip.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ backgroundColor: '#12637E' })]),
    );
    expect(extractText(tree.root)).toContain('HR Recruiter');
    expect(extractText(tree.root)).not.toContain('Senior Mobile Engineer');

    // Combine with Active status -> empty result
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-status-Active' }).props.onPress();
    });
    expect(extractText(tree.root)).toContain('No vacancies match your filters.');

    // Reset Department & Status -> all 3 return
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-vacancies-dept-All' }).props.onPress();
      tree.root.findByProps({ testID: 'admin-vacancies-status-All' }).props.onPress();
    });
    expect(extractText(tree.root)).toContain('Senior Mobile Engineer');
    expect(extractText(tree.root)).toContain('HR Recruiter');
    expect(extractText(tree.root)).toContain('Product Design Intern');
  });

  it('renders HRProfileVerificationScreen for Admin with error/retry, leader queue, preview URL open, and reject workflow', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/verification/employees')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Verification queue failed' });
        }
        return mockResponse(200, verificationUsersFixture);
      }
      if (
        url.endsWith('/admin/verification/u-1/document/aadharFront') &&
        init?.method === 'PATCH'
      ) {
        const body = JSON.parse(String(init.body || '{}'));
        return mockResponse(200, {
          message: 'Updated',
          user: {
            ...verificationUsersFixture[0],
            profileVerified: false,
            documents: {
              aadharFront: {
                path: 'https://ik.imagekit.io/qirotec/aadhar-front.jpg',
                verified: false,
                rejectionReason: body.rejectionReason || '',
              },
            },
          },
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const openUrlSpy = jest
      .spyOn(Linking, 'openURL')
      .mockImplementation(async () => {});
    const onShowToast = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <HRProfileVerificationScreen
          onShowToast={onShowToast}
          getUsersFn={getAdminVerificationUsersApi}
          verifyDocFn={verifyAdminUserDocumentApi}
        />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'hr-verif-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-verif-retry' }).props.onPress();
      await flush();
    });

    expect(extractText(tree.root)).toContain('Riya Sharma');

    // Expand employee u-1
    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-verif-user-u-1' }).props.onPress();
    });

    // Open Preview and click Open Document
    const previewBtn = tree.root
      .findAllByType(TouchableOpacity)
      .find(btn => extractText(btn).includes('Preview'));
    expect(previewBtn).toBeTruthy();
    await ReactTestRenderer.act(async () => {
      previewBtn!.props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-verif-open-doc' }).props.onPress();
    });
    expect(openUrlSpy).toHaveBeenCalledWith(
      'https://ik.imagekit.io/qirotec/aadhar-front.jpg',
    );

    // Reject document with reason
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'hr-verif-reject-u-1-aadharFront' })
        .props.onPress();
    });
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'hr-verif-reject-input' })
        .props.onChangeText('Document unclear');
    });
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'hr-verif-reject-confirm' })
        .props.onPress();
      await flush();
    });

    expect(onShowToast).toHaveBeenCalledWith(
      'success',
      'Aadhar Card (Front) rejected',
    );

    // Switch to Leaders Queue and verify leader role mapping
    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'hr-verif-queue-leader' })
        .props.onPress();
    });
    expect(extractText(tree.root)).toContain('Aarav Mehta');

    openUrlSpy.mockRestore();
  });
});
