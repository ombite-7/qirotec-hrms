import { formatRoleLabel } from '../../utils/roleRouting';
import { getTodayISTKey } from '../../utils/dateUtils';
import { getApiBaseUrl } from '../../config/env';
import { getAuthToken } from '../storage/tokenStorage';
import {
  downloadAndShareAuthenticatedPdf,
  generatePdfFromHtml,
  pickDocumentFiles,
  saveAndShareTextFile,
  shareLocalFile,
} from '../file/androidFileService';
import {
  AdminAttendanceRow,
  AdminDashboardLeaveItem,
  AdminDashboardSummary,
  AdminHoliday,
  AdminLeaveRecord,
  AdminManagedUser,
  AdminPresenceReport,
  AdminProjectRecord,
  AdminReportKind,
  AdminReportPayload,
  AdminSystemRole,
  AdminTaskRecord,
  AdminTeamRecord,
  AdminVacancyRecord,
} from '../mockAdminService';
import { WorkLogEntry, WorkLogStatus } from '../mockEmployeeService';
import {
  HRDocumentKey,
  HRHiringCandidate,
  HRHiringStatus,
  HRHiringVacancy,
  HRInterviewerDecision,
  HRInterviewerOption,
  HRSalaryRecord,
  HRSentLetterLog,
  HRVerificationDoc,
  HRVerificationUser,
  HRWorkLogRecord,
  HR_DOCUMENT_LABELS,
  HR_HIRING_STATUSES,
  calculateHRPayslipData,
} from '../mockHRService';
import { apiClient } from './apiClient';

interface BackendUserRef {
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
  position?: string;
  department?: string;
  employeeId?: string;
}

interface BackendUser {
  _id: string;
  name?: string;
  email?: string;
  employeeId?: string;
  phone?: string;
  address?: string;
  role?: string;
  position?: string;
  department?: string;
  location?: string;
  salary?: number;
  salaryPaymentStatus?: 'Paid' | 'Unpaid';
  pfEnabled?: boolean;
  isActive?: boolean;
  leaveAllowance?: number;
  dateOfBirth?: string;
  dateOfJoining?: string;
  reportingManager?: string | BackendUserRef | null;
  technicalReporting?: string | BackendUserRef | null;
  administrativeReporting?: string | BackendUserRef | null;
}

interface BackendVerificationUser {
  _id: string;
  profileVerified?: boolean;
}

interface BackendLeave {
  _id: string;
  user?: BackendUserRef | string | null;
  leaveType?: string;
  fromDate?: string;
  toDate?: string;
  status?: string;
}

interface BackendProject {
  _id: string;
  name?: string;
  status?: string;
}

interface BackendAttendanceRow {
  _id?: string;
  date?: string;
  user?: BackendUserRef | null;
  status?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  total_break_minutes?: number;
  total_working_minutes?: number;
  attendance?:
    | { checkIn?: string | null; checkOut?: string | null }
    | Array<{ checkIn?: string | null; checkOut?: string | null }>;
  userAttendance?: { checkIn?: string | null; checkOut?: string | null };
  attendanceRecords?: Array<{ checkIn?: string | null; checkOut?: string | null }>;
}

interface BackendPresenceRow {
  user?: {
    _id?: string;
    name?: string;
    role?: string;
    salary?: number;
  };
  totalRequiredMinutes?: number;
  totalCompletedMinutes?: number;
  totalMissedMinutes?: number;
  totalAbsentMinutes?: number;
  salaryDeduction?: string | number;
  daysCount?: number;
}

export interface AdminUserFullViewResponse {
  user: AdminManagedUser;
  attendanceCount: number;
  leavesCount: number;
  salariesCount: number;
}

export interface AdminManagedUserFormInput {
  name: string;
  email: string;
  password?: string;
  phone: string;
  address?: string;
  role: AdminSystemRole;
  position: string;
  department: string;
  salaryPaymentStatus?: 'Paid' | 'Unpaid';
  salary?: number;
  pfEnabled?: boolean;
  leaveAllowance?: number;
  isActive?: boolean;
  dateOfBirth?: string;
  reportingManagerId?: string;
  administrativeReportingId?: string;
  technicalReportingId?: string;
}

export interface AdminManagedUserDetails extends AdminManagedUser {
  salaryPaymentStatus: 'Paid' | 'Unpaid';
  leaveAllowance?: number;
  dateOfBirth?: string;
  location?: string;
  administrativeReporting?: { _id: string; name: string; role: string };
}

export interface AdminReportingAuthorityOption {
  _id: string;
  name: string;
  role: string;
  position: string;
  department?: string;
  isActive?: boolean;
}

export interface AdminPresenceUserBreakdown {
  _id: string;
  name: string;
  roleLabel: string;
  department: string;
  completedMinutes: number;
  requiredMinutes: number;
  missedMinutes: number;
  absentMinutes: number;
  salaryDeduction: string;
  daysCount: number;
}

export interface AdminPresenceReportWithDetails extends AdminPresenceReport {
  startDate: string;
  endDate: string;
  totalRequiredMinutes: number;
  totalCompletedMinutes: number;
  totalMissedMinutes: number;
  totalSalaryDeduction: number;
  employeeBreakdown: AdminPresenceUserBreakdown[];
}

const PROJECT_STATUSES = [
  'Completed',
  'In Progress',
  'Planning',
  'To Do',
  'On Hold',
  'Cancelled',
] as const;

const PROJECT_STATUS_COLORS: Record<string, string> = {
  Completed: '#0E4D64',
  'In Progress': '#12637E',
  Planning: '#1A9DC2',
  'To Do': '#4CB5D3',
  'On Hold': '#8AD0E3',
  Cancelled: '#94A3B8',
};

const PRESENT_STATUSES = new Set([
  'Present',
  'Late',
  'Early Checkout',
  'Over-time',
  'Half Day',
  'Half Day (Approved)',
  'Half Day (Unapproved)',
]);

const ROLE_ORDER = ['manager', 'hr', 'team_lead', 'tech_lead', 'employee'];

const normalizeRole = (role?: string): AdminSystemRole => {
  const value = String(role || 'employee').trim().toLowerCase();
  if (
    value === 'admin' ||
    value === 'manager' ||
    value === 'hr' ||
    value === 'team_lead' ||
    value === 'tech_lead' ||
    value === 'employee'
  ) {
    return value;
  }
  if (value === 'leader') {
    return 'team_lead';
  }
  return 'employee';
};

export const toISTDateKey = (value?: string | Date | null): string => {
  if (!value) {
    return '';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date);
};

export const toISTDMY = (value?: string | Date | null): string => {
  const ymd = toISTDateKey(value);
  if (!ymd) {
    return '';
  }
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
};

const extractCheck = (
  row: BackendAttendanceRow | null | undefined,
  which: 'checkIn' | 'checkOut',
): string | null => {
  if (!row) {
    return null;
  }
  if (row[which]) {
    return row[which] ?? null;
  }
  if (row.attendance && !Array.isArray(row.attendance) && row.attendance[which]) {
    return row.attendance[which] ?? null;
  }
  if (Array.isArray(row.attendance) && row.attendance.length > 0) {
    const first = row.attendance[0];
    if (first && first[which]) {
      return first[which] ?? null;
    }
  }
  if (row.userAttendance && row.userAttendance[which]) {
    return row.userAttendance[which] ?? null;
  }
  if (
    Array.isArray(row.attendanceRecords) &&
    row.attendanceRecords.length > 0 &&
    row.attendanceRecords[0]?.[which]
  ) {
    return row.attendanceRecords[0][which] ?? null;
  }
  return null;
};

const normalizeAttendanceStatus = (
  rawStatus?: string,
  checkIn?: string | null,
): AdminAttendanceRow['status'] => {
  if (rawStatus === 'Late' || rawStatus === 'Very Late') {
    return 'Late';
  }
  if (rawStatus === 'Early Checkout') {
    return 'Early Checkout';
  }
  if (
    rawStatus === 'Half Day' ||
    rawStatus === 'Half Day (Approved)' ||
    rawStatus === 'Half Day (Unapproved)'
  ) {
    return 'Half Day';
  }
  if (rawStatus === 'Leave') {
    return 'Leave';
  }
  if (rawStatus === 'Present' || rawStatus === 'Over-time') {
    return 'Present';
  }
  if (rawStatus === 'Holiday') {
    return checkIn ? 'Present' : 'Leave';
  }
  return checkIn ? 'Present' : 'Absent';
};

const resolveAuthorityRef = (
  ref: string | BackendUserRef | null | undefined,
  userLookup?: Map<string, BackendUser>,
): { _id: string; name: string; role: string } | undefined => {
  if (!ref) {
    return undefined;
  }
  if (typeof ref === 'string') {
    const matched = userLookup?.get(ref);
    return {
      _id: ref,
      name: matched?.name || 'Assigned User',
      role: matched?.role || '',
    };
  }
  if (ref._id) {
    const matched = userLookup?.get(String(ref._id));
    return {
      _id: String(ref._id),
      name: ref.name || matched?.name || 'Assigned User',
      role: ref.role || matched?.role || '',
    };
  }
  return undefined;
};

const mapBackendUser = (
  u: BackendUser,
  userLookup?: Map<string, BackendUser>,
): AdminManagedUserDetails => {
  const role = normalizeRole(u.role);
  const salaryValue = Number(u.salary) || 0;
  const paymentStatus: 'Paid' | 'Unpaid' =
    u.salaryPaymentStatus === 'Paid' || (!u.salaryPaymentStatus && salaryValue > 0)
      ? 'Paid'
      : 'Unpaid';

  return {
    _id: String(u._id),
    name: String(u.name || ''),
    email: String(u.email || ''),
    employeeId: String(u.employeeId || ''),
    phone: String(u.phone || ''),
    address: String(u.address || ''),
    role,
    position: String(u.position || ''),
    department: String(u.department || (role === 'manager' ? 'Management' : '')),
    salary: salaryValue,
    salaryPaymentStatus: paymentStatus,
    pfEnabled: Boolean(u.pfEnabled),
    isActive: u.isActive !== false,
    leaveAllowance: u.leaveAllowance ?? 12,
    location: u.location || 'Pune',
    dateOfBirth: toISTDMY(u.dateOfBirth),
    dateOfJoining: toISTDateKey(u.dateOfJoining),
    reportingManager: resolveAuthorityRef(u.reportingManager, userLookup),
    technicalReporting: resolveAuthorityRef(u.technicalReporting, userLookup),
    administrativeReporting: resolveAuthorityRef(
      u.administrativeReporting,
      userLookup,
    ),
  };
};

/**
 * Fetches and aggregates the 9 Admin Dashboard KPIs, Position Distribution,
 * Project Summary, and Leave Requests using the website's calculation logic.
 */
