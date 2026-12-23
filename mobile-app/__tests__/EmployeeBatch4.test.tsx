jest.mock('../src/services/api/employeeApi', () => {
  const actual = jest.requireActual('../src/services/api/employeeApi');
  const mock = jest.requireActual('../src/services/mockEmployeeService');
  return {
    ...actual,
    getEmployeeDashboardApi: (name?: string) => mock.getEmployeeDashboardMock(name),
    getEmployeeAttendanceByDateApi: (d: string) =>
      mock.getEmployeeAttendanceByDateMock(d),
    getEmployeeAttendanceRangeApi: (s: string, e: string) =>
      mock.getEmployeeAttendanceRangeMock(s, e),
    getEmployeeHolidaysRangeApi: (s: string, e: string) =>
      mock.getEmployeeHolidaysRangeMock(s, e),
    getEmployeeLeavesSummaryApi: async () => (await mock.getEmployeeLeavesMock()).leaves,
    employeeCheckInApi: () => mock.employeeCheckInMock(),
    employeeCheckOutApi: () => mock.employeeCheckOutMock(),
    employeeStartBreakApi: () => mock.employeeStartBreakMock(),
    employeeEndBreakApi: () => mock.employeeEndBreakMock(),
    getTodayCelebrationsApi: () => mock.getTodayCelebrationsMock(),
    getEmployeeTasksApi: () => mock.getEmployeeTasksMock(),
    updateEmployeeTaskStatusApi: (id: string, status: any, extra?: any) =>
      mock.updateEmployeeTaskStatusMock(id, { status, ...extra }),
    getEmployeeProjectsApi: () => mock.getEmployeeProjectsMock(),
    getEmployeeTeamsApi: () => mock.getEmployeeTeamsMock(),
    getEmployeeProfileApi: () => mock.getEmployeeProfileMock(),
    updateEmployeeProfileApi: (p: any) => mock.updateEmployeeProfileMock(p),
    getEmployeeSalariesApi: () => mock.getEmployeeSalariesMock(),
  };
});

jest.mock('../src/services/api/notificationsApi', () => {
  const mock = jest.requireActual('../src/services/mockEmployeeService');
  return {
    getNotificationsApi: () => mock.getNotificationsMock(),
    markNotificationReadApi: (id: string) => mock.markNotificationReadMock(id),
    markAllNotificationsReadApi: () => mock.markAllNotificationsReadMock(),
    subscribeNewNotifications: () => () => {},
  };
});

import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ReactTestRenderer from 'react-test-renderer';
import { EmployeeNavigator } from '../src/navigation/EmployeeNavigator';
import { EmployeeDocumentsScreen } from '../src/screens/employee/EmployeeDocumentsScreen';
import { EmployeeProfileScreen } from '../src/screens/employee/EmployeeProfileScreen';
import { EmployeeSalaryScreen } from '../src/screens/employee/EmployeeSalaryScreen';
import { AuthSession } from '../src/services/mockAuthService';
import {
  getEmployeeProfileMock,
  getEmployeeSalariesMock,
  resetMockEmployeeStore,
  shouldShowTechnicalReporting,
  updateEmployeeProfileMock,
} from '../src/services/mockEmployeeService';

const employeeSession: AuthSession = {
  token: 'mock-token-emp',
  id: 'u-emp-01',
  name: 'Sneha Nair',
  email: 'employee@qirotech.com',
  role: 'employee',
  position: 'Software Engineer',
};

