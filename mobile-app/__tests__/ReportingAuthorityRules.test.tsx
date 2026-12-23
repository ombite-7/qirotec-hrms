import React from 'react';
import { TouchableOpacity } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { AdminEmployeeManagementScreen } from '../src/screens/admin/AdminEmployeeManagementScreen';
import { AdminManagedUser } from '../src/services/mockAdminService';
import {
  getAdminReportingFieldOrder,
  getAdminReportingRules,
  getAuthorityDesignation,
  getEligibleReportingCandidates,
  ReportingAuthorityCandidate,
} from '../src/utils/reportingAuthorityRules';

const flush = (ms = 60) =>
  new Promise<void>(resolve => setTimeout(resolve, ms));

const extractText = (node: ReactTestRenderer.ReactTestInstance): string =>
  node.children
    .map(child => (typeof child === 'string' ? child : extractText(child)))
    .join(' ');

const sampleAuthorities: ReportingAuthorityCandidate[] = [
  { _id: 'adm-1', name: 'Vikram Admin', role: 'admin', position: 'Admin', isActive: true },
  { _id: 'mgr-1', name: 'Sanjay Manager', role: 'manager', position: 'Manager', isActive: true },
  { _id: 'tl-1', name: 'Aarav TeamLead', role: 'team_lead', position: 'Team Lead', department: 'Technical', isActive: true },
  { _id: 'tech-1', name: 'Kunal TechLead', role: 'tech_lead', position: 'Tech Lead', department: 'Technical', isActive: true },
  { _id: 'ba-1', name: 'Meera BA', role: 'employee', position: 'BA', department: 'Sales', isActive: true },
  { _id: 'hr-1', name: 'Priya HR', role: 'hr', position: 'HR', isActive: true },
  { _id: 'tl-inactive', name: 'Inactive TL', role: 'team_lead', position: 'Team Lead', department: 'Technical', isActive: false },
];

const existingUsers: AdminManagedUser[] = [
  {
    _id: 'emp-edit-1',
    name: 'Riya Intern',
    email: 'riya@qirotech.com',
    employeeId: 'QTI010',
    phone: '9876543210',
    address: 'Pune',
    role: 'employee',
    position: 'Full Stack Developer Intern',
    department: 'Technical',
    salary: 0,
    salaryPaymentStatus: 'Unpaid',
    pfEnabled: false,
    isActive: true,
    dateOfJoining: '2026-01-01',
    reportingManager: { _id: 'tl-1', name: 'Aarav TeamLead', role: 'team_lead' },
    technicalReporting: { _id: 'tech-1', name: 'Kunal TechLead', role: 'tech_lead' },
  },
];