export const getAdminDashboardSummaryApi =
  async (): Promise<AdminDashboardSummary> => {
    const todayKey = getTodayISTKey();
    const [usersRes, verificationsRes, leavesRes, projectsRes, attendanceRes] =
      await Promise.all([
        apiClient.get<BackendUser[]>('/admin/management/users'),
        apiClient.get<BackendVerificationUser[]>(
          '/admin/verification/employees',
        ),
        apiClient.get<BackendLeave[]>('/admin/leave/all'),
        apiClient.get<BackendProject[]>('/admin/projects'),
        apiClient.get<BackendAttendanceRow[]>('/admin/attendance/by-date', {
          query: { date: todayKey },
        }),
      ]);

    const personnel = Array.isArray(usersRes) ? usersRes : [];
    const chartUsers = personnel.filter(
      user =>
        normalizeRole(user.role) !== 'admin' &&
        user.isActive !== false &&
        Boolean(user.position?.trim()),
    );
    const positionCounts = new Map<string, number>();
    chartUsers.forEach(user => {
      const pos = String(user.position || '').trim();
      positionCounts.set(pos, (positionCounts.get(pos) || 0) + 1);
    });
    const totalPositions = Array.from(positionCounts.values()).reduce(
      (sum, count) => sum + count,
      0,
    );
    const positionDistribution = Array.from(positionCounts.entries())
      .map(([position, count]) => ({
        position,
        count,
        percentage: totalPositions
          ? Math.round((count / totalPositions) * 1000) / 10
          : 0,
      }))
      .sort((a, b) => a.position.localeCompare(b.position));

    const projects = Array.isArray(projectsRes) ? projectsRes : [];
    const projectCountsMap: Record<string, number> = {};
    PROJECT_STATUSES.forEach(status => {
      projectCountsMap[status] = 0;
    });
    projects.forEach(project => {
      const key = project.status || 'Planning';
      projectCountsMap[key] = (projectCountsMap[key] || 0) + 1;
    });
    const projectStatusCounts = PROJECT_STATUSES.map(status => ({
      name: status,
      value: projectCountsMap[status] || 0,
      color: PROJECT_STATUS_COLORS[status] || '#64748B',
    }));

    const leaves = Array.isArray(leavesRes) ? leavesRes : [];
    const todayLeaveCount = leaves.filter(leave => {
      const leaveUser =
        leave.user && typeof leave.user === 'object' ? leave.user : null;
      return (
        leave.status === 'Approved' &&
        normalizeRole(leaveUser?.role) !== 'admin' &&
        toISTDateKey(leave.fromDate) <= todayKey &&
        toISTDateKey(leave.toDate) >= todayKey
      );
    }).length;

    const recentLeaves: AdminDashboardLeaveItem[] = leaves.map(leave => {
      const leaveUser =
        leave.user && typeof leave.user === 'object' ? leave.user : null;
      const status: AdminDashboardLeaveItem['status'] =
        leave.status === 'Approved' || leave.status === 'Rejected'
          ? leave.status
          : 'Pending';
      return {
        _id: String(leave._id),
        userName: leaveUser?.name || 'Employee',
        role: normalizeRole(leaveUser?.role),
        leaveType: leave.leaveType || 'Other',
        fromDate: toISTDateKey(leave.fromDate),
        toDate: toISTDateKey(leave.toDate),
        status,
      };
    });

    const attendanceRows = Array.isArray(attendanceRes) ? attendanceRes : [];
    const todaysPresent = attendanceRows.filter(row => {
      const rawStatus = row.status || '';
      const checkIn = extractCheck(row, 'checkIn');
      const checkOut = extractCheck(row, 'checkOut');
      const isOvertime =
        rawStatus === 'Over-time' ||
        (rawStatus === 'Holiday' && Boolean(checkIn || checkOut));
      return (
        PRESENT_STATUSES.has(rawStatus) || isOvertime || Boolean(checkIn)
      );
    }).length;

    const verifications = Array.isArray(verificationsRes) ? verificationsRes : [];
    const pendingProfiles = verifications.filter(
      item => !item.profileVerified,
    ).length;

    return {
      totalManagers: personnel.filter(u => normalizeRole(u.role) === 'manager')
        .length,
      totalTeamLeads: personnel.filter(
        u => normalizeRole(u.role) === 'team_lead',
      ).length,
      totalTechLeads: personnel.filter(
        u => normalizeRole(u.role) === 'tech_lead',
      ).length,
      totalBA: personnel.filter(
        u => normalizeRole(u.role) === 'employee' && u.position === 'BA',
      ).length,
      totalSalesExecutives: personnel.filter(
        u =>
          normalizeRole(u.role) === 'employee' &&
          u.position === 'Sales Executive',
      ).length,
      todaysPresent,
      todayLeaveCount,
      totalProjects: projects.length,
      pendingProfiles,
      positionDistribution,
      projectStatusCounts,
      recentLeaves,
    };
  };

/**
 * Fetches all system users for Admin Employee Management via `GET /api/admin/management/users`.
 */
export const getAdminManagedUsersApi = async (): Promise<
  AdminManagedUserDetails[]
> => {
  const users = await apiClient.get<BackendUser[]>('/admin/management/users');
  const list = Array.isArray(users) ? users : [];
  const userLookup = new Map<string, BackendUser>(
    list.map(u => [String(u._id), u]),
  );
  return list.map(u => mapBackendUser(u, userLookup));
};

/**
 * Fetches active reporting authorities via `GET /api/admin/management/reporting-authorities`.
 */
export const getAdminReportingAuthoritiesApi = async (): Promise<
  AdminReportingAuthorityOption[]
> => {
  const data = await apiClient.get<AdminReportingAuthorityOption[]>(
    '/admin/management/reporting-authorities',
  );
  return Array.isArray(data)
    ? data.map(item => ({
        _id: String(item._id),
        name: String(item.name || ''),
        role: String(item.role || ''),
        position: String(item.position || ''),
        department: item.department,
        isActive: item.isActive,
      }))
    : [];
};

/**
 * Fetches full user view via `GET /api/admin/users/:id/view`.
 */
export const getAdminUserFullViewApi = async (
  userId: string,
): Promise<AdminUserFullViewResponse> => {
  const data = await apiClient.get<{
    user: BackendUser;
    attendance?: unknown[];
    leaves?: unknown[];
    salaries?: unknown[];
  }>(`/admin/users/${encodeURIComponent(userId)}/view`);

  return {
    user: mapBackendUser(data.user),
    attendanceCount: Array.isArray(data.attendance) ? data.attendance.length : 0,
    leavesCount: Array.isArray(data.leaves) ? data.leaves.length : 0,
    salariesCount: Array.isArray(data.salaries) ? data.salaries.length : 0,
  };
};

const buildManagedUserPayload = (
  payload: AdminManagedUserFormInput,
  isEdit: boolean,
): Record<string, unknown> => {
  const role = payload.role;
  const isRoleFixedDept = role === 'admin' || role === 'manager' || role === 'hr';
  const fixedPosition =
    role === 'admin'
      ? 'Admin'
      : role === 'manager'
      ? 'Manager'
      : role === 'hr'
      ? 'HR'
      : payload.position.trim();

  const paymentStatus: 'Paid' | 'Unpaid' =
    payload.salaryPaymentStatus ||
    (payload.salary && payload.salary > 0 ? 'Paid' : 'Unpaid');

  const body: Record<string, unknown> = {
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone.trim(),
    address: payload.address?.trim() || '',
    role,
    department: isRoleFixedDept ? '' : payload.department.trim(),
    position: fixedPosition,
    salaryPaymentStatus: paymentStatus,
    pfEnabled: Boolean(payload.pfEnabled),
    leaveAllowance:
      payload.leaveAllowance !== undefined ? Number(payload.leaveAllowance) : 12,
    isActive: payload.isActive !== false,
    reportingManager: payload.reportingManagerId || null,
    administrativeReporting: payload.administrativeReportingId || null,
    technicalReporting: payload.technicalReportingId || null,
  };

  if (paymentStatus === 'Paid') {
    body.salary = Number(payload.salary ?? 0);
  }
  if (payload.dateOfBirth !== undefined) {
    body.dateOfBirth = payload.dateOfBirth.trim() || null;
  }
  if (payload.password?.trim()) {
    body.password = payload.password.trim();
  } else if (!isEdit) {
    body.password = '';
  }

  return body;
};

/**
 * Creates a system user via `POST /api/admin/management/users`.
 */
export const createAdminManagedUserApi = async (
  payload: AdminManagedUserFormInput,
): Promise<AdminManagedUserDetails> => {
  const body = buildManagedUserPayload(payload, false);
  const created = await apiClient.post<BackendUser>(
    '/admin/management/users',
    body,
  );
  return mapBackendUser(created);
};

/**
 * Updates a system user via `PUT /api/admin/management/users/:id`.
 */
export const updateAdminManagedUserApi = async (
  userId: string,
  payload: AdminManagedUserFormInput,
): Promise<AdminManagedUserDetails> => {
  const body = buildManagedUserPayload(payload, true);
  const updated = await apiClient.put<BackendUser>(
    `/admin/management/users/${encodeURIComponent(userId)}`,
    body,
  );
  return mapBackendUser(updated);
};

/**
 * Deletes a system user via `DELETE /api/admin/management/users/:id`.
 */
export const deleteAdminManagedUserApi = async (
  userId: string,
): Promise<void> => {
  await apiClient.delete(`/admin/management/users/${encodeURIComponent(userId)}`);
};

/**
 * Fetches daily organization attendance via `GET /api/admin/attendance/by-date?date=YYYY-MM-DD`
 * and enriches missing user fields (`employeeId`, `department`, `position`, `email`) from `/admin/management/users`.
 */
export const getAdminAttendanceByDateApi = async (
  dateStr?: string,
): Promise<AdminAttendanceRow[]> => {
  const targetDate = dateStr || getTodayISTKey();
  const [attendanceResult, usersResult] = await Promise.allSettled([
    apiClient.get<BackendAttendanceRow[]>('/admin/attendance/by-date', {
      query: { date: targetDate },
    }),
    apiClient.get<BackendUser[]>('/admin/management/users'),
  ]);

  if (attendanceResult.status === 'rejected') {
    throw attendanceResult.reason;
  }

  const usersList =
    usersResult.status === 'fulfilled' && Array.isArray(usersResult.value)
      ? usersResult.value
      : [];
  const userLookup = new Map<string, BackendUser>(
    usersList.map(u => [String(u._id), u]),
  );

  const rawRows = Array.isArray(attendanceResult.value)
    ? attendanceResult.value
    : [];

  return rawRows.map((row, idx) => {
    const uid = String(row.user?._id || `att-${idx}`);
    const fullUser = userLookup.get(uid);
    const checkIn = extractCheck(row, 'checkIn');
    const checkOut = extractCheck(row, 'checkOut');
    const role = normalizeRole(row.user?.role || fullUser?.role);

    return {
      _id: String(row._id || `${targetDate}-${uid}`),
      date: toISTDateKey(row.date) || targetDate,
      user: {
        _id: uid,
        name: row.user?.name || fullUser?.name || 'Employee',
        email: row.user?.email || fullUser?.email || '',
        role,
        position: fullUser?.position || row.user?.position || formatRoleLabel(role),
        department:
          fullUser?.department ||
          row.user?.department ||
          (role === 'manager' ? 'Management' : '—'),
        employeeId: fullUser?.employeeId || row.user?.employeeId || '—',
      },
      status: normalizeAttendanceStatus(row.status, checkIn),
      checkIn,
      checkOut,
      total_break_minutes: Number(row.total_break_minutes) || 0,
      total_working_minutes: Number(row.total_working_minutes) || 0,
    };
  });
};

