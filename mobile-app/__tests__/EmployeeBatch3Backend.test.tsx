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
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { EmployeeNavigator } from '../src/navigation/EmployeeNavigator';
import { EmployeeHolidaysScreen } from '../src/screens/employee/EmployeeHolidaysScreen';
import { EmployeeSalaryScreen } from '../src/screens/employee/EmployeeSalaryScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  getEmployeeHolidaysRangeApi,
  getEmployeeSalariesApi,
} from '../src/services/api/employeeApi';
import { AuthSession } from '../src/services/mockAuthService';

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

const MOCK_EMPLOYEE_SESSION: AuthSession = {
  id: 'emp-1',
  name: 'Sneha Nair',
  email: 'sneha@qirotec.com',
  role: 'employee',
  position: 'Software Engineer',
  token: 'jwt-token',
};

describe('Employee Batch 3 (Final) Backend Integration & Refinement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Holiday Calendar API maps holidays and EmployeeHolidaysScreen renders error/retry without mock fallback', async () => {
    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'hol-1',
        date: '2026-12-25',
        description: 'Christmas Day',
        type: 'CUSTOM',
      },
      {
        _id: 'hol-2',
        date: '2026-12-27',
        description: 'Sunday',
        type: 'WEEKEND',
      },
    ]);

    const holidays = await getEmployeeHolidaysRangeApi(
      '2026-12-01',
      '2026-12-31',
    );
    expect(mockedApi.get).toHaveBeenCalledWith(
      '/employee/holidays?start=2026-12-01&end=2026-12-31',
    );
    expect(holidays).toHaveLength(2);
    expect(holidays[0].type).toBe('CUSTOM');
    expect(holidays[0].description).toBe('Christmas Day');

    mockedApi.get.mockRejectedValueOnce(new Error('Holiday service down'));
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeHolidaysScreen onShowToast={jest.fn()} />,
      );
      await flushPromises();
    });
    const text = collectText(tree.root);
    expect(text).toContain('Holiday service down');
    expect(text).toContain('Retry');
  });

  test('Salary & Payslips API uses /employee/profile for CTC and EmployeeSalaryScreen shows unsupported-payslip notice and error/retry', async () => {
    mockedApi.get.mockResolvedValueOnce({
      _id: 'emp-1',
      name: 'Sneha Nair',
      email: 'sneha@qirotec.com',
      role: 'employee',
      salary: 720000,
      salaryPaymentStatus: 'Paid',
    });

    const salaryRes = await getEmployeeSalariesApi();
    expect(mockedApi.get).toHaveBeenCalledWith('/employee/profile');
    expect(salaryRes.profile.salary).toBe(720000);
    expect(salaryRes.salaries).toEqual([]);
    expect(salaryRes.salaryHistorySupported).toBe(false);

    mockedApi.get.mockResolvedValueOnce({
      _id: 'emp-1',
      name: 'Sneha Nair',
      email: 'sneha@qirotec.com',
      role: 'employee',
      salary: 720000,
      salaryPaymentStatus: 'Paid',
    });
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeSalaryScreen onShowToast={jest.fn()} />,
      );
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('7,20,000');
    expect(collectText(tree.root)).toContain(
      'Monthly payslip history is not exposed by the employee backend API yet',
    );

    mockedApi.get.mockRejectedValueOnce(new Error('Profile API unreachable'));
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <EmployeeSalaryScreen onShowToast={jest.fn()} />,
      );
      await flushPromises();
    });
    const errText = collectText(tree.root);
    expect(errText).toContain('Profile API unreachable');
    expect(errText).toContain('Retry');
  });

  test('EmployeeNavigator preserves Raise Ticket label, drawer order, and navigates to Holiday Calendar and Salary & Payslips', async () => {
    mockedApi.get.mockResolvedValue([]);
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      tree = ReactTestRenderer.create(
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 390, height: 844 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <EmployeeNavigator
            session={MOCK_EMPLOYEE_SESSION}
            onLogout={jest.fn()}
          />
        </SafeAreaProvider>,
      );
      await flushPromises();
    });

    const moreTab = tree.root.findByProps({ testID: 'employee-tab-more' });
    await ReactTestRenderer.act(async () => {
      moreTab.props.onPress();
    });
    const moreText = collectText(tree.root);
    expect(moreText).toContain('Raise Ticket');
    expect(moreText).not.toContain('Issues & Blockers');

    const holidayItem = tree.root.findByProps({
      testID: 'more-module-holidays',
    });
    await ReactTestRenderer.act(async () => {
      holidayItem.props.onPress();
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('Statutory Holiday');

    await ReactTestRenderer.act(async () => {
      moreTab.props.onPress();
    });
    const salaryItem = tree.root.findByProps({ testID: 'more-module-salary' });
    await ReactTestRenderer.act(async () => {
      salaryItem.props.onPress();
      await flushPromises();
    });
    expect(collectText(tree.root)).toContain('ANNUAL CTC');
  }, 15000);
});
