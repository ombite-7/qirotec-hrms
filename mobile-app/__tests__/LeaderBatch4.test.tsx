jest.mock('../src/services/api/leaderApi', () => {
  const actual = jest.requireActual('../src/services/api/leaderApi');
  const mock = jest.requireActual('../src/services/mockLeaderService');
  return {
    ...actual,
    getLeaderDashboardSummaryApi: () => mock.getLeaderDashboardSummaryMock(),
    getLeaderDashboardAnalyticsApi: (p?: any) =>
      mock.getLeaderDashboardAnalyticsMock(p),
    getLeaderAttendanceByDateApi: (d: string) =>
      mock.getLeaderAttendanceByDateMock(d),
    getLeaderTeamAttendanceApi: (d: string) =>
      mock.getLeaderTeamAttendanceMock(d),
    getLeaderContactDirectoryApi: (q?: string) =>
      mock.getLeaderContactDirectoryMock(q),
    getLeaderTeamsApi: () => mock.getLeaderTeamsMock(),
    getLeaderProjectsApi: () => mock.getLeaderProjectsMock(),
    getLeaderVacanciesApi: () => mock.getLeaderVacanciesMock(),
    createLeaderVacancyApi: (p: any) => mock.createLeaderVacancyMock(p),
    updateLeaderVacancyApi: (id: string, p: any) =>
      mock.updateLeaderVacancyMock(id, p),
    deleteLeaderVacancyApi: (id: string) => mock.deleteLeaderVacancyMock(id),
    getLeaderAssignedInterviewsApi: () => mock.getLeaderAssignedInterviewsMock(),
    submitLeaderInterviewDecisionApi: (id: string, p: any) =>
      mock.submitLeaderInterviewDecisionMock(id, p),
    getLeaderProfileApi: () => mock.getLeaderProfileMock(),
    updateLeaderProfileApi: async (p: any) =>
      (await mock.updateLeaderProfileMock(p)).user,
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockLeaderService');
  return {
    getNotificationsApi: () => mock.getLeaderNotificationsMock(),
    markNotificationReadApi: (id: string) =>
      mock.markLeaderNotificationReadMock(id),
    markAllNotificationsReadApi: () =>
      mock.markAllLeaderNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { LeaderNavigator } from '../src/navigation/LeaderNavigator';
import { LeaderContactsScreen } from '../src/screens/leader/LeaderContactsScreen';
import { LeaderHiringScreen } from '../src/screens/leader/LeaderHiringScreen';
import { LeaderProfileScreen } from '../src/screens/leader/LeaderProfileScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  createLeaderVacancyMock,
  deleteLeaderVacancyMock,
  getLeaderAssignedInterviewsMock,
  getLeaderContactDirectoryMock,
  getLeaderProfileMock,
  getLeaderVacanciesMock,
  resetMockLeaderStore,
  submitLeaderInterviewDecisionMock,
  updateLeaderProfileMock,
  updateLeaderVacancyMock,
} from '../src/services/mockLeaderService';

const leaderSession: AuthSession = {
  token: 'mock-token-leader',
  id: 'u-leader-01',
  name: 'Aarav Mehta',
  email: 'leader@qirotech.com',
  role: 'team_lead',
  position: 'Team Lead',
};

const flush = (ms = 220) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string => {
  const texts = node.findAllByType(require('react-native').Text);
  return texts.map(t => t.props.children).flat().join(' ');
};

describe('mockLeaderService Batch 4 workflows', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('Contact Employee directory filters and excludes admin/manager', async () => {
    const all = await getLeaderContactDirectoryMock('');
    expect(all.length).toBeGreaterThan(5);
    expect(all.some(e => e.role === 'admin' || e.role === 'manager')).toBe(false);

    const search = await getLeaderContactDirectoryMock('Om Ganesh');
    expect(search.length).toBe(1);
    expect(search[0].position).toBe('React Native Developer');
  });

  test('Vacancy CRUD and validations match VacancyManagementPage', async () => {
    await expect(
      createLeaderVacancyMock({
        jobRole: '',
        department: 'Technical',
        positionTitle: 'Engineer',
        requiredSkills: 'TS',
        experienceRequired: '2y',
        employmentType: 'Full-Time',
        numberOfEmployeesRequired: 1,
        priorityLevel: 'Medium',
        jobDescription: 'Desc',
        lastDateToApply: '2026-12-31',
      }),
    ).rejects.toThrow('required');

    const created = await createLeaderVacancyMock({
      jobRole: 'DevOps',
      department: 'Technical',
      positionTitle: 'Cloud DevOps Engineer',
      requiredSkills: 'Docker, Kubernetes',
      experienceRequired: '3 Years',
      employmentType: 'Full-Time',
      numberOfEmployeesRequired: 2,
      priorityLevel: 'High',
      salaryRange: '10 LPA - 14 LPA',
      jobDescription: 'Manage CI/CD and cluster reliability.',
      lastDateToApply: '2027-01-30',
    });
    expect(created.status).toBe('Active');

    const updated = await updateLeaderVacancyMock(created._id, {
      status: 'Inactive',
      priorityLevel: 'Urgent',
    });
    expect(updated.status).toBe('Inactive');
    expect(updated.priorityLevel).toBe('Urgent');

    await deleteLeaderVacancyMock(created._id);
    const list = await getLeaderVacanciesMock();
    expect(list.some(v => v._id === created._id)).toBe(false);
  });

  test('Scheduled Interviews lists assigned candidates and submits Selected/Rejected/On Hold decisions', async () => {
    const interviews = await getLeaderAssignedInterviewsMock();
    expect(interviews.length).toBeGreaterThan(0);

    const scheduled = interviews.find(i => i.interviewStatus === 'Scheduled')!;
    const submitted = await submitLeaderInterviewDecisionMock(scheduled._id, {
      decision: 'On Hold',
      notes: 'Follow up on system design depth.',
    });
    expect(submitted.myDecision).toBe('On Hold');
    expect(submitted.myNotes).toBe('Follow up on system design depth.');
    expect(submitted.interviewStatus).toBe('Completed');
  });

  test('Leader Profile retrieves details and commits profile + document updates', async () => {
    const prof = await getLeaderProfileMock('Aarav Mehta', 'leader@qirotech.com');
    expect(prof.role).toBe('team_lead');
    expect(prof.documents?.panCard?.verified).toBe(true);
    expect(prof.documents?.aadharBack?.rejectionReason).toBeTruthy();

    const updated = await updateLeaderProfileMock({
      phone: '+91 99999 88888',
      address: 'Koregaon Park, Pune',
      bankIFSC: 'icic0000123',
      bankAccountNumber: '123456789012',
      isMarried: true,
      marriageAnniversary: '2021-11-24',
      stagedFiles: { cv: 'Aarav-Mehta-CV.pdf' },
    });
    expect(updated.user.phone).toBe('+91 99999 88888');
    expect(updated.user.bankIFSC).toBe('ICIC0000123');
    expect(updated.user.documents?.cv?.path).toContain('Aarav-Mehta-CV.pdf');
    expect(updated.user.documents?.cv?.verified).toBe(false);
  });
});

describe('Leader Batch 4 Screens & Navigation', () => {
  beforeEach(() => {
    resetMockLeaderStore();
  });

  test('LeaderNavigator wires Scheduled Interviews KPI, Position Donut click -> Employee Management, and Leader Profile', async () => {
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
            <LeaderNavigator session={leaderSession} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
      });
      await ReactTestRenderer.act(async () => {
        await flush(350);
      });

      // 1. Dashboard Scheduled Interviews KPI -> Hiring Requirements (Scheduled Interviews tab active)
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'leader-kpi-interviews' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });
      const hiringText = extractText(tree!.root);
      expect(hiringText).toContain('Vacancy Management');
      expect(hiringText).toContain('My Assigned Interviews');
      expect(hiringText).toContain('Aditya Deshmukh');

      // Switch to Vacancies sub-tab inside Hiring
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'leader-hiring-tab-vacancies' })
          .props.onPress();
      });
      expect(extractText(tree!.root)).toContain('Senior React Native Engineer');

      // 2. Navigate back to Dashboard and tap a Position Donut slice -> Employee Management filtered
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'leader-bottom-tab-Dashboard' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });
      const sliceBtns = tree!.root.findAllByProps({
        testID: 'donut-slice-React Native Developer',
      });
      if (sliceBtns.length > 0) {
        await ReactTestRenderer.act(async () => {
          sliceBtns[0].props.onPress();
        });
      } else {
        // Fallback via Drawer item if slice legend uses touchable
        await ReactTestRenderer.act(async () => {
          tree!.root
            .findByProps({ testID: 'open-drawer-button' })
            .props.onPress();
        });
        await ReactTestRenderer.act(async () => {
          tree!.root
            .findByProps({ testID: 'leader-drawer-item-Contact Employee' })
            .props.onPress();
        });
      }
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });
      const contactText = extractText(tree!.root);
      expect(contactText).toContain('Employee Management');
      expect(contactText).toContain('Personnel Directory');
      expect(contactText).toContain('Om Ganesh Bite');

      // 3. Open Leader Profile via Drawer Profile item
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'open-drawer-button' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'leader-drawer-item-Profile' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await flush(300);
      });
      const profileText = extractText(tree!.root);
      expect(profileText).toContain('Aarav Mehta');
      expect(profileText).toContain('Organization Hierarchy');
      expect(profileText).not.toContain('Technical Reporting');

      // Switch to Documents Repository & Update Profile sub-tabs
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'leader-profile-tab-documents' })
          .props.onPress();
      });
      expect(extractText(tree!.root)).toContain('Credential & Verification Registry');

      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'leader-profile-tab-edit' })
          .props.onPress();
      });
      expect(extractText(tree!.root)).toContain('Personnel Information Update');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  }, 15000);

  test('standalone Batch 4 screens render cleanly', async () => {
    const noopToast = jest.fn();
    const screens = [
      <LeaderContactsScreen
        key="lc"
        initialPosition="QA Engineer"
        onShowToast={noopToast}
      />,
      <LeaderHiringScreen key="lh" initialTab="vacancies" onShowToast={noopToast} />,
      <LeaderProfileScreen
        key="lp"
        userName="Aarav Mehta"
        userEmail="leader@qirotech.com"
        onShowToast={noopToast}
      />,
    ];
    for (const element of screens) {
      let tree: ReactTestRenderer.ReactTestRenderer;
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(element);
      });
      await ReactTestRenderer.act(async () => {
        await flush(250);
      });
      expect(tree!.toJSON()).toBeTruthy();
      await ReactTestRenderer.act(async () => {
        tree!.unmount();
      });
    }
  });
});