/**
 * Fetches `GET /api/admin/attendance/presence-report?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`
 * and computes Admin presence report summaries and per-user breakdowns on the client.
 */
export const getAdminPresenceReportApi = async (
  startDate?: string,
  endDate?: string,
): Promise<AdminPresenceReportWithDetails> => {
  const start = startDate || getTodayISTKey();
  const end = endDate || start;
  const isSingleDay = start === end;

  const [reportResult, usersResult, rosterResult] = await Promise.allSettled([
    apiClient.get<BackendPresenceRow[]>('/admin/attendance/presence-report', {
      query: { startDate: start, endDate: end },
    }),
    apiClient.get<BackendUser[]>('/admin/management/users'),
    isSingleDay
      ? getAdminAttendanceByDateApi(start)
      : Promise.resolve<AdminAttendanceRow[]>([]),
  ]);

  if (reportResult.status === 'rejected') {
    throw reportResult.reason;
  }

  const usersList =
    usersResult.status === 'fulfilled' && Array.isArray(usersResult.value)
      ? usersResult.value
      : [];
  const userLookup = new Map<string, BackendUser>(
    usersList.map(u => [String(u._id), u]),
  );

  const rosterRows =
    rosterResult.status === 'fulfilled' && Array.isArray(rosterResult.value)
      ? rosterResult.value
      : [];
  const rosterByUserId = new Map<string, AdminAttendanceRow>(
    rosterRows.map(r => [r.user._id, r]),
  );

  const rawReport = Array.isArray(reportResult.value) ? reportResult.value : [];

  let totalRequiredMinutes = 0;
  let totalCompletedMinutes = 0;
  let totalMissedMinutes = 0;
  let totalSalaryDeduction = 0;
  let presentCount = 0;
  let lateCount = 0;
  let leaveCount = 0;
  let absentCount = 0;

  const roleStats = new Map<
    string,
    { roleLabel: string; total: number; present: number; leave: number; absent: number }
  >();
  ROLE_ORDER.forEach(roleKey => {
    const label = formatRoleLabel(roleKey);
    roleStats.set(roleKey, {
      roleLabel: label,
      total: 0,
      present: 0,
      leave: 0,
      absent: 0,
    });
  });

  const deptStats = new Map<
    string,
    { department: string; total: number; present: number; leave: number; absent: number }
  >();

  const employeeBreakdown: AdminPresenceUserBreakdown[] = rawReport.map(item => {
    const uid = String(item.user?._id || '');
    const fullUser = userLookup.get(uid);
    const role = normalizeRole(item.user?.role || fullUser?.role);
    const department =
      fullUser?.department || (role === 'manager' ? 'Management' : 'Unassigned');

    const reqMin = Number(item.totalRequiredMinutes) || 0;
    const compMin = Number(item.totalCompletedMinutes) || 0;
    const missMin = Number(item.totalMissedMinutes) || 0;
    const absMin = Number(item.totalAbsentMinutes) || 0;
    const deductionNum = Number(item.salaryDeduction) || 0;

    totalRequiredMinutes += reqMin;
    totalCompletedMinutes += compMin;
    totalMissedMinutes += missMin;
    totalSalaryDeduction += deductionNum;

    const singleRoster = isSingleDay ? rosterByUserId.get(uid) : undefined;
    let isPresent = compMin > 0;
    let isLate = false;
    let isLeave = false;
    let isAbsent = reqMin > 0 && absMin >= reqMin;

    if (singleRoster) {
      isPresent =
        singleRoster.status === 'Present' ||
        singleRoster.status === 'Late' ||
        singleRoster.status === 'Early Checkout' ||
        singleRoster.status === 'Half Day';
      isLate = singleRoster.status === 'Late';
      isLeave = singleRoster.status === 'Leave';
      isAbsent = singleRoster.status === 'Absent';
    } else if (!isSingleDay && !isPresent && !isAbsent) {
      isLeave = missMin === 0 && compMin === reqMin;
    }

    if (isPresent) presentCount += 1;
    if (isLate) lateCount += 1;
    if (isLeave) leaveCount += 1;
    if (isAbsent) absentCount += 1;

    const roleBucket = roleStats.get(role) || {
      roleLabel: formatRoleLabel(role),
      total: 0,
      present: 0,
      leave: 0,
      absent: 0,
    };
    roleBucket.total += 1;
    if (isPresent) roleBucket.present += 1;
    if (isLeave) roleBucket.leave += 1;
    if (isAbsent) roleBucket.absent += 1;
    roleStats.set(role, roleBucket);

    const deptBucket = deptStats.get(department) || {
      department,
      total: 0,
      present: 0,
      leave: 0,
      absent: 0,
    };
    deptBucket.total += 1;
    if (isPresent) deptBucket.present += 1;
    if (isLeave) deptBucket.leave += 1;
    if (isAbsent) deptBucket.absent += 1;
    deptStats.set(department, deptBucket);

    return {
      _id: uid,
      name: item.user?.name || fullUser?.name || 'Employee',
      roleLabel: formatRoleLabel(role),
      department,
      completedMinutes: compMin,
      requiredMinutes: reqMin,
      missedMinutes: missMin,
      absentMinutes: absMin,
      salaryDeduction: deductionNum.toFixed(2),
      daysCount: Number(item.daysCount) || 1,
    };
  });

  const totalHeadcount = rawReport.length;
  const attendanceRatePct =
    totalRequiredMinutes > 0
      ? Math.round((totalCompletedMinutes / totalRequiredMinutes) * 1000) / 10
      : totalHeadcount > 0
      ? Math.round((presentCount / totalHeadcount) * 100)
      : 0;

  return {
    date: isSingleDay ? start : `${start} to ${end}`,
    startDate: start,
    endDate: end,
    totalHeadcount,
    presentCount,
    lateCount,
    leaveCount,
    absentCount,
    attendanceRatePct,
    totalRequiredMinutes,
    totalCompletedMinutes,
    totalMissedMinutes,
    totalSalaryDeduction: Math.round(totalSalaryDeduction * 100) / 100,
    byRole: Array.from(roleStats.values()),
    byDepartment: Array.from(deptStats.values()),
    employeeBreakdown,
  };
};

// ---------------- Admin Batch 2: Holiday Calendar ----------------

interface BackendHoliday {
  _id?: string;
  date: string;
  description?: string;
  type?: 'CUSTOM' | 'WEEKEND';
}

const mapBackendHoliday = (h: BackendHoliday): AdminHoliday => {
  const dateKey = toISTDateKey(h.date) || String(h.date || '').slice(0, 10);
  const type: 'CUSTOM' | 'WEEKEND' = h.type === 'WEEKEND' ? 'WEEKEND' : 'CUSTOM';
  return {
    _id: h._id ? String(h._id) : `weekend-${dateKey}`,
    date: dateKey,
    description: String(h.description || (type === 'WEEKEND' ? 'Weekend Off' : '')),
    type,
  };
};

/**
 * Fetches holidays for a monthly or yearly window via `GET /api/admin/holidays?start=...&end=...`.
 */
export const getAdminHolidaysApi = async (
  year: number,
  month?: number,
): Promise<AdminHoliday[]> => {
  const pad = (n: number) => String(n).padStart(2, '0');
  let start: string;
  let end: string;

  if (typeof month === 'number') {
    const lastDay = new Date(year, month + 1, 0).getDate();
    start = `${year}-${pad(month + 1)}-01`;
    end = `${year}-${pad(month + 1)}-${pad(lastDay)}`;
  } else {
    start = `${year}-01-01`;
    end = `${year}-12-31`;
  }

  const data = await apiClient.get<BackendHoliday[]>('/admin/holidays', {
    query: { start, end },
  });
  return Array.isArray(data) ? data.map(mapBackendHoliday) : [];
};

/**
 * Creates a custom holiday via `POST /api/admin/holidays`.
 */
export const createAdminHolidayApi = async (
  date: string,
  description: string,
): Promise<AdminHoliday> => {
  const created = await apiClient.post<BackendHoliday>('/admin/holidays', {
    date,
    description: description.trim(),
  });
  return mapBackendHoliday(created);
};

/**
 * Deletes a custom holiday via `DELETE /api/admin/holidays/:id`.
 * Never deletes WEEKEND holidays.
 */
export const deleteAdminHolidayApi = async (
  holiday: AdminHoliday,
): Promise<void> => {
  if (holiday.type === 'WEEKEND') {
    throw new Error('Weekend holidays cannot be removed');
  }
  await apiClient.delete(`/admin/holidays/${encodeURIComponent(holiday._id)}`);
};

// ---------------- Admin Batch 2: Leave Management ----------------

interface BackendLeaveRecord {
  _id: string;
  user?: BackendUserRef | string | null;
  leaveType?: string;
  reason?: string;
  fromDate?: string;
  toDate?: string;
  totalDays?: number;
  halfDay?: boolean;
  halfDayType?: 'first_half' | 'second_half' | null;
  status?: string;
  approvalRemarks?: string;
  appliedAt?: string;
}

