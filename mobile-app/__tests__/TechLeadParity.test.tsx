jest.mock('../src/services/api/leaderApi', () => {
  const actual = jest.requireActual('../src/services/api/leaderApi');
  return {
    ...actual,
    getLeaderProfileApi: jest.fn(),
  };
});

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { LeaderProfileScreen } from '../src/screens/leader/LeaderProfileScreen';
import { getLeaderProfileApi } from '../src/services/api/leaderApi';
import { DEMO_ACCOUNTS, mockLogin } from '../src/services/mockAuthService';
import {
  getLeaderProfileMock,
  resetMockLeaderStore,
} from '../src/services/mockLeaderService';
import { formatRoleLabel, getDashboardRoute, isLeaderRole } from '../src/utils/roleRouting';

const flush = (ms = 220) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string => {
  const texts = node.findAllByType(require('react-native').Text);
  return texts.map(t => t.props.children).flat().join(' ');
};

describe('Tech Lead Website Parity', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('Tech Lead account logs in and routes to /leader-dashboard with Tech Lead label', async () => {
    expect(
      DEMO_ACCOUNTS.some(acc => acc.email === 'techlead@qirotech.com'),
    ).toBe(true);

    const session = await mockLogin('techlead@qirotech.com', 'techlead@123');
    expect(session.role).toBe('tech_lead');
    expect(isLeaderRole(session)).toBe(true);
    expect(getDashboardRoute(session)).toBe('/leader-dashboard');
    expect(formatRoleLabel(session.role)).toBe('Tech Lead');
  });

  test('LeaderProfileScreen shows Technical Reporting for tech_lead and hides it for team_lead (profileReporting.js parity)', async () => {
    const mockedProfileApi = getLeaderProfileApi as jest.Mock;
    mockedProfileApi
      .mockImplementationOnce(() =>
        getLeaderProfileMock(
          'Aarav Mehta',
          'leader@qirotech.com',
          'team_lead',
          'Team Lead',
        ),
      )
      .mockImplementationOnce(() =>
        getLeaderProfileMock(
          'Kunal Joshi',
          'techlead@qirotech.com',
          'tech_lead',
          'Tech Lead',
        ),
      );
    // Verify Team Lead hides Technical Reporting
    let teamLeadTree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        teamLeadTree = ReactTestRenderer.create(
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: 390, height: 844 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }}
          >
            <LeaderProfileScreen
              userName="Aarav Mehta"
              userEmail="leader@qirotech.com"
              userRole="team_lead"
              userPosition="Team Lead"
              onShowToast={jest.fn()}
            />
          </SafeAreaProvider>,
        );
      });
      await ReactTestRenderer.act(async () => {
        await flush(250);
      });
      expect(extractText(teamLeadTree!.root)).not.toContain(
        'Technical Reporting',
      );
    } finally {
      await ReactTestRenderer.act(async () => {
        teamLeadTree?.unmount();
      });
    }

    // Verify Tech Lead shows Technical Reporting
    let techLeadTree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      const profile = await getLeaderProfileMock(
        'Kunal Joshi',
        'techlead@qirotech.com',
        'tech_lead',
        'Tech Lead',
      );
      expect(profile.role).toBe('tech_lead');

      await ReactTestRenderer.act(async () => {
        techLeadTree = ReactTestRenderer.create(
          <SafeAreaProvider
            initialMetrics={{
              frame: { x: 0, y: 0, width: 390, height: 844 },
              insets: { top: 0, left: 0, right: 0, bottom: 0 },
            }}
          >
            <LeaderProfileScreen
              userName="Kunal Joshi"
              userEmail="techlead@qirotech.com"
              userRole="tech_lead"
              userPosition="Tech Lead"
              onShowToast={jest.fn()}
            />
          </SafeAreaProvider>,
        );
      });
      await ReactTestRenderer.act(async () => {
        await flush(250);
      });
      expect(extractText(techLeadTree!.root)).toContain('Technical Reporting');
    } finally {
      await ReactTestRenderer.act(async () => {
        techLeadTree?.unmount();
      });
    }
  }, 15000);
});