describe('Reporting Authority Eligibility Matrix & Mobile Correction', () => {
  test('getAuthorityDesignation resolves roles and positions identically to backend', () => {
    expect(getAuthorityDesignation({ role: 'admin', position: '' })).toBe('Admin');
    expect(getAuthorityDesignation({ role: 'manager', position: '' })).toBe('Manager');
    expect(getAuthorityDesignation({ role: 'team_lead', position: 'SDE2' })).toBe('Team Lead');
    expect(getAuthorityDesignation({ role: 'tech_lead', position: 'SDE2' })).toBe('Tech Lead');
    expect(getAuthorityDesignation({ role: 'employee', position: 'BA' })).toBe('BA');
    expect(getAuthorityDesignation({ role: 'hr', position: 'HR' })).toBe('HR');
  });

  test('enforces exact website rules for Full Stack Developer Intern, Team Lead, Tech Lead, Sales Executive, BA, HR, Manager, and Admin', () => {
    expect(
      getAdminReportingRules({
        department: 'Technical',
        position: 'Full Stack Developer Intern',
        role: 'employee',
      }),
    ).toEqual({
      reportingManager: ['Team Lead', 'BA'],
      administrativeReporting: ['Manager'],
      technicalReporting: ['Tech Lead'],
    });

    expect(
      getAdminReportingRules({
        department: 'Technical',
        position: 'Team Lead',
        role: 'team_lead',
      }),
    ).toEqual({
      reportingManager: ['Manager'],
      administrativeReporting: ['Admin'],
      technicalReporting: null,
    });

    expect(
      getAdminReportingRules({
        department: 'Technical',
        position: 'Tech Lead',
        role: 'tech_lead',
      }),
    ).toEqual({
      reportingManager: ['Team Lead'],
      administrativeReporting: ['Manager'],
      technicalReporting: ['Team Lead'],
    });

    expect(
      getAdminReportingRules({
        department: 'Sales',
        position: 'Sales Executive',
        role: 'employee',
      }),
    ).toEqual({
      reportingManager: ['BA'],
      administrativeReporting: ['Manager'],
      technicalReporting: ['BA'],
    });
    expect(getAdminReportingFieldOrder('Sales Executive')).toEqual([
      'reportingManager',
      'technicalReporting',
      'administrativeReporting',
    ]);

    expect(getAdminReportingRules({ department: '', position: 'Manager', role: 'manager' })).toBeNull();
    expect(getAdminReportingRules({ department: '', position: 'Admin', role: 'admin' })).toBeNull();
  });

  test('filters candidates per field and excludes Admin from Full Stack Developer Intern, inactive users, and self', () => {
    const internTarget = {
      department: 'Technical',
      position: 'Full Stack Developer Intern',
      role: 'employee',
    };

    const rm = getEligibleReportingCandidates(sampleAuthorities, 'reportingManager', internTarget);
    expect(rm.candidates.map(c => c._id)).toEqual(['tl-1', 'ba-1']);
    expect(rm.candidates.some(c => c.role === 'admin' || c._id === 'tl-inactive')).toBe(false);

    const adm = getEligibleReportingCandidates(sampleAuthorities, 'administrativeReporting', internTarget);
    expect(adm.candidates.map(c => c._id)).toEqual(['mgr-1']);

    const tech = getEligibleReportingCandidates(sampleAuthorities, 'technicalReporting', internTarget);
    expect(tech.candidates.map(c => c._id)).toEqual(['tech-1']);

    // Team Lead allows Admin ONLY in Administrative Reporting
    const tlTarget = { department: 'Technical', position: 'Team Lead', role: 'team_lead' };
    const tlAdm = getEligibleReportingCandidates(sampleAuthorities, 'administrativeReporting', tlTarget);
    expect(tlAdm.candidates.map(c => c._id)).toEqual(['adm-1']);

    // Excludes self when editing
    const selfFiltered = getEligibleReportingCandidates(
      sampleAuthorities,
      'reportingManager',
      { department: 'Technical', position: 'Tech Lead', role: 'tech_lead' },
      'tl-1',
    );
    expect(selfFiltered.candidates.map(c => c._id)).toEqual([]);
    expect(selfFiltered.emptyMessage).toBe('No active Team Lead available');
  });

  test('AdminEmployeeManagementScreen filters dropdowns in Add & Edit, shows empty states, submits valid IDs, and surfaces backend rejections', async () => {
    const createUserFn = jest.fn(async payload => ({
      ...existingUsers[0],
      _id: 'new-intern-1',
      name: payload.name,
      email: payload.email,
      position: payload.position,
    }));
    const updateUserFn = jest
      .fn()
      .mockRejectedValueOnce(
        new Error('Reporting Manager would create a circular reporting relationship'),
      );

    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <AdminEmployeeManagementScreen
            onShowToast={jest.fn()}
            getUsersFn={async () => existingUsers}
            getAuthoritiesFn={async () => sampleAuthorities}
            createUserFn={createUserFn as never}
            updateUserFn={updateUserFn as never}
          />,
        );
        await flush(100);
      });

      // Open Add User modal
      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'admin-emp-add-btn' }).props.onPress();
      });

      // Select Full Stack Developer Intern position inside the modal (last matching chip)
      const fsdMatches = tree!.root
        .findAllByType(TouchableOpacity)
        .filter(b => extractText(b).trim() === 'Full Stack Developer Intern');
      const fsdBtn = fsdMatches[fsdMatches.length - 1]!;
      await ReactTestRenderer.act(async () => {
        fsdBtn.props.onPress();
      });

      // Admin must NOT appear in Reporting Manager options for Full Stack Developer Intern
      const rmSection = tree!.root.findByProps({
        testID: 'admin-emp-reporting-reportingManager',
      });
      const rmText = extractText(rmSection);
      expect(rmText).toContain('Aarav TeamLead');
      expect(rmText).toContain('Meera BA');
      expect(rmText).not.toContain('Vikram Admin');
      expect(rmText).not.toContain('Inactive TL');
      expect(rmText).not.toContain('Priya HR');

      // Select eligible Reporting Manager, Administrative Reporting, and Technical Reporting
      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'admin-emp-reporting-opt-reportingManager-tl-1' }).props.onPress();
        tree!.root.findByProps({ testID: 'admin-emp-reporting-opt-administrativeReporting-mgr-1' }).props.onPress();
        tree!.root.findByProps({ testID: 'admin-emp-reporting-opt-technicalReporting-tech-1' }).props.onPress();
      });

      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'admin-emp-input-name' }).props.onChangeText('Aman Intern');
        tree!.root.findByProps({ testID: 'admin-emp-input-email' }).props.onChangeText('aman@qirotech.com');
        tree!.root.findByProps({ testID: 'admin-emp-input-phone' }).props.onChangeText('9876543211');
        tree!.root.findByProps({ testID: 'admin-emp-input-password' }).props.onChangeText('Pass@123');
      });

      const createBtn = tree!.root
        .findAllByType(TouchableOpacity)
        .find(b => extractText(b).includes('Create User'))!;
      await ReactTestRenderer.act(async () => {
        createBtn.props.onPress();
        await flush(80);
      });

      expect(createUserFn).toHaveBeenCalledWith(
        expect.objectContaining({
          position: 'Full Stack Developer Intern',
          reportingManagerId: 'tl-1',
          administrativeReportingId: 'mgr-1',
          technicalReportingId: 'tech-1',
        }),
      );

      // Verify Edit flow preserves rules and surfaces backend circular reporting error
      const editMatches = tree!.root
        .findAllByType(TouchableOpacity)
        .filter(b => extractText(b).includes('Edit'));
      const editBtn = editMatches[editMatches.length - 1]!;
      await ReactTestRenderer.act(async () => {
        editBtn.props.onPress();
      });
      const saveBtn = tree!.root
        .findAllByType(TouchableOpacity)
        .find(b => extractText(b).includes('Save Changes'))!;
      await ReactTestRenderer.act(async () => {
        saveBtn.props.onPress();
        await flush(80);
      });

      expect(extractText(tree!.root)).toContain(
        'Reporting Manager would create a circular reporting relationship',
      );
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });

  test('displays empty-state text when no eligible authority exists', async () => {
    let tree: ReactTestRenderer.ReactTestRenderer | undefined;
    try {
      await ReactTestRenderer.act(async () => {
        tree = ReactTestRenderer.create(
          <AdminEmployeeManagementScreen
            onShowToast={jest.fn()}
            getUsersFn={async () => []}
            getAuthoritiesFn={async () => [
              { _id: 'adm-1', name: 'Admin', role: 'admin', position: 'Admin', isActive: true },
            ]}
          />,
        );
        await flush(80);
      });

      await ReactTestRenderer.act(async () => {
        tree!.root.findByProps({ testID: 'admin-emp-add-btn' }).props.onPress();
      });

      const emptyRm = tree!.root.findByProps({
        testID: 'admin-emp-reporting-empty-reportingManager',
      });
      expect(extractText(emptyRm)).toBe('No active Team Lead or BA available');
    } finally {
      await ReactTestRenderer.act(async () => {
        tree?.unmount();
      });
    }
  });
});