const calcInclusiveDays = (fromStr: string, toStr: string): number => {
  if (!fromStr || !toStr) return 0;
  const from = new Date(`${fromStr}T00:00:00Z`);
  const to = new Date(`${toStr}T00:00:00Z`);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
    return 0;
  }
  return Math.floor((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
};

const mapBackendLeave = (
  leave: BackendLeaveRecord,
  userLookup?: Map<string, BackendUser>,
): AdminLeaveRecord => {
  const userObj =
    leave.user && typeof leave.user === 'object' ? leave.user : null;
  const uid = userObj?._id
    ? String(userObj._id)
    : typeof leave.user === 'string'
    ? leave.user
    : '';
  const fullUser = uid ? userLookup?.get(uid) : undefined;
  const role = normalizeRole(userObj?.role || fullUser?.role);
  const fromDate = toISTDateKey(leave.fromDate);
  const toDate = toISTDateKey(leave.toDate);
  const halfDay = Boolean(leave.halfDay);
  const totalDays =
    typeof leave.totalDays === 'number'
      ? leave.totalDays
      : halfDay
      ? 0.5
      : calcInclusiveDays(fromDate, toDate);
  const status: AdminLeaveRecord['status'] =
    leave.status === 'Approved' || leave.status === 'Rejected'
      ? leave.status
      : 'Pending';
  const leaveType: AdminLeaveRecord['leaveType'] =
    leave.leaveType === 'Casual' ||
    leave.leaveType === 'Sick' ||
    leave.leaveType === 'Paid' ||
    leave.leaveType === 'Other'
      ? leave.leaveType
      : 'Other';

  return {
    _id: String(leave._id),
    userId: uid,
    userName: userObj?.name || fullUser?.name || 'Employee',
    role,
    position: fullUser?.position || userObj?.position || formatRoleLabel(role),
    department:
      fullUser?.department ||
      userObj?.department ||
      (role === 'manager' ? 'Management' : '—'),
    leaveType,
    reason: String(leave.reason || ''),
    fromDate,
    toDate,
    totalDays,
    halfDay,
    status,
    approvalRemarks: String(leave.approvalRemarks || ''),
    appliedAt: leave.appliedAt ? String(leave.appliedAt) : new Date().toISOString(),
  };
};

/**
 * Fetches all organization leaves via `GET /api/admin/leave/all` and enriches
 * missing user department/position fields from `/admin/management/users`.
 */
export const getAdminLeavesApi = async (): Promise<AdminLeaveRecord[]> => {
  const [leavesResult, usersResult] = await Promise.allSettled([
    apiClient.get<BackendLeaveRecord[]>('/admin/leave/all'),
    apiClient.get<BackendUser[]>('/admin/management/users'),
  ]);

  if (leavesResult.status === 'rejected') {
    throw leavesResult.reason;
  }

  const usersList =
    usersResult.status === 'fulfilled' && Array.isArray(usersResult.value)
      ? usersResult.value
      : [];
  const userLookup = new Map<string, BackendUser>(
    usersList.map(u => [String(u._id), u]),
  );

  const leaves = Array.isArray(leavesResult.value) ? leavesResult.value : [];
  return leaves.map(l => mapBackendLeave(l, userLookup));
};

/**
 * Approves a pending leave request via `PATCH /api/admin/leave/:id/approve`.
 */
export const approveAdminLeaveApi = async (
  leaveId: string,
  remarks = '',
): Promise<AdminLeaveRecord> => {
  const res = await apiClient.patch<{ leave?: BackendLeaveRecord } | BackendLeaveRecord>(
    `/admin/leave/${encodeURIComponent(leaveId)}/approve`,
    { remarks },
  );
  const leaveDoc =
    res && typeof res === 'object' && 'leave' in res && res.leave
      ? res.leave
      : (res as BackendLeaveRecord);
  return mapBackendLeave(leaveDoc);
};

/**
 * Rejects a pending leave request via `PATCH /api/admin/leave/:id/reject`.
 */
export const rejectAdminLeaveApi = async (
  leaveId: string,
  remarks = '',
): Promise<AdminLeaveRecord> => {
  const res = await apiClient.patch<{ leave?: BackendLeaveRecord } | BackendLeaveRecord>(
    `/admin/leave/${encodeURIComponent(leaveId)}/reject`,
    { remarks },
  );
  const leaveDoc =
    res && typeof res === 'object' && 'leave' in res && res.leave
      ? res.leave
      : (res as BackendLeaveRecord);
  return mapBackendLeave(leaveDoc);
};

/**
 * Fetches a user's leave allowance via `GET /api/admin/users/:id/leave-info`.
 */
export const getAdminUserLeaveAllowanceApi = async (
  userId: string,
): Promise<number> => {
  const res = await apiClient.get<{ leaveAllowance?: number }>(
    `/admin/users/${encodeURIComponent(userId)}/leave-info`,
  );
  return Number(res?.leaveAllowance ?? 12);
};

/**
 * Updates a user's leave allowance via `PUT /api/admin/users/:id/leave-allowance`.
 */
export const updateAdminUserLeaveAllowanceApi = async (
  userId: string,
  leaveAllowance: number,
): Promise<number> => {
  if (!Number.isFinite(leaveAllowance) || leaveAllowance < 0) {
    throw new Error('Leave allowance must be a non-negative number');
  }
  const res = await apiClient.put<{
    user?: { leaveAllowance?: number };
    leaveAllowance?: number;
  }>(`/admin/users/${encodeURIComponent(userId)}/leave-allowance`, {
    leaveAllowance,
  });
  return Number(res?.user?.leaveAllowance ?? res?.leaveAllowance ?? leaveAllowance);
};

// ---------------- Admin Batch 2: Teams (Read-Only) ----------------

interface BackendTeamRecord {
  _id: string;
  name?: string;
  leader?: BackendUserRef | string | null;
  members?: Array<BackendUserRef | string>;
  projects?: Array<{ _id?: string; name?: string } | string>;
}

/**
 * Fetches all teams (read-only for Admin) via `GET /api/admin/teams`.
 */
export const getAdminTeamsApi = async (): Promise<AdminTeamRecord[]> => {
  const data = await apiClient.get<BackendTeamRecord[]>('/admin/teams');
  const teams = Array.isArray(data) ? data : [];
  return teams.map(team => {
    const leaderObj =
      team.leader && typeof team.leader === 'object' ? team.leader : null;
    const leaderRole = normalizeRole(leaderObj?.role);
    const members = (Array.isArray(team.members) ? team.members : [])
      .filter(Boolean)
      .map(member => {
        if (typeof member === 'string') {
          return { _id: member, name: 'Member', position: '' };
        }
        return {
          _id: String(member._id || ''),
          name: String(member.name || 'Member'),
          position: String(member.position || formatRoleLabel(member.role || 'employee')),
        };
      });
    const projects = (Array.isArray(team.projects) ? team.projects : [])
      .filter(Boolean)
      .map(proj => (typeof proj === 'string' ? proj : String(proj.name || 'Project')));

    return {
      _id: String(team._id),
      name: String(team.name || 'Team'),
      leadName: leaderObj?.name || 'Unassigned',
      leadRole: formatRoleLabel(leaderRole),
      department: leaderObj?.department || '—',
      description: '',
      members,
      projects,
    };
  });
};

// ---------------- Admin Batch 2: Projects (Read-Only) ----------------

interface BackendProjectFull {
  _id: string;
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  completion?: number;
  assignedTeams?: Array<
    | {
        _id?: string;
        name?: string;
        leader?: BackendUserRef | string | null;
      }
    | string
  >;
}

/**
 * Fetches all projects (read-only for Admin) via `GET /api/admin/projects`,
 * enriching lead names from `GET /api/admin/teams` where needed.
 */
export const getAdminProjectsApi = async (): Promise<AdminProjectRecord[]> => {
  const [projectsResult, teamsResult] = await Promise.allSettled([
    apiClient.get<BackendProjectFull[]>('/admin/projects'),
    apiClient.get<BackendTeamRecord[]>('/admin/teams'),
  ]);

  if (projectsResult.status === 'rejected') {
    throw projectsResult.reason;
  }

  const teamLeadByTeamId = new Map<string, string>();
  const teamNameByTeamId = new Map<string, string>();
  if (teamsResult.status === 'fulfilled' && Array.isArray(teamsResult.value)) {
    teamsResult.value.forEach(t => {
      const tid = String(t._id || '');
      if (t.name) teamNameByTeamId.set(tid, t.name);
      if (t.leader && typeof t.leader === 'object' && t.leader.name) {
        teamLeadByTeamId.set(tid, t.leader.name);
      }
    });
  }

  const projects = Array.isArray(projectsResult.value)
    ? projectsResult.value
    : [];

  return projects.map(proj => {
    const firstTeamRaw = Array.isArray(proj.assignedTeams)
      ? proj.assignedTeams[0]
      : undefined;
    const firstTeamId =
      firstTeamRaw && typeof firstTeamRaw === 'object'
        ? String(firstTeamRaw._id || '')
        : typeof firstTeamRaw === 'string'
        ? firstTeamRaw
        : '';
    const firstTeamName =
      firstTeamRaw && typeof firstTeamRaw === 'object' && firstTeamRaw.name
        ? firstTeamRaw.name
        : teamNameByTeamId.get(firstTeamId) || 'Unassigned';
    const firstTeamLeaderName =
      firstTeamRaw &&
      typeof firstTeamRaw === 'object' &&
      firstTeamRaw.leader &&
      typeof firstTeamRaw.leader === 'object' &&
      firstTeamRaw.leader.name
        ? firstTeamRaw.leader.name
        : teamLeadByTeamId.get(firstTeamId) || '—';

    const validStatus: AdminProjectRecord['status'] =
      proj.status === 'Completed' ||
      proj.status === 'In Progress' ||
      proj.status === 'Planning' ||
      proj.status === 'To Do' ||
      proj.status === 'On Hold' ||
      proj.status === 'Cancelled'
        ? proj.status
        : 'Planning';

    return {
      _id: String(proj._id),
      name: String(proj.name || 'Project'),
      description: String(proj.description || ''),
      status: validStatus,
      progress: Math.max(0, Math.min(100, Math.round(Number(proj.completion) || 0))),
      teamName: firstTeamName,
      leadName: firstTeamLeaderName,
      startDate: toISTDateKey(proj.startDate) || '—',
      endDate: toISTDateKey(proj.endDate) || '—',
    };
  });
};

// ---------------- Admin Batch 3: Tasks (Read-Only) ----------------

interface BackendTaskRecord {
  _id: string;
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  deadline?: string;
  assignedAt?: string;
  assignedTo?: BackendUserRef | string | null;
  assignedBy?: BackendUserRef | string | null;
  project?: { _id?: string; name?: string } | string | null;
}

/**
 * Fetches all tasks (read-only for Admin) via `GET /api/admin/all-tasks`.
 */
export const getAdminTasksApi = async (
  status?: string,
  search?: string,
): Promise<AdminTaskRecord[]> => {
  const params = new URLSearchParams();
  if (status && status !== 'All') {
    params.set('status', status);
  }
  if (search && search.trim()) {
    params.set('search', search.trim());
  }
  const qs = params.toString();
  const data = await apiClient.get<BackendTaskRecord[]>(
    qs ? `/admin/all-tasks?${qs}` : '/admin/all-tasks',
  );
  const tasks = Array.isArray(data) ? data : [];
  const nowMs = Date.now();

  return tasks.map(task => {
    const validStatus: AdminTaskRecord['status'] =
      task.status === 'Pending' ||
      task.status === 'In Progress' ||
      task.status === 'R&D' ||
      task.status === 'Development' ||
      task.status === 'Under Testing' ||
      task.status === 'Completed' ||
      task.status === 'Delayed'
        ? task.status
        : 'Pending';

    const priority: AdminTaskRecord['priority'] =
      task.priority === 'High' || task.priority === 'Low'
        ? task.priority
        : 'Medium';

    const dueDate = toISTDateKey(task.deadline) || '—';
    const deadlineMs = task.deadline ? new Date(task.deadline).getTime() : NaN;
    const isDelayed =
      validStatus === 'Delayed' ||
      (validStatus !== 'Completed' &&
        Number.isFinite(deadlineMs) &&
        deadlineMs < nowMs);

    const assignedToName =
      task.assignedTo && typeof task.assignedTo === 'object'
        ? String(task.assignedTo.name || 'Unassigned')
        : 'Unassigned';
    const assignedByName =
      task.assignedBy && typeof task.assignedBy === 'object'
        ? String(task.assignedBy.name || 'Leader')
        : 'Leader';
    const projectName =
      task.project && typeof task.project === 'object'
        ? String(task.project.name || 'Unassigned')
        : 'Unassigned';

    const rawDesc = String(task.description || '').trim();
    const title =
      String(task.title || '').trim() ||
      (rawDesc.length > 60 ? `${rawDesc.slice(0, 57)}...` : rawDesc) ||
      'Task';

    return {
      _id: String(task._id),
      title,
      description: rawDesc,
      projectName,
      assigneeName: assignedToName,
      assignedBy: assignedByName,
      status: validStatus,
      priority,
      dueDate,
      isDelayed,
    };
  });
};

// ---------------- Admin Batch 3: Work Activity Logs (Read-Only) ----------------

interface BackendWorkLogEntry {
  _id: string;
  timeSlot?: string;
  activity?: string;
  project?: { _id?: string; name?: string } | string | null;
  task?: {
    _id?: string;
    description?: string;
    status?: string;
    project?: { _id?: string; name?: string } | string;
  } | null;
  linkUrl?: string;
  attachmentUrl?: string;
  attachments?: Array<string | { url?: string }>;
  status?: string;
  createdAt?: string;
}

interface BackendWorkLogDoc {
  _id: string;
  date?: string;
  user?: BackendUserRef | null;
  entries?: BackendWorkLogEntry[];
}

/**
 * Fetches organization-wide daily work logs (read-only for Admin) via
 * `GET /api/admin/work-logs`.
 */
export const getAdminWorkLogsApi = async (
  dateStr?: string,
  userId?: string,
): Promise<HRWorkLogRecord[]> => {
  const params = new URLSearchParams();
  if (dateStr) {
    params.set('date', dateStr);
  }
  if (userId && userId !== 'All') {
    params.set('userId', userId);
  }
  const qs = params.toString();
  const data = await apiClient.get<BackendWorkLogDoc[]>(
    qs ? `/admin/work-logs?${qs}` : '/admin/work-logs',
  );
  const logs = Array.isArray(data) ? data : [];

  return logs.map(doc => {
    const userObj = doc.user && typeof doc.user === 'object' ? doc.user : {};
    const entries: WorkLogEntry[] = (
      Array.isArray(doc.entries) ? doc.entries : []
    ).map(entry => {
      const validStatus: WorkLogStatus =
        entry.status === 'Completed' ||
        entry.status === 'On Hold' ||
        entry.status === 'Error'
          ? entry.status
          : 'In Progress';
      const attachments = Array.isArray(entry.attachments)
        ? entry.attachments
            .map(item => (typeof item === 'string' ? item : item?.url || ''))
            .filter(Boolean)
        : undefined;
      const projectObj =
        entry.project && typeof entry.project === 'object'
          ? {
              _id: String(entry.project._id || ''),
              name: String(entry.project.name || 'Project'),
            }
          : undefined;
      const taskProject: NonNullable<WorkLogEntry['task']>['project'] =
        entry.task?.project && typeof entry.task.project === 'object'
          ? {
              _id: String(entry.task.project._id || ''),
              name: String(entry.task.project.name || 'Project'),
            }
          : typeof entry.task?.project === 'string'
          ? entry.task.project
          : undefined;
      const taskObj =
        entry.task && typeof entry.task === 'object'
          ? {
              _id: String(entry.task._id || ''),
              description: String(entry.task.description || ''),
              status: entry.task.status,
              project: taskProject,
            }
          : undefined;

      return {
        _id: String(entry._id),
        timeSlot: String(entry.timeSlot || ''),
        activity: String(entry.activity || ''),
        project: projectObj,
        task: taskObj,
        linkUrl: entry.linkUrl || undefined,
        attachmentUrl: entry.attachmentUrl || undefined,
        attachments,
        status: validStatus,
        createdAt: entry.createdAt
          ? String(entry.createdAt)
          : new Date().toISOString(),
      };
    });

    return {
      _id: String(doc._id),
      date: String(doc.date || dateStr || ''),
      user: {
        _id: String(userObj._id || ''),
        name: String(userObj.name || 'Employee'),
        role: formatRoleLabel(normalizeRole(userObj.role)),
        position: String(
          userObj.position || formatRoleLabel(normalizeRole(userObj.role)),
        ),
        department: String(userObj.department || '—'),
        employeeId: String(userObj.employeeId || '—'),
      },
      entries,
    };
  });
};

/**
 * Fetches active personnel list for the Work Activity Logs employee filter.
 */
export const getAdminWorkLogUsersApi = async (): Promise<
  Array<{ _id: string; name: string }>
> => {
  const users = await getAdminManagedUsersApi();
  return users.map(u => ({ _id: u._id, name: u.name }));
};

// ---------------- Admin Batch 3: Hiring & Vacancies (Read-Only) ----------------

interface BackendVacancyRecord {
  _id: string;
  jobRole?: string;
  positionTitle?: string;
  department?: string;
  requiredSkills?: string | string[];
  experienceRequired?: string;
  employmentType?: string;
  numberOfEmployeesRequired?: number;
  priorityLevel?: string;
  salaryRange?: string;
  jobDescription?: string;
  lastDateToApply?: string;
  status?: string;
}

/**
 * Fetches all vacancies (read-only for Admin) via `GET /api/vacancies`.
 */
export const getAdminVacanciesApi = async (): Promise<AdminVacancyRecord[]> => {
  const data = await apiClient.get<BackendVacancyRecord[]>('/vacancies');
  const vacancies = Array.isArray(data) ? data : [];

  return vacancies.map(v => {
    const employmentType: AdminVacancyRecord['employmentType'] =
      v.employmentType === 'Intern' || v.employmentType === 'Contract'
        ? v.employmentType
        : 'Full-Time';
    const priorityLevel: AdminVacancyRecord['priorityLevel'] =
      v.priorityLevel === 'High' || v.priorityLevel === 'Low'
        ? v.priorityLevel
        : 'Medium';
    const status: AdminVacancyRecord['status'] =
      v.status === 'Closed' ? 'Closed' : 'Active';
    const skills = Array.isArray(v.requiredSkills)
      ? v.requiredSkills.join(', ')
      : String(v.requiredSkills || '');

    return {
      _id: String(v._id),
      jobRole: String(v.jobRole || ''),
      positionTitle: String(v.positionTitle || v.jobRole || 'Vacancy'),
      department: String(v.department || 'General'),
      requiredSkills: skills,
      experienceRequired: String(v.experienceRequired || '—'),
      employmentType,
      numberOfEmployeesRequired: Number(v.numberOfEmployeesRequired) || 1,
      priorityLevel,
      salaryRange: String(v.salaryRange || '—'),
      jobDescription: String(v.jobDescription || ''),
      lastDateToApply: toISTDateKey(v.lastDateToApply) || '—',
      status,
    };
  });
};

// ---------------- Admin Batch 3: Profile Verification ----------------

interface BackendVerificationDoc {
  path?: string;
  verified?: boolean;
  uploadedAt?: string;
  rejectionReason?: string;
}

interface BackendVerificationUser {
  _id: string;
  name?: string;
  email?: string;
  role?: string;
  position?: string;
  department?: string;
  employeeId?: string;
  dateOfJoining?: string;
  createdAt?: string;
  profileVerified?: boolean;
  documents?: Partial<Record<HRDocumentKey, BackendVerificationDoc>>;
}

const mapVerificationRole = (
  rawRole?: string,
  rawPosition?: string,
): HRVerificationUser['role'] => {
  const norm = String(rawRole || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const pos = String(rawPosition || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  if (norm === 'tech_lead') return 'tech_lead';
  if (norm === 'team_lead') return 'team_lead';
  if (norm === 'leader') {
    return pos === 'tech_lead' ? 'tech_lead' : 'team_lead';
  }
  if (norm === 'hr') return 'hr';
  return 'employee';
};

const mapVerificationDocs = (
  rawDocs?: Partial<Record<HRDocumentKey, BackendVerificationDoc>>,
): Record<HRDocumentKey, HRVerificationDoc> => {
  const keys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
  const out = {} as Record<HRDocumentKey, HRVerificationDoc>;
  keys.forEach(key => {
    const doc = rawDocs?.[key];
    out[key] = {
      path: doc?.path || undefined,
      verified: Boolean(doc?.verified),
      rejectionReason: doc?.rejectionReason || undefined,
    };
  });
  return out;
};

const mapBackendVerificationUser = (
  u: BackendVerificationUser,
): HRVerificationUser => {
  const role = mapVerificationRole(u.role, u.position);
  return {
    _id: String(u._id),
    name: String(u.name || 'Employee'),
    email: String(u.email || ''),
    role,
    position: String(u.position || formatRoleLabel(role)),
    department: String(u.department || '—'),
    employeeId: String(u.employeeId || '—'),
    joinedDate: toISTDateKey(u.dateOfJoining || u.createdAt) || '—',
    profileVerified: Boolean(u.profileVerified),
    documents: mapVerificationDocs(u.documents),
  };
};

/**
 * Fetches users with uploaded documents for Admin Profile Verification via
 * `GET /api/admin/verification/employees`.
 */
export const getAdminVerificationUsersApi = async (): Promise<
  HRVerificationUser[]
> => {
  const data = await apiClient.get<BackendVerificationUser[]>(
    '/admin/verification/employees',
  );
  const users = Array.isArray(data) ? data : [];
  return users.map(mapBackendVerificationUser);
};

/**
 * Verifies, unverifies, or rejects a user's document via
 * `PATCH /api/admin/verification/:userId/document/:documentType`.
 */
export const verifyAdminUserDocumentApi = async (
  userId: string,
  docKey: HRDocumentKey,
  verified: boolean,
  rejectionReason = '',
): Promise<HRVerificationUser> => {
  const res = await apiClient.patch<{
    message?: string;
    user?: BackendVerificationUser;
  }>(
    `/admin/verification/${encodeURIComponent(userId)}/document/${encodeURIComponent(docKey)}`,
    { verified, rejectionReason },
  );
  if (!res?.user) {
    throw new Error('Invalid verification response from server');
  }
  return mapBackendVerificationUser(res.user);
};

// ---------------- Admin Batch 4: Salary Management ----------------

interface BackendSalaryRecord {
  _id: string;
  user?: BackendUserRef | string | null;
  baseSalary?: number;
  bonus?: number;
  totalCredited?: number;
  month?: string;
  year?: number;
  creditedOn?: string;
  paymentDate?: string;
  isCredited?: boolean;
  presentDays?: number;
  absentDays?: number;
}

interface BackendSalaryCalcResponse {
  presentDays?: number;
  absentDays?: number;
  calculatedSalary?: number;
  daysInMonth?: number;
}

const MONTH_NAMES_LOWER = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];

const getCurrentISTMonthYear = () => {
  const today = getTodayISTKey();
  const [yStr, mStr] = today.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  return {
    month: MONTH_NAMES_LOWER[monthIdx],
    year,
  };
};

const extractUserIdFromSalaryKey = (salaryIdOrUserId: string) =>
  salaryIdOrUserId.startsWith('sal-')
    ? salaryIdOrUserId.slice(4)
    : salaryIdOrUserId;

/**
 * Fetches salary eligibility and current-month credit status via
 * `GET /api/admin/management/users` and `GET /api/admin/salary`.
 */
export const getAdminSalariesApi = async (): Promise<HRSalaryRecord[]> => {
  const [users, history] = await Promise.all([
    getAdminManagedUsersApi(),
    apiClient.get<BackendSalaryRecord[]>('/admin/salary'),
  ]);
  const { month, year } = getCurrentISTMonthYear();
  const historyList = Array.isArray(history) ? history : [];

  const historyByUserId = new Map<string, BackendSalaryRecord>();
  historyList.forEach(item => {
    const uid =
      item.user && typeof item.user === 'object'
        ? String(item.user._id || '')
        : typeof item.user === 'string'
        ? item.user
        : '';
    if (!uid) return;
    if (
      String(item.month || '').toLowerCase() === month &&
      Number(item.year) === year
    ) {
      historyByUserId.set(uid, item);
    }
  });

  return users
    .filter(u => u.role !== 'admin')
    .map(u => {
      const credited = historyByUserId.get(u._id);
      const presentDays = credited ? Number(credited.presentDays) || 0 : 0;
      const absentDays = credited ? Number(credited.absentDays) || 0 : 0;
      const bonusAmount = credited ? Number(credited.bonus) || 0 : 0;
      return {
        _id: credited?._id ? String(credited._id) : `sal-${u._id}`,
        userId: u._id,
        name: u.name,
        email: u.email,
        employeeId: u.employeeId,
        position: u.position,
        department: u.department,
        annualCtc: u.salary,
        salaryPaymentStatus: u.salaryPaymentStatus,
        pfEnabled: u.pfEnabled,
        presentDays,
        absentDays,
        bonusAmount,
        month,
        year,
        isCredited: Boolean(credited?.isCredited),
        creditedOn: credited?.creditedOn
          ? toISTDateKey(credited.creditedOn)
          : undefined,
        calc: calculateHRPayslipData(
          u.salary,
          presentDays,
          absentDays,
          month,
          year,
          u.pfEnabled,
          bonusAmount,
        ),
      };
    });
};

/**
 * Computes authoritative attendance-based salary metrics via
 * `POST /api/admin/salary/calculate` and returns an updated `HRSalaryRecord`.
 */
export const calculateAdminSalaryApi = async (
  salaryId: string,
  payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
): Promise<HRSalaryRecord> => {
  const all = await getAdminSalariesApi();
  const target = all.find(
    r => r._id === salaryId || r.userId === extractUserIdFromSalaryKey(salaryId),
  );
  if (!target) {
    throw new Error('Salary record not found');
  }
  const serverCalc = await apiClient.post<BackendSalaryCalcResponse>(
    '/admin/salary/calculate',
    {
      userId: target.userId,
      month: target.month,
      year: target.year,
    },
  );
  const presentDays =
    typeof serverCalc?.presentDays === 'number'
      ? serverCalc.presentDays
      : target.presentDays;
  const absentDays =
    typeof payload.absentDays === 'number' && payload.absentDays >= 0
      ? payload.absentDays
      : typeof serverCalc?.absentDays === 'number'
      ? serverCalc.absentDays
      : target.absentDays;

  return {
    ...target,
    presentDays,
    absentDays,
    bonusAmount: payload.bonusAmount,
    pfEnabled: payload.pfEnabled,
    calc: calculateHRPayslipData(
      target.annualCtc,
      presentDays,
      absentDays,
      target.month,
      target.year,
      payload.pfEnabled,
      payload.bonusAmount,
    ),
  };
};

/**
 * Credits salary for the current month via `POST /api/admin/salary/credit`.
 */
export const creditAdminSalaryApi = async (
  salaryId: string,
  bonus = 0,
): Promise<HRSalaryRecord> => {
  const all = await getAdminSalariesApi();
  const target = all.find(
    r => r._id === salaryId || r.userId === extractUserIdFromSalaryKey(salaryId),
  );
  if (!target) {
    throw new Error('Salary record not found');
  }
  const res = await apiClient.post<BackendSalaryRecord>('/admin/salary/credit', {
    userId: target.userId,
    bonus,
    month: target.month,
    year: target.year,
  });
  const presentDays =
    typeof res?.presentDays === 'number' ? res.presentDays : target.presentDays;
  const absentDays =
    typeof res?.absentDays === 'number' ? res.absentDays : target.absentDays;
  const bonusAmount = typeof res?.bonus === 'number' ? res.bonus : bonus;

  return {
    ...target,
    _id: res?._id ? String(res._id) : target._id,
    presentDays,
    absentDays,
    bonusAmount,
    isCredited: true,
    creditedOn: res?.creditedOn ? toISTDateKey(res.creditedOn) : getTodayISTKey(),
    calc: calculateHRPayslipData(
      target.annualCtc,
      presentDays,
      absentDays,
      target.month,
      target.year,
      target.pfEnabled,
      bonusAmount,
    ),
  };
};

// ---------------- Admin Batch 4: Generate Letter ----------------

/**
 * Fetches recipients for Generate Letter via `GET /api/admin/management/users`.
 */
export const getAdminLetterUsersApi = async (): Promise<
  Array<{ _id: string; name: string; email: string; salary: number }>
> => {
  const users = await getAdminManagedUsersApi();
  return users.map(u => ({
    _id: u._id,
    name: u.name,
    email: u.email,
    salary: u.salary,
  }));
};

/**
 * The backend does not expose a sent-letters history endpoint; returns an empty
 * array rather than fabricating persisted history.
 */
export const getAdminSentLettersApi = async (): Promise<HRSentLetterLog[]> => [];

/**
 * Downloads (if credited) or generates a real PDF payslip and opens Android
 * share/open sheet.
 */
export const downloadAdminPayslipPdfApi = async (
  record: HRSalaryRecord,
): Promise<{ filePath: string; shared: boolean }> => {
  const safeEmpId = (record.employeeId || record.userId).replace(
    /[^a-zA-Z0-9_-]/g,
    '_',
  );
  const fileName = `Salary_Slip_${safeEmpId}_${record.month}_${record.year}.pdf`;

  if (record.isCredited && record._id && record._id !== `sal-${record.userId}`) {
    const token = await getAuthToken();
    if (!token) {
      throw new Error('Authentication required to download salary slip.');
    }
    return downloadAndShareAuthenticatedPdf({
      url: `${getApiBaseUrl()}/admin/salary/slip/${encodeURIComponent(record._id)}`,
      headers: { Authorization: `Bearer ${token}` },
      fileName,
      title: `Salary Slip — ${record.name}`,
    });
  }

  const fmtInr = (n: number) =>
    `&#8377;${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
  const html = `
    <html><body style="font-family: Arial, sans-serif; padding: 24px; color: #111827;">
      <h2 style="color: #12637E; margin-bottom: 4px;">QiroTech Innovation Pvt. Ltd.</h2>
      <p style="color: #6B7280; margin-top: 0;">Salary Slip — ${record.month} ${record.year}</p>
      <hr />
      <p><strong>Employee:</strong> ${record.name} (${record.employeeId})<br/>
      <strong>Position:</strong> ${record.position} • ${record.department}<br/>
      <strong>Effective Days:</strong> ${record.calc.effectiveWorkDays} / ${record.calc.daysInMonth} (LOP: ${record.calc.lopDays})</p>
      <h3>Earnings</h3>
      <table style="width:100%; border-collapse:collapse;">
        <tr><td>Basic Salary (48%)</td><td align="right">${fmtInr(record.calc.basic)}</td></tr>
        <tr><td>HRA (20%)</td><td align="right">${fmtInr(record.calc.hra)}</td></tr>
        <tr><td>LTA (5%)</td><td align="right">${fmtInr(record.calc.lta)}</td></tr>
        <tr><td>Statutory Bonus (4%)</td><td align="right">${fmtInr(record.calc.bonus)}</td></tr>
        <tr><td>Special Allowance</td><td align="right">${fmtInr(record.calc.specialAllowance)}</td></tr>
        <tr><td>Performance Bonus</td><td align="right">${fmtInr(record.calc.bonusAmount)}</td></tr>
      </table>
      <h3>Deductions</h3>
      <table style="width:100%; border-collapse:collapse;">
        <tr><td>TDS (1%)</td><td align="right">${fmtInr(record.calc.tds)}</td></tr>
        <tr><td>Professional Tax (PT)</td><td align="right">${fmtInr(record.calc.pt)}</td></tr>
        <tr><td>Provident Fund (PF)</td><td align="right">${fmtInr(record.calc.pf)}</td></tr>
        <tr><td>LOP Deduction</td><td align="right">${fmtInr(record.calc.lopDeduction)}</td></tr>
      </table>
      <hr />
      <h2 style="color: #12637E;">Net Salary: ${fmtInr(record.calc.netSalary)}</h2>
    </body></html>
  `;
  const filePath = await generatePdfFromHtml({ html, fileName });
  return shareLocalFile({
    filePath,
    mimeType: 'application/pdf',
    title: `Salary Slip — ${record.name}`,
    fileName,
  });
};

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const buildLetterHtml = (params: {
  recipientName: string;
  category: string;
  position: string;
  employeeType: 'Full-Time' | 'Intern';
  previewText?: string;
}) => {
  const body =
    params.previewText ||
    `Dear ${params.recipientName},\n\nPlease find your ${params.category} for the ${params.position} (${params.employeeType}) role at Qirotech Innovation Pvt. Ltd.\n\nRegards,\nQirotech HRMS`;
  const paragraphs = escapeHtml(body)
    .split('\n')
    .map(line => (line.trim() ? `<p>${line}</p>` : '<br/>'))
    .join('');

  return `
    <html><body style="font-family: Arial, sans-serif; padding: 32px; color: #111827; line-height: 1.55;">
      <h2 style="color: #12637E; margin-bottom: 2px;">QIRO TECH Innovation Pvt. Ltd.</h2>
      <p style="color: #6B7280; margin-top: 0; font-weight: bold;">${escapeHtml(params.category)}</p>
      <hr />
      ${paragraphs}
    </body></html>
  `;
};

/**
 * Generates a real PDF letter on Android and opens the native share/open sheet.
 */
export const exportAdminLetterPdfApi = async (payload: {
  recipientName: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  previewText?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  const safeName = payload.recipientName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Letter';
  const fileName = `${safeName}_${payload.category.replace(/\s+/g, '_')}.pdf`;
  const html = buildLetterHtml(payload);
  const filePath = await generatePdfFromHtml({ html, fileName });
  return shareLocalFile({
    filePath,
    mimeType: 'application/pdf',
    title: `${payload.category} — ${payload.recipientName}`,
    fileName,
  });
};

/**
 * Exports a Word-compatible `.doc` letter on Android and opens the native share/open sheet.
 */
export const exportAdminLetterDocApi = async (payload: {
  recipientName: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  previewText?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  const safeName = payload.recipientName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Letter';
  const fileName = `${safeName}_${payload.category.replace(/\s+/g, '_')}.doc`;
  const html = buildLetterHtml(payload);
  return saveAndShareTextFile({
    content: html,
    fileName,
    mimeType: 'application/msword',
    title: `${payload.category} — ${payload.recipientName}`,
  });
};

/**
 * Generates a real PDF letter on Android and sends it via
 * `POST /api/admin/send-letter` (`multipart/form-data`).
 */
export const sendAdminLetterApi = async (payload: {
  recipientName: string;
  recipientEmail: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  previewText?: string;
}): Promise<HRSentLetterLog> => {
  const safeName = payload.recipientName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Letter';
  const fileName = `${safeName}_${payload.category.replace(/\s+/g, '_')}.pdf`;
  const html = buildLetterHtml(payload);
  const pdfPath = await generatePdfFromHtml({ html, fileName });

  const formData = new FormData();
  formData.append('email', payload.recipientEmail);
  formData.append(
    'subject',
    `${payload.category} - ${payload.position} | Qirotech Innovation Pvt. Ltd.`,
  );
  formData.append(
    'body',
    `Dear ${payload.recipientName},\n\nPlease find attached your ${payload.category} for the ${payload.position} (${payload.employeeType}) role.\n\nRegards,\nQirotech HRMS`,
  );
  formData.append('file', {
    name: fileName,
    type: 'application/pdf',
    uri: pdfPath.startsWith('file://') ? pdfPath : `file://${pdfPath}`,
  } as unknown as Blob);

  await apiClient.post<{ message?: string }>(
    '/admin/send-letter',
    formData,
  );

  return {
    _id: `letter-${Date.now()}`,
    recipientName: payload.recipientName,
    recipientEmail: payload.recipientEmail,
    employeeType: payload.employeeType,
    category: payload.category,
    position: payload.position,
    sentAt: new Date().toISOString(),
  };
};