describe('mockEmployeeService Batch 4 workflows', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('shouldShowTechnicalReporting enforces website role/position visibility', () => {
    expect(
      shouldShowTechnicalReporting({ role: 'employee', position: 'Developer' }),
    ).toBe(true);
    expect(
      shouldShowTechnicalReporting({ role: 'team_lead', position: 'Tech Lead' }),
    ).toBe(false);
    expect(
      shouldShowTechnicalReporting({ role: 'employee', position: 'BA' }),
    ).toBe(false);
    expect(shouldShowTechnicalReporting({ role: 'hr', position: 'HR' })).toBe(
      false,
    );
  });

  test('updateEmployeeProfileMock updates profile fields, stages docs, and blocks verified docs', async () => {
    const initial = await getEmployeeProfileMock('Sneha Nair');
    expect(initial.documents?.aadharFront?.verified).toBe(true);
    expect(initial.documents?.bankPassbookPhoto?.rejectionReason).toBeTruthy();

    await expect(
      updateEmployeeProfileMock({
        uploadedDocuments: {
          aadharFront: { name: 'new-aadhar.jpg' },
        },
      }),
    ).rejects.toThrow(
      'Cannot update verified document(s): aadharFront. Please contact admin to unverify the document(s) before updating.',
    );

    const updated = await updateEmployeeProfileMock({
      phone: '9988776655',
      address: 'Baner Road, Pune',
      isMarried: true,
      marriageAnniversary: '2022-05-12',
      bankName: 'ICICI Bank',
      bankIFSC: 'icic0000123',
      uploadedDocuments: {
        bankPassbookPhoto: { name: 'icici-passbook-clear.jpg' },
        cv: { name: 'sneha-cv-2026.pdf' },
      },
    });

    expect(updated.phone).toBe('9988776655');
    expect(updated.bankIFSC).toBe('ICIC0000123');
    expect(updated.isMarried).toBe(true);
    expect(updated.documents?.bankPassbookPhoto?.rejectionReason).toBe('');
    expect(updated.documents?.bankPassbookPhoto?.verified).toBe(false);
    expect(updated.documents?.cv?.path).toContain('sneha-cv-2026.pdf');
  });

  test('getEmployeeSalariesMock returns salary records and precomputed payslip breakdowns', async () => {
    const res = await getEmployeeSalariesMock('Sneha Nair');
    expect(res.profile.salary).toBe(600000);
    expect(res.salaries.length).toBeGreaterThanOrEqual(2);
    expect(res.salaries[0].payslip.netSalary).toBe(res.salaries[0].totalCredited);
    expect(res.salaries[0].payslip.netSalaryWords).toContain('Only');
  });
});

describe('Employee Batch 4 screens, payslip preview, and navigation', () => {
  beforeEach(() => {
    resetMockEmployeeStore();
  });

  test('renders EmployeeProfileScreen and switches between Overview, Documents Repository, and Update Profile tabs', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeProfileScreen
            userName="Sneha Nair"
            userEmail="employee@qirotech.com"
            onShowToast={jest.fn()}
          />,
        );
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });

      const docsTab = tree!.root.findByProps({
        testID: 'profile-tab-documents',
      });
      await ReactTestRenderer.act(async () => {
        docsTab.props.onPress();
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Credential & Verification Registry',
        ).length,
      ).toBeGreaterThan(0);

      const editTab = tree!.root.findByProps({ testID: 'profile-tab-edit' });
      await ReactTestRenderer.act(async () => {
        editTab.props.onPress();
      });
      expect(
        tree!.root.findByProps({ testID: 'submit-profile-changes' }),
      ).toBeTruthy();
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('renders EmployeeDocumentsScreen cleanly', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeDocumentsScreen
            userName="Sneha Nair"
            userEmail="employee@qirotech.com"
            onShowToast={jest.fn()}
          />,
        );
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(tree!.toJSON()).toBeTruthy();
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('renders EmployeeSalaryScreen and opens Payslip Preview modal', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <EmployeeSalaryScreen
            userName="Sneha Nair"
            userEmail="employee@qirotech.com"
            onShowToast={jest.fn()}
          />,
        );
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });

      const viewSlipBtn = tree!.root.findByProps({
        testID: 'view-latest-payslip-btn',
      });
      await ReactTestRenderer.act(async () => {
        viewSlipBtn.props.onPress();
      });

      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Payslip Preview',
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });

  test('EmployeeDrawer navigates to Profile, Documents Repository, and Salary & Payslips', async () => {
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
            <EmployeeNavigator session={employeeSession} onLogout={jest.fn()} />
          </SafeAreaProvider>,
        );
        await new Promise<void>(resolve => setTimeout(resolve, 450));
      });

      const openDrawerBtn = tree!.root.findByProps({
        testID: 'open-drawer-button',
      });

      // Navigate to My Profile
      await ReactTestRenderer.act(async () => {
        openDrawerBtn.props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'drawer-item-profile' }).props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findByProps({ testID: 'profile-tab-overview' }),
      ).toBeTruthy();

      // Navigate to Documents Repository via More sheet
      const moreTab = tree!.root.findByProps({ testID: 'employee-tab-more' });
      await ReactTestRenderer.act(async () => {
        moreTab.props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        tree!.root
          .findByProps({ testID: 'more-module-documents' })
          .props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Documents Repository',
        ).length,
      ).toBeGreaterThan(0);

      // Navigate to Salary & Payslips via More sheet
      await ReactTestRenderer.act(async () => {
        moreTab.props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'more-module-salary' }).props.onPress();
      });
      await ReactTestRenderer.act(async () => {
        await new Promise<void>(resolve => setTimeout(resolve, 350));
      });
      expect(
        tree!.root.findAll(
          node =>
            typeof node.children?.[0] === 'string' &&
            node.children[0] === 'Salary & Payslips',
        ).length,
      ).toBeGreaterThan(0);
    } finally {
      if (tree) {
        await ReactTestRenderer.act(async () => {
          tree!.unmount();
        });
      }
    }
  });
});
