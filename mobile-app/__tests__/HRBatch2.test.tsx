jest.mock('../src/services/api/hrApi', () => {
  const actual = jest.requireActual('../src/services/api/hrApi');
  const mock = jest.requireActual('../src/services/mockHRService');
  return {
    ...actual,
    getHRDashboardSummaryApi: () => mock.getHRDashboardSummaryMock(),
    getHRAttendanceByDateApi: (d: string) =>
      mock.getHRAttendanceByDateMock(d),
    getHRManagedUsersApi: () => mock.getHRManagedUsersMock(),
    getHRReportingAuthoritiesApi: () => mock.getHRReportingAuthoritiesMock(),
    createHRManagedUserApi: (p: any) => mock.createHRManagedUserMock(p),
    updateHRManagedUserApi: (id: string, p: any) =>
      mock.updateHRManagedUserMock(id, p),
    deleteHRManagedUserApi: (id: string) => mock.deleteHRManagedUserMock(id),
    getHRWorkLogsApi: (d?: string, u?: string) =>
      mock.getHRWorkLogsMock(d, u),
    getHRSalariesApi: () => mock.getHRSalariesMock(),
    calculateHRSalaryApi: (id: string, p: any) =>
      mock.calculateHRSalaryMock(id, p),
    creditHRSalaryApi: (id: string) => mock.creditHRSalaryMock(id),
    getHRLetterUsersApi: () => mock.getHRManagedUsersMock(),
    getHRSentLettersApi: () => mock.getHRSentLettersMock(),
    sendHRLetterApi: (p: any) => mock.sendHRLetterMock(p),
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
import { HRWorkLogsScreen } from '../src/screens/hr/HRWorkLogsScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  calculateHRPayslipData,
  calculateHRSalaryMock,
  createHRManagedUserMock,
  creditHRSalaryMock,
  deleteHRManagedUserMock,
  getHRManagedUsersMock,
  getHRReportingAuthoritiesMock,
  getHRSalariesMock,
  getHRSentLettersMock,
  getHRWorkLogsMock,
  resetMockHRStore,
  sendHRLetterMock,
  updateHRManagedUserMock,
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

describe('HR Batch 2 — Services & Navigation', () => {
  beforeEach(() => {
    resetMockHRStore();
  });

  test('Employee Management CRUD and reporting authorities work cleanly', async () => {
    const initial = await getHRManagedUsersMock();
    expect(initial.length).toBeGreaterThanOrEqual(5);

    const authorities = await getHRReportingAuthoritiesMock();
    expect(authorities.length).toBeGreaterThanOrEqual(2);

    const created = await createHRManagedUserMock({
      name: 'Sneha Desai',
      email: 'sneha.d@qirotech.com',
      role: 'employee',
      position: 'QA Engineer',
      department: 'Technical',
      salary: 480000,
      pfEnabled: true,
      reportingManagerId: authorities[0]._id,
    });
    expect(created.name).toBe('Sneha Desai');
    expect(created.reportingManager?._id).toBe(authorities[0]._id);

    const updated = await updateHRManagedUserMock(created._id, {
      position: 'Senior QA Engineer',
      salary: 600000,
    });
    expect(updated.position).toBe('Senior QA Engineer');
    expect(updated.salary).toBe(600000);

    await deleteHRManagedUserMock(created._id);
    const afterDelete = await getHRManagedUsersMock();
    expect(afterDelete.find(u => u._id === created._id)).toBeUndefined();
  });

  test('Work Activity Logs service returns date/user filtered logs', async () => {
    const allLogs = await getHRWorkLogsMock();
    expect(allLogs.length).toBeGreaterThanOrEqual(1);

    const firstUserId = allLogs[0].user._id;
    const filtered = await getHRWorkLogsMock(allLogs[0].date, firstUserId);
    expect(filtered.every(l => l.user._id === firstUserId)).toBe(true);
  });

  test('Salary calculation matches exact HRSalaryPage formula and supports credit', async () => {
    const calc = calculateHRPayslipData(
      600000,
      20,
      2,
      'April',
      2026,
      true,
      5000,
    );
    // monthly = 50000; basic = 24000; pf = 2880; tds = 500; lop = round((50000/30)*2) = 3333
    expect(calc.basic).toBe(24000);
    expect(calc.hra).toBe(10000);
    expect(calc.lta).toBe(2500);
    expect(calc.bonus).toBe(2000);
    expect(calc.specialAllowance).toBe(11500);
    expect(calc.tds).toBe(500);
    expect(calc.pf).toBe(2880);
    expect(calc.lopDeduction).toBe(Math.round((50000 / 30) * 2));
    expect(calc.totalEarnings).toBe(55000);
    expect(calc.netSalary).toBe(55000 - (500 + 2880 + calc.lopDeduction));

    const list = await getHRSalariesMock();
    const target = list.find(s => !s.isCredited && s.salaryPaymentStatus === 'Paid');
    expect(target).toBeDefined();

    const recalc = await calculateHRSalaryMock(target!._id, {
      absentDays: 1,
      bonusAmount: 3000,
      pfEnabled: false,
    });
    expect(recalc.pfEnabled).toBe(false);
    expect(recalc.calc.pf).toBe(0);
    expect(recalc.bonusAmount).toBe(3000);

    const credited = await creditHRSalaryMock(target!._id);
    expect(credited.isCredited).toBe(true);
    expect(credited.creditedOn).toBeDefined();
  });

  test('Generate Letter sends and logs letter records', async () => {
    const sent = await sendHRLetterMock({
      recipientName: 'Ananya Rao',
      recipientEmail: 'ananya.r@qirotech.com',
      employeeType: 'Full-Time',
      category: 'Offer Letter',
      position: 'Front-End Developer',
    });
    expect(sent.category).toBe('Offer Letter');

    const logs = await getHRSentLettersMock();
    expect(logs.length).toBe(1);
    expect(logs[0].recipientEmail).toBe('ananya.r@qirotech.com');
  });

  test('HRWorkLogsScreen is strictly read-only', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HRWorkLogsScreen onShowToast={jest.fn()} />,
      );
      await flush();
    });
    const text = collectText(renderer.toJSON());
    expect(text).toContain('Read-only access for HR');
    expect(text).not.toContain('Add Log');
    expect(text).not.toContain('Edit Log');
    expect(text).not.toContain('Delete Log');
    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });

  test('HRNavigator opens all 4 HR Batch 2 screens via More menu', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <HRNavigator session={mockHRSession} onLogout={jest.fn()} />,
      );
      await flush();
    });

    const targets = [
      'Employee Management',
      'Work Activity Logs',
      'Salary Management',
      'Generate Letter',
    ];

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
      expect(text).not.toContain('Scheduled for HR Batch 2');
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  });
});