// ---------------- Admin Batch 4: Hiring Pipeline ----------------

interface BackendHiringDecision {
  interviewer?: BackendUserRef | string | null;
  decision?: string;
  remarks?: string;
  decidedAt?: string;
}

interface BackendHiringCandidate {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  role?: string;
  source?: string;
  status?: string;
  interviewDate?: string;
  resumeUrl?: string;
  notes?: string;
  interviewers?: Array<BackendUserRef | string>;
  interviewDecisions?: BackendHiringDecision[];
  lastEmailSent?: { subject?: string; sentAt?: string };
  createdAt?: string;
}

interface BackendInterviewer {
  _id: string;
  name?: string;
  role?: string;
  position?: string;
}

const mapHiringStatus = (raw?: string): HRHiringStatus => {
  const found = HR_HIRING_STATUSES.find(s => s === raw);
  return found || 'New';
};

const mapHiringSource = (raw?: string): HRHiringCandidate['source'] => {
  if (
    raw === 'LinkedIn' ||
    raw === 'Naukri' ||
    raw === 'Referral' ||
    raw === 'Career Portal' ||
    raw === 'Other'
  ) {
    return raw;
  }
  return 'Other';
};

const mapHiringCandidate = (c: BackendHiringCandidate): HRHiringCandidate => {
  const assignedInterviewerIds = (
    Array.isArray(c.interviewers) ? c.interviewers : []
  )
    .map(item => (typeof item === 'string' ? item : String(item?._id || '')))
    .filter(Boolean);

  const decisions: HRInterviewerDecision[] = (
    Array.isArray(c.interviewDecisions) ? c.interviewDecisions : []
  ).map(d => {
    const interviewerObj =
      d.interviewer && typeof d.interviewer === 'object' ? d.interviewer : null;
    const rawDecision = d.decision || 'Pending';
    const decision: HRInterviewerDecision['decision'] =
      rawDecision === 'Selected' ||
      rawDecision === 'Selected / Next Round'
        ? 'Selected'
        : rawDecision === 'Rejected'
        ? 'Rejected'
        : rawDecision === 'On Hold'
        ? 'On Hold'
        : 'Pending';
    return {
      interviewerId: interviewerObj?._id
        ? String(interviewerObj._id)
        : typeof d.interviewer === 'string'
        ? d.interviewer
        : '',
      interviewerName: interviewerObj?.name || 'Interviewer',
      role: formatRoleLabel(normalizeRole(interviewerObj?.role)),
      decision,
      remarks: d.remarks || undefined,
      decidedAt: d.decidedAt || undefined,
    };
  });

  return {
    _id: String(c._id),
    name: String(c.name || 'Candidate'),
    email: String(c.email || ''),
    phone: String(c.phone || ''),
    role: String(c.role || ''),
    source: mapHiringSource(c.source),
    status: mapHiringStatus(c.status),
    interviewDate: c.interviewDate ? toISTDateKey(c.interviewDate) : undefined,
    resumeName:
      c.resumeUrl && c.resumeUrl !== '#'
        ? String(c.resumeUrl)
        : undefined,
    notes: c.notes || undefined,
    assignedInterviewerIds,
    decisions,
    lastEmailSent: c.lastEmailSent?.subject
      ? {
          subject: String(c.lastEmailSent.subject),
          sentAt: String(c.lastEmailSent.sentAt || new Date().toISOString()),
        }
      : undefined,
    createdAt: c.createdAt ? String(c.createdAt) : new Date().toISOString(),
  };
};

