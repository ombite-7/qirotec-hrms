jest.mock('../src/services/api/hrApi', () => {
  const actual = jest.requireActual('../src/services/api/hrApi');
  const mock = jest.requireActual('../src/services/mockHRService');
  return {
    ...actual,
    getHRManagedUsersApi: () => mock.getHRManagedUsersMock(),
    getHRReportingAuthoritiesApi: () => mock.getHRReportingAuthoritiesMock(),
  };
});

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AdminEmployeeManagementScreen } from '../src/screens/admin/AdminEmployeeManagementScreen';
import { HREmployeeManagementScreen } from '../src/screens/hr/HREmployeeManagementScreen';
import {
  getLeaderAllEmployeesMock,
  getLeaderProjectsMock,
  getLeaderTeamsMock,
  resetMockLeaderStore,
} from '../src/services/mockLeaderService';

const flush = () => new Promise<void>(resolve => setTimeout(() => resolve(), 180));

const collectText = (node: any): string => {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  return node.children ? node.children.map(collectText).join(' ') : '';
};

describe('Batch 2 — Updated Website Changes: Role Scope & Directory', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('Tech Lead sees all teams while Team Lead sees only teams they lead', async () => {
    const teamLeadTeams = await getLeaderTeamsMock('team_lead');
    const techLeadTeams = await getLeaderTeamsMock('tech_lead');

    expect(teamLeadTeams.every(t => t.leader._id === 'u-leader-01')).toBe(true);
    expect(teamLeadTeams.some(t => t.name === 'Growth & Sales Pod')).toBe(false);

    expect(techLeadTeams.length).toBeGreaterThan(teamLeadTeams.length);
    expect(techLeadTeams.some(t => t.name === 'Growth & Sales Pod')).toBe(true);
  });

  test('Tech Lead sees all projects while Team Lead sees only led-team projects', async () => {
    const teamLeadProjects = await getLeaderProjectsMock('team_lead');
    const techLeadProjects = await getLeaderProjectsMock('tech_lead');

    expect(teamLeadProjects.some(p => p.name === 'Enterprise CRM Rollout')).toBe(false);
    expect(techLeadProjects.length).toBeGreaterThan(teamLeadProjects.length);
    expect(techLeadProjects.some(p => p.name === 'Enterprise CRM Rollout')).toBe(true);
  });

  test('Tech Lead Team Member Pool includes eligible Tech Leads without duplicates', async () => {
    const pool = await getLeaderAllEmployeesMock();
    const techLeads = pool.filter(m => m._id === 'u-techlead-01');
    expect(techLeads.length).toBe(1);
    expect(techLeads[0].name).toBe('Kunal Joshi');

    const ids = pool.map(m => m._id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('AdminEmployeeManagementScreen sorts EMP2, EMP10, EMP100 naturally with name fallback', async () => {
    const customUsers = [
      {
        _id: 'u-100',
        name: 'Zara Khan',
        email: 'z@qirotech.com',
        employeeId: 'EMP100',
        phone: '',
        address: '',
        role: 'employee' as const,
        position: 'Dev',
        department: 'Technical',
        salary: 500000,
        salaryPaymentStatus: 'Paid' as const,
        pfEnabled: true,
        isActive: true,
        dateOfJoining: '2025-01-01',
      },
      {
        _id: 'u-10',
        name: 'Asha Rao',
        email: 'a@qirotech.com',
        employeeId: 'EMP10',
        phone: '',
        address: '',
        role: 'employee' as const,
        position: 'Dev',
        department: 'Technical',
        salary: 500000,
        salaryPaymentStatus: 'Paid' as const,
        pfEnabled: true,
        isActive: true,
        dateOfJoining: '2025-01-01',
      },
      {
        _id: 'u-2',
        name: 'Bala Nair',
        email: 'b@qirotech.com',
        employeeId: 'EMP2',
        phone: '',
        address: '',
        role: 'employee' as const,
        position: 'Dev',
        department: 'Technical',
        salary: 500000,
        salaryPaymentStatus: 'Paid' as const,
        pfEnabled: true,
        isActive: true,
        dateOfJoining: '2025-01-01',
      },
    ];

    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <AdminEmployeeManagementScreen
          onShowToast={jest.fn()}
          getUsersFn={async () => customUsers}
          getAuthoritiesFn={async () => []}
        />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });

    const text = collectText(renderer.toJSON());
    const idx2 = text.indexOf('EMP2');
    const idx10 = text.indexOf('EMP10');
    const idx100 = text.indexOf('EMP100');
    expect(idx2).toBeGreaterThan(-1);
    expect(idx2).toBeLessThan(idx10);
    expect(idx10).toBeLessThan(idx100);

    await ReactTestRenderer.act(async () => {
      renderer.unmount();
    });

    // Also verify HREmployeeManagementScreen mounts cleanly with numeric sorting
    let hrRenderer!: ReactTestRenderer.ReactTestRenderer;
    await ReactTestRenderer.act(async () => {
      hrRenderer = ReactTestRenderer.create(
        <HREmployeeManagementScreen onShowToast={jest.fn()} />,
      );
    });
    await ReactTestRenderer.act(async () => {
      await flush();
    });
    expect(collectText(hrRenderer.toJSON())).toContain('QT-EMP101');
    await ReactTestRenderer.act(async () => {
      hrRenderer.unmount();
    });
  });
});
