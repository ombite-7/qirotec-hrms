import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { pick } from '@react-native-documents/picker';
import { downloadFile, writeFile } from '@dr.pogodin/react-native-fs';
import { generatePDF } from 'react-native-html-to-pdf';
import Share from 'react-native-share';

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

import { AdminReportsScreen } from '../src/screens/admin/AdminReportsScreen';
import { HRGenerateLetterScreen } from '../src/screens/hr/HRGenerateLetterScreen';
import { HRHiringScreen } from '../src/screens/hr/HRHiringScreen';
import { HRSalaryScreen } from '../src/screens/hr/HRSalaryScreen';
import {
  assignAdminInterviewersApi,
  calculateAdminSalaryApi,
  createAdminHiringCandidateApi,
  creditAdminSalaryApi,
  downloadAdminPayslipPdfApi,
  exportAdminLetterDocApi,
  exportAdminLetterPdfApi,
  exportAdminReportCsvApi,
  exportAdminReportPdfApi,
  getAdminEligibleInterviewersApi,
  getAdminHiringCandidatesApi,
  getAdminHiringVacanciesForPipelineApi,
  getAdminLetterUsersApi,
  getAdminReportApi,
  getAdminSalariesApi,
  getAdminSentLettersApi,
  parseAdminResumeApi,
  sendAdminHiringEmailApi,
  sendAdminLetterApi,
  updateAdminHiringCandidateApi,
} from '../src/services/api/adminApi';
import { getTodayISTKey } from '../src/utils/dateUtils';

const flush = (ms = 80) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

jest.setTimeout(30000);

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

const managedUsersFixture = [
  {
    _id: 'u-1',
    name: 'Riya Sharma',
    email: 'riya@qirotech.com',
    employeeId: 'QTI010',
    role: 'employee',
    position: 'Full Stack Developer',
    department: 'Engineering',
    salary: 600000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
  },
];

const getCurrentMonthYear = () => {
  const [y, m] = getTodayISTKey().split('-');
  const names = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  return {
    month: names[Math.max(0, Math.min(11, Number(m) - 1))],
    year: Number(y),
  };
};