/**
 * Fetches all hiring candidates via `GET /api/admin/hiring/candidates`.
 */
export const getAdminHiringCandidatesApi = async (): Promise<
  HRHiringCandidate[]
> => {
  const data = await apiClient.get<BackendHiringCandidate[]>(
    '/admin/hiring/candidates',
  );
  return (Array.isArray(data) ? data : []).map(mapHiringCandidate);
};

/**
 * Fetches vacancies for the Hiring pipeline via `GET /api/vacancies`.
 */
export const getAdminHiringVacanciesForPipelineApi = async (): Promise<
  HRHiringVacancy[]
> => {
  const vacancies = await getAdminVacanciesApi();
  return vacancies.map(v => ({
    _id: v._id,
    title: v.positionTitle || v.jobRole,
    department: v.department,
    openings: v.numberOfEmployeesRequired,
    priority: v.priorityLevel,
    status: v.status === 'Closed' ? 'Closed' : 'Open',
  }));
};

/**
 * Fetches eligible interviewers via `GET /api/admin/hiring/interviewers`.
 */
export const getAdminEligibleInterviewersApi = async (): Promise<
  HRInterviewerOption[]
> => {
  const data = await apiClient.get<BackendInterviewer[]>(
    '/admin/hiring/interviewers',
  );
  return (Array.isArray(data) ? data : []).map(u => {
    const rawRole = String(u.role || '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    const rawPos = String(u.position || '')
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, '_');
    const mappedRole: HRInterviewerOption['role'] =
      rawRole === 'admin'
        ? 'admin'
        : rawRole === 'hr'
        ? 'hr'
        : rawRole === 'tech_lead' || rawPos === 'tech_lead'
        ? 'tech_lead'
        : 'team_lead';
    return {
      _id: String(u._id),
      name: String(u.name || 'Interviewer'),
      role: mappedRole,
      position: String(u.position || formatRoleLabel(mappedRole)),
    };
  });
};

