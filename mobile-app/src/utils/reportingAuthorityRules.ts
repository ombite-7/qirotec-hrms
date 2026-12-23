export type ReportingFieldKey =
  | 'reportingManager'
  | 'administrativeReporting'
  | 'technicalReporting';

export interface ReportingAuthorityCandidate {
  _id: string;
  name: string;
  role: string;
  position: string;
  department?: string;
  isActive?: boolean;
  reportingManager?: string | { _id?: string } | null;
}

export interface ReportingEligibilityRules {
  reportingManager: string[] | null;
  administrativeReporting: string[] | null;
  technicalReporting: string[] | null;
}

export const REPORTING_FIELD_LABELS: Record<ReportingFieldKey, string> = {
  reportingManager: 'Reporting Manager',
  administrativeReporting: 'Administrative Reporting',
  technicalReporting: 'Technical Reporting',
};

/**
 * Mirrors backend `getAuthorityDesignation` and website `EmployeeManagementPage.jsx`.
 */
export const getAuthorityDesignation = (user?: {
  role?: string;
  position?: string;
} | null): string => {
  if (user?.role === 'team_lead') return 'Team Lead';
  if (user?.role === 'tech_lead') return 'Tech Lead';
  if (user?.role === 'admin') return 'Admin';
  if (user?.role === 'manager') return 'Manager';
  return user?.position || '';
};

/**
 * Mirrors backend `getReportingAuthorityRules` (`employeeManagementController.js`)
 * and website `getAdminReportingRules` (`EmployeeManagementPage.jsx`).
 */
export const getAdminReportingRules = ({
  department,
  position,
  role,
}: {
  department?: string;
  position?: string;
  role?: string;
}): ReportingEligibilityRules | null => {
  if (role === 'team_lead' || position === 'BA' || position === 'HR') {
    return {
      reportingManager: ['Manager'],
      administrativeReporting: ['Admin'],
      technicalReporting: null,
    };
  }
  if (role === 'tech_lead' || position === 'Tech Lead') {
    return {
      reportingManager: ['Team Lead'],
      administrativeReporting: ['Manager'],
      technicalReporting: ['Team Lead'],
    };
  }
  if (position === 'Sales Executive') {
    return {
      reportingManager: ['BA'],
      administrativeReporting: ['Manager'],
      technicalReporting: ['BA'],
    };
  }
  if (department === 'Technical' && position) {
    return {
      reportingManager: ['Team Lead', 'BA'],
      administrativeReporting: ['Manager'],
      technicalReporting: ['Tech Lead'],
    };
  }
  return null;
};

/**
 * Matches website `adminReportingFieldOrder` (`EmployeeManagementPage.jsx`).
 */
export const getAdminReportingFieldOrder = (
  position?: string,
): ReportingFieldKey[] =>
  position === 'Sales Executive'
    ? ['reportingManager', 'technicalReporting', 'administrativeReporting']
    : ['reportingManager', 'administrativeReporting', 'technicalReporting'];

/**
 * Filters eligible reporting authority candidates for one reporting field using
 * exact website/backend rules:
 * - excludes self (`editingUserId`)
 * - excludes inactive users (`isActive === false`)
 * - enforces allowed designations for `(department, position, role)`
 * - enforces `role === 'admin'` when designation is `'Admin'`
 */
export const getEligibleReportingCandidates = (
  authorities: ReportingAuthorityCandidate[],
  field: ReportingFieldKey,
  targetUser: { department?: string; position?: string; role?: string },
  editingUserId?: string | null,
): {
  allowedDesignations: string[] | null;
  candidates: ReportingAuthorityCandidate[];
  emptyMessage: string;
} => {
  const rules = getAdminReportingRules(targetUser);
  const allowedDesignations = rules?.[field] ?? null;

  if (!allowedDesignations) {
    return {
      allowedDesignations: null,
      candidates: [],
      emptyMessage: '',
    };
  }

  const candidates = authorities.filter(user => {
    if (editingUserId && user._id === editingUserId) return false;
    if (user.isActive === false) return false;
    const designation = getAuthorityDesignation(user);
    return (
      allowedDesignations.includes(designation) &&
      (designation !== 'Admin' || user.role === 'admin')
    );
  });

  const emptyMessage = `No active ${allowedDesignations.join(' or ')} available`;

  return {
    allowedDesignations,
    candidates,
    emptyMessage,
  };
};