describe('Admin Batch 4 Backend Integration', () => {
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

  it('calls salary list, calculate, and credit endpoints accurately', async () => {
    const { month, year } = getCurrentMonthYear();
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, managedUsersFixture);
      }
      if (url.endsWith('/admin/salary')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/salary/calculate') && init?.method === 'POST') {
        return mockResponse(200, {
          presentDays: 22,
          absentDays: 1,
          calculatedSalary: 45000,
          daysInMonth: 31,
        });
      }
      if (url.endsWith('/admin/salary/credit') && init?.method === 'POST') {
        return mockResponse(201, {
          _id: 'sal-db-1',
          user: 'u-1',
          month,
          year,
          presentDays: 22,
          absentDays: 1,
          bonus: 2000,
          isCredited: true,
          creditedOn: '2026-12-22T00:00:00.000Z',
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const list = await getAdminSalariesApi();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Riya Sharma');
    expect(list[0].isCredited).toBe(false);

    const calculated = await calculateAdminSalaryApi('sal-u-1', {
      absentDays: 1,
      bonusAmount: 2000,
      pfEnabled: true,
    });
    expect(calculated.presentDays).toBe(22);
    expect(calculated.bonusAmount).toBe(2000);

    const credited = await creditAdminSalaryApi('sal-u-1', 2000);
    expect(credited._id).toBe('sal-db-1');
    expect(credited.isCredited).toBe(true);

    // Credited payslip downloads real backend PDF via authenticated RNFS.downloadFile + Share.open
    await downloadAdminPayslipPdfApi(credited);
    expect(downloadFile).toHaveBeenCalledWith(
      expect.objectContaining({
        fromUrl: expect.stringContaining('/admin/salary/slip/sal-db-1'),
        headers: { Authorization: 'Bearer admin-jwt-token' },
      }),
    );
    expect(Share.open).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'application/pdf' }),
    );

    // Uncredited payslip generates real PDF via generatePDF + Share.open
    await downloadAdminPayslipPdfApi(list[0]);
    expect(generatePDF).toHaveBeenCalled();

    // Failed backend download throws error rather than faking success
    (downloadFile as jest.Mock).mockReturnValueOnce({
      jobId: 2,
      promise: Promise.resolve({ statusCode: 500, bytesWritten: 0 }),
    });
    await expect(downloadAdminPayslipPdfApi(credited)).rejects.toThrow(
      'Failed to download PDF (status 500).',
    );
  });

  it('handles Generate Letter users, empty sent history, and POST /admin/send-letter', async () => {
    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, managedUsersFixture);
      }
      if (url.endsWith('/admin/send-letter') && init?.method === 'POST') {
        return mockResponse(200, { message: 'Letter sent successfully via email' });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const users = await getAdminLetterUsersApi();
    expect(users).toEqual([
      { _id: 'u-1', name: 'Riya Sharma', email: 'riya@qirotech.com', salary: 600000 },
    ]);

    const history = await getAdminSentLettersApi();
    expect(history).toEqual([]);

    const sent = await sendAdminLetterApi({
      recipientName: 'Riya Sharma',
      recipientEmail: 'riya@qirotech.com',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Full-Stack Developer',
    });
    expect(sent.recipientEmail).toBe('riya@qirotech.com');
    expect(generatePDF).toHaveBeenCalled();
    expect(
      fetchMock.mock.calls.some(
        c => String(c[0]).endsWith('/admin/send-letter') && c[1]?.method === 'POST',
      ),
    ).toBe(true);

    await exportAdminLetterPdfApi({
      recipientName: 'Riya Sharma',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Full-Stack Developer',
    });
    expect(Share.open).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'application/pdf' }),
    );

    await exportAdminLetterDocApi({
      recipientName: 'Riya Sharma',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Full-Stack Developer',
    });
    expect(writeFile).toHaveBeenCalled();
    expect(Share.open).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'application/msword' }),
    );
  });

  it('calls Hiring Pipeline endpoints and surfaces resume-picker capability gap', async () => {
    const candidateFixture = {
      _id: 'cand-1',
      name: 'Kabir Joshi',
      email: 'kabir@example.com',
      phone: '9876543210',
      role: 'Full-Stack Developer',
      source: 'LinkedIn',
      status: 'Interview Scheduled',
      interviewDate: '2026-12-25T00:00:00.000Z',
      interviewers: [{ _id: 'tl-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' }],
      interviewDecisions: [
        {
          interviewer: { _id: 'tl-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' },
          decision: 'Selected / Next Round',
          remarks: 'Strong React skills',
        },
      ],
    };

    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/hiring/candidates') && (!init?.method || init.method === 'GET')) {
        return mockResponse(200, [candidateFixture]);
      }
      if (url.endsWith('/vacancies')) {
        return mockResponse(200, [
          {
            _id: 'vac-1',
            positionTitle: 'Full-Stack Developer',
            department: 'Engineering',
            numberOfEmployeesRequired: 2,
            priorityLevel: 'High',
            status: 'Active',
          },
        ]);
      }
      if (url.endsWith('/admin/hiring/interviewers')) {
        return mockResponse(200, [
          { _id: 'tl-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' },
        ]);
      }
      if (url.endsWith('/admin/hiring/parse-resume') && init?.method === 'POST') {
        return mockResponse(200, {
          name: 'Kabir Joshi',
          email: 'kabir@example.com',
          phone: '9876543210',
          notes: 'Parsed from CV',
        });
      }
      if (url.endsWith('/admin/hiring/candidates') && init?.method === 'POST') {
        return mockResponse(201, candidateFixture);
      }
      if (url.endsWith('/admin/hiring/candidates/cand-1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body || '{}'));
        expect(body.updates).toBeTruthy();
        return mockResponse(200, {
          ...candidateFixture,
          status: body.updates.status || candidateFixture.status,
        });
      }
      if (url.endsWith('/admin/hiring/candidates/cand-1/email') && init?.method === 'POST') {
        return mockResponse(200, {
          candidate: {
            ...candidateFixture,
            status: 'Offer Sent',
            lastEmailSent: { subject: 'Offer Letter', sentAt: '2026-12-22T00:00:00.000Z' },
          },
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const candidates = await getAdminHiringCandidatesApi();
    expect(candidates).toHaveLength(1);
    expect(candidates[0].decisions[0].decision).toBe('Selected');

    const vacancies = await getAdminHiringVacanciesForPipelineApi();
    expect(vacancies[0].status).toBe('Open');

    const interviewers = await getAdminEligibleInterviewersApi();
    expect(interviewers[0].role).toBe('team_lead');

    const parsed = await parseAdminResumeApi('cv.pdf');
    expect(pick).toHaveBeenCalled();
    expect(parsed.fileName).toBe('Candidate_CV.pdf');
    expect(parsed.name).toBe('Kabir Joshi');

    // User canceling document picker returns empty result gracefully
    (pick as jest.Mock).mockRejectedValueOnce({ code: 'DOCUMENT_PICKER_CANCELED' });
    const canceled = await parseAdminResumeApi('cv.pdf');
    expect(canceled.fileName).toBe('');

    const created = await createAdminHiringCandidateApi({
      name: 'Kabir Joshi',
      email: 'kabir@example.com',
      phone: '9876543210',
      role: 'Full-Stack Developer',
      source: 'LinkedIn',
      status: 'New',
    });
    expect(created._id).toBe('cand-1');

    const updated = await updateAdminHiringCandidateApi('cand-1', {
      status: 'Selected',
    });
    expect(updated.status).toBe('Selected');

    const assigned = await assignAdminInterviewersApi('cand-1', ['tl-1'], '2026-12-25');
    expect(assigned.assignedInterviewerIds).toEqual(['tl-1']);

    const emailed = await sendAdminHiringEmailApi(
      'cand-1',
      'Offer Letter',
      'Congrats',
      'Offer Sent',
    );
    expect(emailed.status).toBe('Offer Sent');
  });

  it('calls Reports user-data & CSV endpoints and validates CSV requirements', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, managedUsersFixture);
      }
      if (url.includes('/admin/reports/user-data')) {
        return mockResponse(200, {
          performanceSummary: {
            totalTasks: 10,
            completedTasks: 8,
            delayedTasks: 1,
            totalAttendance: 20,
            presentDays: 19,
          },
          leaves: [{ status: 'Approved' }],
          projects: [{ _id: 'p-1', name: 'HRMS' }],
        });
      }
      if (url.includes('/admin/reports/attendance')) {
        return mockResponse(200, 'Date,Name,Email,Status\n2026-12-22,Riya,riya@qirotech.com,Present\n');
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const report = await getAdminReportApi({
      kind: 'attendance',
      roleCategory: 'All',
      userId: 'All',
    });
    expect(report.rows).toHaveLength(1);
    expect(report.rows[0].badge).toBe('95% Present');

    await expect(
      exportAdminReportCsvApi({ kind: 'attendance', userId: 'All' }),
    ).rejects.toThrow('Select a specific employee to export CSV report.');

    await expect(
      exportAdminReportCsvApi({ kind: 'tasks', userId: 'u-1' }),
    ).rejects.toThrow('Start Date and End Date are required');

    const csv = await exportAdminReportCsvApi({
      kind: 'attendance',
      userId: 'u-1',
    });
    expect(csv).toContain('Date,Name,Email,Status');
    expect(writeFile).toHaveBeenCalledWith(
      expect.stringContaining('attendance_report_u-1.csv'),
      expect.stringContaining('Date,Name,Email,Status'),
      'utf8',
    );
    expect(Share.open).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'text/csv' }),
    );

    await exportAdminReportPdfApi(report, {
      kind: 'attendance',
      userId: 'All',
    });
    expect(generatePDF).toHaveBeenCalled();
  });

  it('renders AdminReportsScreen with error/retry, report tabs, and CSV export', async () => {
    let failFirst = true;
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/management/users')) {
        if (failFirst) {
          failFirst = false;
          return mockResponse(500, { message: 'Reports failed' });
        }
        return mockResponse(200, managedUsersFixture);
      }
      if (url.includes('/admin/reports/user-data')) {
        return mockResponse(200, {
          performanceSummary: {
            totalTasks: 5,
            completedTasks: 4,
            delayedTasks: 1,
            totalAttendance: 10,
            presentDays: 9,
          },
          leaves: [],
          projects: [],
        });
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const onShowToast = jest.fn();

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <AdminReportsScreen onShowToast={onShowToast} />,
      );
      await flush();
    });

    expect(tree.root.findByProps({ testID: 'admin-reports-error' })).toBeTruthy();

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-reports-retry' }).props.onPress();
      await flush();
    });

    expect(extractText(tree.root)).toContain('Riya Sharma');
    expect(extractText(tree.root)).toContain('90% Present');

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'admin-report-tab-delays' }).props.onPress();
      await flush();
    });
    expect(extractText(tree.root)).toContain('1 Delayed');
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  }, 30000);

  it('renders HRSalaryScreen, HRGenerateLetterScreen, and HRHiringScreen wired to adminApi', async () => {
    const fetchMock = jest.fn(async (url: string) => {
      if (url.endsWith('/admin/management/users')) {
        return mockResponse(200, managedUsersFixture);
      }
      if (url.endsWith('/admin/salary')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/hiring/candidates')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/vacancies')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/hiring/interviewers')) {
        return mockResponse(200, []);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let salTree!: ReactTestRenderer.ReactTestRenderer;
    let letTree!: ReactTestRenderer.ReactTestRenderer;
    let hirTree!: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      salTree = ReactTestRenderer.create(
        <HRSalaryScreen
          onShowToast={jest.fn()}
          getSalariesFn={getAdminSalariesApi}
          calculateSalaryFn={calculateAdminSalaryApi}
          creditSalaryFn={creditAdminSalaryApi}
        />,
      );
      letTree = ReactTestRenderer.create(
        <HRGenerateLetterScreen
          onShowToast={jest.fn()}
          getUsersFn={getAdminLetterUsersApi}
          getSentLettersFn={getAdminSentLettersApi}
          sendLetterFn={sendAdminLetterApi}
        />,
      );
      hirTree = ReactTestRenderer.create(
        <HRHiringScreen
          onShowToast={jest.fn()}
          getCandidatesFn={getAdminHiringCandidatesApi}
          getVacanciesFn={getAdminHiringVacanciesForPipelineApi}
          getInterviewersFn={getAdminEligibleInterviewersApi}
          parseResumeFn={parseAdminResumeApi}
          createCandidateFn={createAdminHiringCandidateApi}
          updateCandidateFn={updateAdminHiringCandidateApi}
          assignInterviewersFn={assignAdminInterviewersApi}
          sendEmailFn={sendAdminHiringEmailApi}
        />,
      );
      await flush();
    });

    expect(extractText(salTree.root)).toContain('Riya Sharma');
    expect(extractText(letTree.root)).toContain('Offer Letter');
    expect(extractText(hirTree.root)).toContain('No candidates found');
    await ReactTestRenderer.act(async () => {
      salTree.unmount();
      letTree.unmount();
      hirTree.unmount();
    });
  });

  it('persists candidate status change from Interview Scheduled to Selected without overwriting via assignInterviewersFn', async () => {
    let currentCandidate = {
      _id: 'cand-1',
      name: 'Kabir Joshi',
      email: 'kabir@example.com',
      phone: '9876543210',
      role: 'Full-Stack Developer',
      source: 'LinkedIn',
      status: 'Interview Scheduled',
      interviewDate: '2026-12-25T00:00:00.000Z',
      interviewers: [{ _id: 'tl-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' }],
      interviewDecisions: [],
    };
    const putBodies: Array<Record<string, any>> = [];

    const fetchMock = jest.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/admin/hiring/candidates') && (!init?.method || init.method === 'GET')) {
        return mockResponse(200, [currentCandidate]);
      }
      if (url.endsWith('/vacancies')) {
        return mockResponse(200, []);
      }
      if (url.endsWith('/admin/hiring/interviewers')) {
        return mockResponse(200, [
          { _id: 'tl-1', name: 'Aarav Mehta', role: 'leader', position: 'Team Lead' },
        ]);
      }
      if (url.endsWith('/admin/hiring/candidates/cand-1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body || '{}'));
        putBodies.push(body);
        currentCandidate = {
          ...currentCandidate,
          status: body.updates?.status || currentCandidate.status,
        };
        return mockResponse(200, currentCandidate);
      }
      return mockResponse(404, {});
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const onShowToast = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <HRHiringScreen
          onShowToast={onShowToast}
          getCandidatesFn={getAdminHiringCandidatesApi}
          getVacanciesFn={getAdminHiringVacanciesForPipelineApi}
          getInterviewersFn={getAdminEligibleInterviewersApi}
          parseResumeFn={parseAdminResumeApi}
          createCandidateFn={createAdminHiringCandidateApi}
          updateCandidateFn={updateAdminHiringCandidateApi}
          assignInterviewersFn={assignAdminInterviewersApi}
          sendEmailFn={sendAdminHiringEmailApi}
        />,
      );
      await flush(150);
    });

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-cand-edit-cand-1' }).props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      tree.root
        .findByProps({ testID: 'hr-hiring-form-status-Selected' })
        .props.onPress();
    });

    await ReactTestRenderer.act(async () => {
      tree.root.findByProps({ testID: 'hr-hiring-form-save' }).props.onPress();
      await flush(150);
    });

    // Must send a single PUT with status 'Selected', never a second PUT reverting to 'Interview Scheduled'
    expect(putBodies).toHaveLength(1);
    expect(putBodies[0].updates.status).toBe('Selected');
    expect(putBodies[0].updates.interviewers).toEqual(['tl-1']);
    expect(onShowToast).toHaveBeenCalledWith('success', 'Kabir Joshi updated');
    expect(extractText(tree.root.findByProps({ testID: 'hr-cand-card-cand-1' }))).toContain(
      'Selected',
    );
    await ReactTestRenderer.act(async () => {
      tree.unmount();
    });
  });
});