/**
 * Opens the native Android document picker and uploads the selected resume to
 * `POST /api/admin/hiring/parse-resume`. Returns empty `fileName` if canceled.
 */
export const parseAdminResumeApi = async (_fileName: string): Promise<{
  fileName: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
}> => {
  const picked = await pickDocumentFiles(false);
  if (picked.length === 0) {
    return { fileName: '', name: '', email: '', phone: '', notes: '' };
  }
  const file = picked[0];
  const formData = new FormData();
  formData.append('resume', {
    uri: file.uri,
    name: file.name,
    type: file.type || 'application/pdf',
  } as unknown as Blob);

  const res = await apiClient.post<{
    name?: string;
    email?: string;
    phone?: string;
    notes?: string;
    summary?: string;
  }>('/admin/hiring/parse-resume', formData);

  return {
    fileName: file.name,
    name: String(res?.name || ''),
    email: String(res?.email || ''),
    phone: String(res?.phone || ''),
    notes: String(res?.notes || res?.summary || ''),
  };
};

/**
 * Creates a hiring candidate via `POST /api/admin/hiring/candidates`.
 */
export const createAdminHiringCandidateApi = async (
  payload: Omit<
    HRHiringCandidate,
    '_id' | 'createdAt' | 'decisions' | 'assignedInterviewerIds'
  >,
): Promise<HRHiringCandidate> => {
  const created = await apiClient.post<BackendHiringCandidate>(
    '/admin/hiring/candidates',
    {
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      role: payload.role,
      source: payload.source,
      notes: payload.notes || '',
    },
  );
  return mapHiringCandidate(created);
};

/**
 * Updates a hiring candidate via `PUT /api/admin/hiring/candidates/:id`.
 */
export const updateAdminHiringCandidateApi = async (
  id: string,
  patch: Partial<HRHiringCandidate>,
): Promise<HRHiringCandidate> => {
  const updates: Record<string, unknown> = {};
  if (patch.name !== undefined) updates.name = patch.name;
  if (patch.email !== undefined) updates.email = patch.email;
  if (patch.phone !== undefined) updates.phone = patch.phone;
  if (patch.role !== undefined) updates.role = patch.role;
  if (patch.source !== undefined) updates.source = patch.source;
  if (patch.status !== undefined) updates.status = patch.status;
  if (patch.interviewDate !== undefined) {
    updates.interviewDate = patch.interviewDate;
  }
  if (patch.notes !== undefined) updates.notes = patch.notes;
  if (patch.assignedInterviewerIds !== undefined) {
    updates.interviewers = patch.assignedInterviewerIds;
  }

  const updated = await apiClient.put<BackendHiringCandidate>(
    `/admin/hiring/candidates/${encodeURIComponent(id)}`,
    { updates, logMsg: 'Updated candidate from Admin mobile' },
  );
  return mapHiringCandidate(updated);
};

/**
 * Assigns interviewers and interview date via `PUT /api/admin/hiring/candidates/:id`.
 */
export const assignAdminInterviewersApi = async (
  candidateId: string,
  interviewerIds: string[],
  interviewDate?: string,
): Promise<HRHiringCandidate> => {
  const updates: Record<string, unknown> = {
    interviewers: interviewerIds,
    status: 'Interview Scheduled',
  };
  if (interviewDate) {
    updates.interviewDate = interviewDate;
  }
  const updated = await apiClient.put<BackendHiringCandidate>(
    `/admin/hiring/candidates/${encodeURIComponent(candidateId)}`,
    { updates, logMsg: 'Interviewers assigned by Admin' },
  );
  return mapHiringCandidate(updated);
};

