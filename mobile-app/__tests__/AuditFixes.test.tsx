jest.mock('../src/services/api/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

jest.mock('../src/services/file/androidFileService', () => ({
  pickDocumentFiles: jest.fn(),
  downloadAndShareAuthenticatedPdf: jest.fn(),
  generatePdfFromHtml: jest.fn(),
  saveAndShareTextFile: jest.fn(),
  shareLocalFile: jest.fn(),
}));

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { EmployeeProjectActivityModal } from '../src/components/employee/EmployeeProjectActivityModal';
import { EmployeeIssuesScreen } from '../src/screens/employee/EmployeeIssuesScreen';
import { HRHiringScreen } from '../src/screens/hr/HRHiringScreen';
import { ManagerWorkLogsScreen } from '../src/screens/manager/ManagerWorkLogsScreen';
import { apiClient } from '../src/services/api/apiClient';
import { createEmployeeIssueApi } from '../src/services/api/employeeApi';
import { parseHRResumeApi } from '../src/services/api/hrApi';
import { pickDocumentFiles } from '../src/services/file/androidFileService';
import * as mockEmployeeService from '../src/services/mockEmployeeService';

const mockedApi = apiClient as jest.Mocked<typeof apiClient>;
const mockedPickDocuments = pickDocumentFiles as jest.MockedFunction<
  typeof pickDocumentFiles
>;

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

describe('Final Audit Fixes Verification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('EmployeeProjectActivityModal uses getEmployeeWorkLogsApi instead of getWorkLogsMock', async () => {
    const mockSpy = jest.spyOn(mockEmployeeService, 'getWorkLogsMock');
    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'wl-1',
        date: '2026-04-10',
        userId: { _id: 'u1', name: 'Om Bite', employeeId: 'EMP1' },
        entries: [
          {
            _id: 'e1',
            timeSlot: '09:30 AM - 10:30 AM',
            activity: 'Implemented API integration',
            status: 'Completed',
            projectId: 'proj-1',
          },
        ],
      },
    ] as any);

    const project: mockEmployeeService.EmployeeProjectSummary = {
      _id: 'proj-1',
      name: 'Qirotec Mobile',
      description: 'Mobile app',
      status: 'In Progress',
      completion: 60,
      totalTasks: 4,
      completedTasks: 2,
      members: [],
    };

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <EmployeeProjectActivityModal
          isOpen
          project={project}
          onClose={jest.fn()}
        />,
      );
      await flushPromises();
    });

    expect(mockSpy).not.toHaveBeenCalled();
    expect(mockedApi.get).toHaveBeenCalledWith(
      '/employee/work-logs?date=all&projectId=proj-1',
    );
    expect(collectText(renderer.root)).toContain('Implemented API integration');
    mockSpy.mockRestore();
  });

  test('parseHRResumeApi opens document picker, uploads FormData to /hr/hiring/parse-resume, and handles cancel', async () => {
    mockedPickDocuments.mockResolvedValueOnce([]);
    const cancelled = await parseHRResumeApi('');
    expect(mockedPickDocuments).toHaveBeenCalledWith(false);
    expect(cancelled).toEqual({
      fileName: '',
      name: '',
      email: '',
      phone: '',
      notes: '',
    });
    expect(mockedApi.post).not.toHaveBeenCalled();

    mockedPickDocuments.mockResolvedValueOnce([
      {
        uri: 'content://docs/jane_resume.pdf',
        name: 'jane_resume.pdf',
        type: 'application/pdf',
        size: 12000,
      },
    ]);
    mockedApi.post.mockResolvedValueOnce({
      name: 'Jane Doe',
      email: 'jane@example.com',
      phone: '9876543210',
      notes: '4 yrs RN',
    } as any);

    const parsed = await parseHRResumeApi('');
    expect(mockedPickDocuments).toHaveBeenLastCalledWith(false);
    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    const [url, body] = mockedApi.post.mock.calls[0];
    expect(url).toBe('/hr/hiring/parse-resume');
    expect(body).toBeInstanceOf(FormData);
    expect(parsed).toEqual({
      fileName: 'jane_resume.pdf',
      name: 'Jane Doe',
      email: 'jane@example.com',
      phone: '9876543210',
      notes: '4 yrs RN',
    });
  });

  test('createEmployeeIssueApi sends FormData with files when attachments exist', async () => {
    mockedApi.post.mockResolvedValueOnce({
      _id: 'iss-1',
      title: 'VPN broken',
      description: 'Cannot access staging',
      category: 'Access Issue',
      priority: 'High',
      status: 'Open',
      raisedBy: { _id: 'u1', name: 'Om' },
      assignedTo: { _id: 'tl1', name: 'Lead' },
      attachments: [{ name: 'error.png', url: 'https://ik.imagekit.io/error.png' }],
      comments: [],
      createdAt: '2026-04-10T09:00:00.000Z',
    } as any);

    const result = await createEmployeeIssueApi({
      title: 'VPN broken',
      description: 'Cannot access staging',
      assignedToId: 'tl1',
      category: 'Access Issue',
      priority: 'High',
      attachments: [
        {
          name: 'error.png',
          url: 'content://media/error.png',
          type: 'image/png',
        },
      ],
    });

    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    const [url, body] = mockedApi.post.mock.calls[0];
    expect(url).toBe('/issues');
    expect(body).toBeInstanceOf(FormData);
    expect(result.attachments).toHaveLength(1);
  });

  test('EmployeeIssuesScreen uses real API defaults, real document picker, and preserves canDelete permissions', async () => {
    mockedApi.get.mockImplementation(async (url: string) => {
      if (url === '/issues') {
        return [
          {
            _id: 'iss-1',
            title: 'Build issue',
            description: 'Gradle fails',
            category: 'Bug / Error',
            priority: 'Medium',
            status: 'Open',
            raisedBy: { _id: 'u1', name: 'Om' },
            assignedTo: { _id: 'tl1', name: 'Lead' },
            attachments: [],
            comments: [],
            createdAt: '2026-04-10T09:00:00.000Z',
          },
        ] as any;
      }
      if (url === '/issues/recipients') return [];
      if (url === '/employee/projects') return [];
      return [];
    });

    const onShowToast = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <EmployeeIssuesScreen onShowToast={onShowToast} canDelete={false} />,
      );
      await flushPromises();
    });

    expect(mockedApi.get).toHaveBeenCalledWith('/issues');
    expect(mockedApi.get).toHaveBeenCalledWith('/issues/recipients');
    expect(mockedApi.get).toHaveBeenCalledWith('/employee/projects');

    // Open Raise Issue modal & pick attachment
    const raiseBtn = renderer.root.findByProps({ testID: 'open-raise-issue-btn' });
    await ReactTestRenderer.act(async () => {
      raiseBtn.props.onPress();
    });

    mockedPickDocuments.mockResolvedValueOnce([
      {
        uri: 'content://docs/trace.log',
        name: 'trace.log',
        type: 'text/plain',
        size: 512,
      },
    ]);
    const attachBtn = renderer.root.findByProps({ testID: 'issue-add-attachment' });
    await ReactTestRenderer.act(async () => {
      await attachBtn.props.onPress();
      await flushPromises();
    });

    expect(mockedPickDocuments).toHaveBeenCalledWith(true);
    const screenText = collectText(renderer.root);
    expect(screenText).toContain('trace.log');
    expect(screenText).not.toContain('(Mock)');
  });

  test('HRHiringScreen has no misleading mock labels and calls parseResumeFn cleanly', async () => {
    const parseFn = jest.fn().mockResolvedValue({
      fileName: 'candidate.pdf',
      name: 'Alex',
      email: 'alex@example.com',
      phone: '9998887776',
      notes: 'Parsed note',
    });
    const onShowToast = jest.fn();

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HRHiringScreen
          onShowToast={onShowToast}
          getCandidatesFn={jest.fn().mockResolvedValue([])}
          getVacanciesFn={jest.fn().mockResolvedValue([])}
          getInterviewersFn={jest.fn().mockResolvedValue([])}
          parseResumeFn={parseFn}
        />,
      );
      await flushPromises();
    });

    const addBtn = renderer.root.findByProps({ testID: 'hr-hiring-add-btn' });
    await ReactTestRenderer.act(async () => {
      addBtn.props.onPress();
    });

    expect(collectText(renderer.root)).toContain('Upload & Auto-Parse Resume');
    expect(collectText(renderer.root)).not.toContain('(Mock)');

    const parseBtn = renderer.root.findByProps({ testID: 'hr-hiring-parse-resume' });
    await ReactTestRenderer.act(async () => {
      await parseBtn.props.onPress();
      await flushPromises();
    });

    expect(parseFn).toHaveBeenCalledTimes(1);
    expect(onShowToast).toHaveBeenCalledWith(
      'success',
      'Resume parsed — candidate fields auto-filled',
    );
  });

  test('ManagerWorkLogsScreen defaults to managerApi endpoints instead of mockManagerService', async () => {
    mockedApi.get.mockResolvedValue([] as any);

    await ReactTestRenderer.act(async () => {
      ReactTestRenderer.create(<ManagerWorkLogsScreen onShowToast={jest.fn()} />);
      await flushPromises();
    });

    const calledUrls = mockedApi.get.mock.calls.map(c => c[0]);
    expect(calledUrls.some(u => u.startsWith('/admin/work-logs'))).toBe(true);
    expect(calledUrls).toContain('/admin/management/users');
    expect(calledUrls).toContain('/admin/projects');
  });
});
