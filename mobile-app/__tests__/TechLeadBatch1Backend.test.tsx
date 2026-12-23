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
import { LEADER_DRAWER_ITEMS } from '../src/components/leader/LeaderDrawer';
import { LeaderNavigator } from '../src/navigation/LeaderNavigator';
import { LeaderProjectsScreen } from '../src/screens/leader/LeaderProjectsScreen';
import { LeaderTeamsScreen } from '../src/screens/leader/LeaderTeamsScreen';
import { apiClient } from '../src/services/api/apiClient';
import {
  getLeaderContactDirectoryApi,
  getLeaderDashboardAnalyticsApi,
  getLeaderDashboardSummaryApi,
  getLeaderProjectsApi,
  getLeaderTeamAttendanceApi,
  getLeaderTeamsApi,
} from '../src/services/api/leaderApi';
import { AuthSession } from '../src/services/mockAuthService';
import { getDashboardRoute, isLeaderRole } from '../src/utils/roleRouting';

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

const MOCK_TECH_LEAD_SESSION: AuthSession = {
  id: 'tl-tech-1',
  name: 'Kunal Joshi',
  email: 'kunal@qirotec.com',
  role: 'tech_lead',
  position: 'Tech Lead',
  token: 'jwt-tech-lead',
};

describe('Tech Lead Batch 1 (First 5 Modules) Backend Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('Tech Lead role routing and drawer order match website', () => {
    expect(isLeaderRole({ role: 'tech_lead' })).toBe(true);
    expect(
      isLeaderRole({ role: 'leader', position: 'Technical Lead' }),
    ).toBe(true);
    expect(getDashboardRoute({ role: 'tech_lead' })).toBe('/leader-dashboard');

    expect(LEADER_DRAWER_ITEMS.slice(0, 5).map(i => i.label)).toEqual([
      'Dashboard',
      'Attendance',
      'Employee Management',
      'Teams',
      'Projects',
    ]);
  });

  test('Tech Lead Batch 1 APIs query leader endpoints for org-wide teams, projects, dashboard, attendance, and directory', async () => {
    mockedApi.get
      .mockResolvedValueOnce({
        teamMembers: 12,
        tasksAssigned: 20,
        projectsUnderLeader: 5,
        leaderName: 'Kunal Joshi',
      })
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const sum = await getLeaderDashboardSummaryApi();
    expect(sum.teamMembers).toBe(12);

    mockedApi.get.mockResolvedValueOnce({
      projects: { total: 5, completed: 2, ongoing: 3, details: [] },
      attendance: [{ name: 'Present', count: 10 }],
      positions: [{ position: 'Tech Lead', count: 2 }],
    });
    const analytics = await getLeaderDashboardAnalyticsApi('daily');
    expect(analytics.projects.total).toBe(5);

    mockedApi.get.mockResolvedValueOnce([]);
    const teamAtt = await getLeaderTeamAttendanceApi('2026-12-23');
    expect(teamAtt.summary.total).toBe(0);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'e-1', name: 'Sneha Nair', email: 'sneha@qirotec.com' },
    ]);
    expect(await getLeaderContactDirectoryApi('')).toHaveLength(1);

    mockedApi.get.mockResolvedValueOnce([
      {
        _id: 'tm-1',
        name: 'Team Alpha',
        leader: { _id: 'l-1', name: 'Aarav' },
        members: [],
      },
      {
        _id: 'tm-2',
        name: 'Team Beta',
        leader: { _id: 'l-2', name: 'Riya' },
        members: [],
      },
    ]);
    expect(await getLeaderTeamsApi()).toHaveLength(2);

    mockedApi.get.mockResolvedValueOnce([
      { _id: 'pr-1', name: 'Project One', status: 'In Progress', completion: 50 },
      { _id: 'pr-2', name: 'Project Two', status: 'Completed', completion: 100 },
    ]);
    expect(await getLeaderProjectsApi()).toHaveLength(2);
  });

  test('LeaderNavigator renders Tech Lead Workspace and Teams/Projects show error & Retry on API failure', async () => {
    mockedApi.get.mockResolvedValue([]);
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: 390, height: 844 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }}
          >
            <LeaderNavigator
              session={MOCK_TECH_LEAD_SESSION}
              onLogout={jest.fn()}
            />
          </SafeAreaProvider>,
        );
        await flushPromises();
      });
      expect(collectText(tree!.root)).toContain('Tech Lead Workspace');
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }

    mockedApi.get.mockRejectedValue(new Error('Tech Lead API error'));
    let screenTree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        screenTree = ReactTestRenderer.create(
          <LeaderTeamsScreen userRole="tech_lead" onShowToast={jest.fn()} />,
        );
        await flushPromises();
      });
      expect(collectText(screenTree!.root)).toContain('Tech Lead API error');
      expect(collectText(screenTree!.root)).toContain('Retry');

      await ReactTestRenderer.act(async () => {
        screenTree!.update(
          <LeaderProjectsScreen userRole="tech_lead" onShowToast={jest.fn()} />,
        );
        await flushPromises();
      });
      expect(collectText(screenTree!.root)).toContain('Tech Lead API error');
    } finally {
      if (screenTree) {
        await ReactTestRenderer.act(async () => {
          screenTree!.unmount();
        });
      }
    }
  }, 15000);
});