/**
 * Sends a candidate email via `POST /api/admin/hiring/candidates/:id/email`.
 */
export const sendAdminHiringEmailApi = async (
  candidateId: string,
  subject: string,
  body: string,
  newStatus?: HRHiringStatus,
): Promise<HRHiringCandidate> => {
  const res = await apiClient.post<{
    candidate?: BackendHiringCandidate;
  } & BackendHiringCandidate>(
    `/admin/hiring/candidates/${encodeURIComponent(candidateId)}/email`,
    {
      subject,
      body,
      newStatus,
    },
  );
  return mapHiringCandidate(res?.candidate || res);
};

// ---------------- Admin Batch 4: Reports ----------------

interface BackendUserReportData {
  user?: BackendUserRef;
  attendances?: Array<{ date?: string; status?: string }>;
  leaves?: Array<{ status?: string; totalDays?: number }>;
  tasks?: Array<{
    _id?: string;
    title?: string;
    description?: string;
    status?: string;
    delayCount?: number;
  }>;
  projects?: Array<{ _id?: string; name?: string }>;
  workLogs?: Array<{ entries?: Array<{ status?: string }> }>;
  performanceSummary?: {
    totalTasks?: number;
    completedTasks?: number;
    delayedTasks?: number;
    totalAttendance?: number;
    presentDays?: number;
    workActivityEntries?: number;
    completedWorkActivities?: number;
  };
}

/**
 * Fetches report-eligible users via `GET /api/admin/management/users` (excluding Admin).
 */
export const getAdminReportUsersApi = async (): Promise<AdminManagedUser[]> => {
  const users = await getAdminManagedUsersApi();
  return users.filter(u => u.role !== 'admin');
};

/**
 * Fetches and aggregates report metrics from `GET /api/admin/reports/user-data`,
 * matching `ReportsPage.jsx` category & date-range logic.
 */
export const getAdminReportApi = async (params: {
  kind: AdminReportKind;
  roleCategory?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<AdminReportPayload> => {
  const allUsers = await getAdminReportUsersApi();
  const filteredUsers = allUsers.filter(u => {
    if (
      params.roleCategory &&
      params.roleCategory !== 'All' &&
      u.role !== params.roleCategory
    ) {
      return false;
    }
    if (params.userId && params.userId !== 'All' && u._id !== params.userId) {
      return false;
    }
    return true;
  });

  if (filteredUsers.length === 0) {
    return {
      kind: params.kind,
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Users', value: '0' },
        { label: 'Records', value: '0' },
      ],
      rows: [],
    };
  }

  const reports = await Promise.all(
    filteredUsers.map(async u => {
      const qs = new URLSearchParams();
      qs.set('userId', u._id);
      if (params.startDate) qs.set('startDate', params.startDate);
      if (params.endDate) qs.set('endDate', params.endDate);
      if (u.role === 'team_lead') qs.set('reportType', 'team-lead');
      else if (u.role === 'tech_lead') qs.set('reportType', 'tech-lead');
      return {
        user: u,
        data: await apiClient.get<BackendUserReportData>(
          `/admin/reports/user-data?${qs.toString()}`,
        ),
      };
    }),
  );

  let totalPresent = 0;
  let totalAttDays = 0;
  let totalTasks = 0;
  let totalCompletedTasks = 0;
  let totalDelayedTasks = 0;

  const rows: AdminReportPayload['rows'] = reports.map(({ user, data }) => {
    const perf = data.performanceSummary || {};
    const presentDays = Number(perf.presentDays || 0);
    const totalAtt = Number(perf.totalAttendance || 0);
    const userTasks = Number(perf.totalTasks || 0);
    const completed = Number(perf.completedTasks || 0);
    const delayed = Number(perf.delayedTasks || 0);

    totalPresent += presentDays;
    totalAttDays += totalAtt;
    totalTasks += userTasks;
    totalCompletedTasks += completed;
    totalDelayedTasks += delayed;

    if (params.kind === 'attendance') {
      const rate = totalAtt ? Math.round((presentDays / totalAtt) * 100) : 0;
      return {
        id: user._id,
        title: user.name,
        subtitle: `${user.position} • ${user.department}`,
        badge: `${rate}% Present`,
        metrics: [`Present: ${presentDays}/${totalAtt}`, `Leaves: ${(data.leaves || []).length}`],
      };
    }

    if (params.kind === 'tasks') {
      const pct = userTasks ? Math.round((completed / userTasks) * 100) : 0;
      return {
        id: user._id,
        title: user.name,
        subtitle: `${user.position} • ${user.department}`,
        badge: `${pct}% Done`,
        metrics: [
          `Total: ${userTasks}`,
          `Completed: ${completed}`,
          `Delayed: ${delayed}`,
        ],
      };
    }

    if (params.kind === 'delays') {
      return {
        id: user._id,
        title: user.name,
        subtitle: `${user.position} • ${user.department}`,
        badge: `${delayed} Delayed`,
        metrics: [`Total Tasks: ${userTasks}`, `Completed: ${completed}`],
      };
    }

    return {
      id: user._id,
      title: user.name,
      subtitle: `${user.position} • ${user.department}`,
      badge: user.employeeId,
      metrics: [
        `Present: ${presentDays}`,
        `Tasks: ${completed}/${userTasks}`,
        `Projects: ${(data.projects || []).length}`,
      ],
    };
  });

  if (params.kind === 'attendance') {
    const rate = totalAttDays
      ? `${((totalPresent / totalAttDays) * 100).toFixed(1)}%`
      : '0.0%';
    return {
      kind: 'attendance',
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Personnel', value: String(filteredUsers.length) },
        { label: 'Present Days', value: String(totalPresent) },
        { label: 'Attendance %', value: rate },
      ],
      rows,
    };
  }

  if (params.kind === 'tasks') {
    const rate = totalTasks
      ? `${((totalCompletedTasks / totalTasks) * 100).toFixed(1)}%`
      : '0.0%';
    return {
      kind: 'tasks',
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Total Tasks', value: String(totalTasks) },
        { label: 'Completed', value: String(totalCompletedTasks) },
        { label: 'Completion %', value: rate },
      ],
      rows,
    };
  }

  if (params.kind === 'delays') {
    return {
      kind: 'delays',
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Personnel', value: String(filteredUsers.length) },
        { label: 'Delayed Tasks', value: String(totalDelayedTasks) },
        { label: 'Total Tasks', value: String(totalTasks) },
      ],
      rows,
    };
  }

  return {
    kind: 'user-data',
    generatedAt: new Date().toISOString(),
    summaryMetrics: [
      { label: 'Personnel', value: String(filteredUsers.length) },
      { label: 'Tasks Done', value: `${totalCompletedTasks}/${totalTasks}` },
      { label: 'Present Days', value: String(totalPresent) },
    ],
    rows,
  };
};

/**
 * Downloads a CSV report for a selected employee via
 * `/admin/reports/attendance`, `/admin/reports/tasks`, or `/admin/reports/delays`,
 * saves it to Android storage, and opens the native share/open sheet.
 */
export const exportAdminReportCsvApi = async (params: {
  kind: AdminReportKind;
  userId: string;
  startDate?: string;
  endDate?: string;
}): Promise<string> => {
  if (!params.userId || params.userId === 'All') {
    throw new Error('Select a specific employee to export CSV report.');
  }
  const qs = new URLSearchParams();
  qs.set('userId', params.userId);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);

  let csv = '';
  if (params.kind === 'attendance') {
    csv = await apiClient.get<string>(`/admin/reports/attendance?${qs.toString()}`);
  } else if (params.kind === 'tasks' || params.kind === 'delays') {
    if (!params.startDate || !params.endDate) {
      throw new Error('Start Date and End Date are required for task/delay CSV export.');
    }
    const path =
      params.kind === 'tasks'
        ? '/admin/reports/tasks'
        : '/admin/reports/delays';
    csv = await apiClient.get<string>(`${path}?${qs.toString()}`);
  } else {
    throw new Error('CSV export is supported for Attendance, Tasks, and Delays reports.');
  }

  await saveAndShareTextFile({
    content: csv,
    fileName: `${params.kind}_report_${params.userId}.csv`,
    mimeType: 'text/csv',
    title: `Export ${params.kind} CSV`,
  });
  return csv;
};

/**
 * Generates a real PDF report from the loaded report data and opens Android's
 * native share/open sheet.
 */
export const exportAdminReportPdfApi = async (
  report: AdminReportPayload,
  params: {
    kind: AdminReportKind;
    userId: string;
    startDate?: string;
    endDate?: string;
  },
): Promise<{ filePath: string; shared: boolean }> => {
  const metricsHtml = report.summaryMetrics
    .map(
      m =>
        `<div style="display:inline-block; padding:8px 14px; margin:4px; border:1px solid #E5E7EB; border-radius:8px;">
          <div style="font-size:18px; font-weight:bold;">${escapeHtml(m.value)}</div>
          <div style="font-size:11px; color:#6B7280;">${escapeHtml(m.label)}</div>
        </div>`,
    )
    .join('');

  const rowsHtml = report.rows
    .map(
      r => `
      <tr>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB;">
          <strong>${escapeHtml(r.title)}</strong><br/>
          <span style="font-size:11px; color:#6B7280;">${escapeHtml(r.subtitle)}</span>
        </td>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB;">${escapeHtml(r.badge)}</td>
        <td style="padding:8px; border-bottom:1px solid #E5E7EB; font-size:12px;">${escapeHtml(r.metrics.join(' | '))}</td>
      </tr>`,
    )
    .join('');

  const html = `
    <html><body style="font-family: Arial, sans-serif; padding: 24px; color: #111827;">
      <h2 style="color: #12637E; margin-bottom: 2px;">QiroTech HRMS — ${escapeHtml(params.kind.toUpperCase())} Report</h2>
      <p style="color: #6B7280; margin-top: 0;">Generated: ${escapeHtml(report.generatedAt)}${
        params.startDate || params.endDate
          ? ` | Range: ${escapeHtml(params.startDate || 'Start')} to ${escapeHtml(params.endDate || 'Today')}`
          : ''
      }</p>
      <div style="margin: 12px 0;">${metricsHtml}</div>
      <table style="width:100%; border-collapse:collapse; margin-top:12px;">
        <thead>
          <tr style="background:#EAF5F7; text-align:left;">
            <th style="padding:8px;">Personnel</th>
            <th style="padding:8px;">Summary</th>
            <th style="padding:8px;">Metrics</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="3" style="padding:12px;">No records found.</td></tr>'}</tbody>
      </table>
    </body></html>
  `;
  const fileName = `${params.kind}_report_${params.userId || 'all'}.pdf`;
  const filePath = await generatePdfFromHtml({ html, fileName });
  return shareLocalFile({
    filePath,
    mimeType: 'application/pdf',
    title: `Export ${params.kind} PDF`,
    fileName,
  });
};
