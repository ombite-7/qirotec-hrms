jest.mock('../src/services/api/adminApi', () => {
  const actual = jest.requireActual('../src/services/api/adminApi');
  const mock = jest.requireActual('../src/services/mockAdminService');
  return {
    ...actual,
    getAdminDashboardSummaryApi: () => mock.getAdminDashboardSummaryMock(),
    getAdminManagedUsersApi: () => mock.getAdminManagedUsersMock(),
    getAdminReportingAuthoritiesApi: () => mock.getAdminReportingAuthoritiesMock(),
    createAdminManagedUserApi: (payload: unknown) =>
      mock.createAdminManagedUserMock(payload as never),
    updateAdminManagedUserApi: (id: string, payload: unknown) =>
      mock.updateAdminManagedUserMock(id, payload as never),
    deleteAdminManagedUserApi: (id: string) =>
      mock.deleteAdminManagedUserMock(id),
    getAdminAttendanceByDateApi: (dateStr?: string) =>
      mock.getAdminAttendanceByDateMock(dateStr),
    getAdminPresenceReportApi: (startDate?: string) =>
      mock.getAdminPresenceReportMock(startDate),
    getAdminUserFullViewApi: jest.fn(async () => null),
    getAdminHolidaysApi: (year: number, month?: number) =>
      mock.getAdminHolidaysMock(year, month),
    createAdminHolidayApi: (date: string, description: string) =>
      mock.createAdminHolidayMock(date, description),
    deleteAdminHolidayApi: (holiday: unknown) =>
      mock.deleteAdminHolidayMock(holiday as never),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockAdminService');
  return {
    getNotificationsApi: () => mock.getAdminNotificationsMock(),
    markNotificationReadApi: (id: string) => mock.markAdminNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllAdminNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AdminNavigator } from '../src/navigation/AdminNavigator';
import {
  createAdminHolidayMock,
  createAdminManagedUserMock,
  deleteAdminHolidayMock,
  deleteAdminManagedUserMock,
  getAdminAttendanceByDateMock,
  getAdminDashboardSummaryMock,
  getAdminHolidaysMock,
  getAdminManagedUsersMock,
  getAdminPresenceReportMock,
  resetMockAdminStore,
  updateAdminManagedUserMock,
} from '../src/services/mockAdminService';
import { AuthSession } from '../src/services/mockAuthService';

const mockAdminSession: AuthSession = {
  id: 'u-admin-01',
  token: 'mock-admin-token',
  role: 'admin',
  name: 'Vikram Rao',
  email: 'admin@qirotech.com',
  position: 'Admin',
};

const flush = () => new Promise<void>(resolve => setTimeout(() => resolve(), 220));

const collectText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return node.children ? node.children.map(collectText).join(' ') : '';
};

describe('Admin Batch 1 — Core Shell, Users, Attendance & Holidays', () => {
  beforeEach(() => {
    resetMockAdminStore();
  });

  test('Dashboard summary returns all 9 KPI metrics and donut datasets', async () => {
    const sum = await getAdminDashboardSummaryMock();
    expect(sum.totalManagers).toBeGreaterThanOrEqual(1);
    expect(sum.totalTeamLeads).toBeGreaterThanOrEqual(1);
    expect(sum.totalTechLeads).toBeGreaterThanOrEqual(1);
    expect(sum.totalBA).toBeGreaterThanOrEqual(1);
    expect(sum.totalSalesExecutives).toBeGreaterThanOrEqual(1);
    expect(sum.todaysPresent).toBeGreaterThanOrEqual(1);
    expect(sum.totalProjects).toBeGreaterThanOrEqual(1);
    expect(sum.pendingProfiles).toBeGreaterThanOrEqual(1);
    expect(sum.positionDistribution.length).toBeGreaterThan(0);
    expect(sum.projectStatusCounts.length).toBe(6);
    expect(sum.recentLeaves.length).toBeGreaterThan(0);
  });

  test('Admin Employee Management supports full CRUD including manager role', async () => {
    const created = await createAdminManagedUserMock({
      name: 'Neha Verma',
      email: 'neha.v@qirotech.com',
      role: 'manager',
      position: 'Operations Manager',
      department: 'Management',
      salary: 1400000,
    });
    expect(created.role).toBe('manager');

    const updated = await updateAdminManagedUserMock(created._id, {
      position: 'Senior Operations Manager',
    });
    expect(updated.position).toBe('Senior Operations Manager');

    await deleteAdminManagedUserMock(created._id);
    const list = await getAdminManagedUsersMock();
    expect(list.find(u => u._id === created._id)).toBeUndefined();
  });

  test('Admin Attendance & Presence Report aggregate correctly', async () => {
    const rows = await getAdminAttendanceByDateMock();
    expect(rows.length).toBeGreaterThan(0);
    const report = await getAdminPresenceReportMock();
    expect(report.totalHeadcount).toBe(rows.length);
    expect(report.byRole.length).toBe(5);
    expect(report.byDepartment.length).toBeGreaterThan(0);
  });

  test('Holiday Calendar supports create/delete custom holidays and protects weekends', async () => {
    const hol = await createAdminHolidayMock('2026-11-08', 'Diwali');
    expect(hol.type).toBe('CUSTOM');

    const list = await getAdminHolidaysMock(2026, 10);
    expect(list.some(h => h.description === 'Diwali')).toBe(true);

    const weekend = list.find(h => h.type === 'WEEKEND')!;
    await expect(deleteAdminHolidayMock(weekend)).rejects.toThrow(
      'Weekend holidays cannot be removed',
    );

    await deleteAdminHolidayMock(hol);
    const after = await getAdminHolidaysMock(2026, 10);
    expect(after.some(h => h._id === hol._id)).toBe(false);
  });

  test('AdminNavigator navigates cleanly across all 4 Batch 1 screens', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <AdminNavigator session={mockAdminSession} onLogout={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const dashText = collectText(renderer.toJSON());
    expect(dashText).toContain('Total Managers');
    expect(dashText).toContain('Project Summary');
    expect(dashText).toContain('Position Distribution');

    const tabs: { key: string; expected: string }[] = [
      { key: 'Employee Management', expected: 'Add User' },
      { key: 'Attendance', expected: 'Presence Report' },
      { key: 'Holiday Calendar', expected: 'Add Custom Holiday' },
    ];

    for (const t of tabs) {
      const btn = renderer.root.findByProps({
        testID: `admin-bottom-tab-${t.key}`,
      });
      await ReactTestRenderer.act(async () => {
        btn.props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush();
      });
      const text = collectText(renderer.toJSON());
      expect(text).toContain(t.expected);
    }

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });
  }, 15000);
});
