import {
  AttendanceRecord,
  BreakSession,
  CelebrationsResponse,
  HalfDayType,
  HolidayRecord,
  LeaveRecord,
  LeaveType,
  WorkLogEntry,
  WorkLogStatus,
} from '../mockEmployeeService';
import {
  HRSalaryRecord,
  HRHiringCandidate,
  HRHiringStatus,
  HRHiringVacancy,
  HRInterviewerOption,
  HRManagedLeaveItem,
  HRManagedUser,
  HRMyLeavesResponse,
  HROrgAttendanceRow,
  HRPresenceReportSummary,
  HRProfileData,
  HRSentLetterLog,
  HRVerificationUser,
  HRWorkLogRecord,
  HRAttendanceRoleCategory,
  HRDashboardSummary,
  HRDocumentKey,
  calculateHRPayslipData,
} from '../mockHRService';
import {
  downloadAndShareAuthenticatedPdf,
  generatePdfFromHtml,
  pickDocumentFiles,
  PickedDocumentFile,
  saveAndShareTextFile,
  shareLocalFile,
} from '../file/androidFileService';
import { getApiBaseUrl } from '../../config/env';
import { apiClient } from './apiClient';
import { getAuthToken } from '../storage/tokenStorage';

interface BackendBreakSession {
  start?: string;
  end?: string | null;
  duration_minutes?: number;
}

interface BackendAttendanceRecord {
  _id?: string;
  date?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  status?: string;
  attendance_status?: string;
  is_late?: boolean;
  late_minutes?: number;
  is_early_checkout?: boolean;
  early_checkout_minutes?: number;
  breaks?: BackendBreakSession[];
  total_break_minutes?: number;
  is_on_break?: boolean;
}

const toISTDateKey = (value?: string | Date | null): string => {
  if (!value) return '';
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)
      ? value.slice(0, 10)
      : '';
  }
  const ist = new Date(dt.getTime() + 5.5 * 60 * 60 * 1000);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(
    2,
    '0',
  )}-${String(ist.getUTCDate()).padStart(2, '0')}`;
};

const mapAttendanceRecord = (
  rec: BackendAttendanceRecord | null | undefined,
  fallbackDate = '',
): AttendanceRecord | null => {
  if (!rec) return null;
  const breaks: BreakSession[] = (Array.isArray(rec.breaks) ? rec.breaks : []).map(
    b => ({
      start: b.start ? String(b.start) : new Date().toISOString(),
      end: b.end ? String(b.end) : null,
    }),
  );
  const hasOpenBreak = breaks.some(b => !b.end);
  return {
    _id: String(rec._id || `hr-att-${fallbackDate || Date.now()}`),
    date: toISTDateKey(rec.date) || fallbackDate,
    checkIn: rec.checkIn ? String(rec.checkIn) : null,
    checkOut: rec.checkOut ? String(rec.checkOut) : null,
    status: String(rec.status || (rec.checkIn ? 'Present' : 'Absent')),
    attendance_status: rec.attendance_status,
    is_late: Boolean(rec.is_late),
    late_minutes: typeof rec.late_minutes === 'number' ? rec.late_minutes : 0,
    is_early_checkout: Boolean(rec.is_early_checkout),
    early_checkout_minutes:
      typeof rec.early_checkout_minutes === 'number'
        ? rec.early_checkout_minutes
        : 0,
    breaks,
    total_break_minutes:
      typeof rec.total_break_minutes === 'number' ? rec.total_break_minutes : 0,
    is_on_break: Boolean(rec.is_on_break || hasOpenBreak),
  };
};

// ---------------- 1. HR Dashboard ----------------

export const getHRDashboardSummaryApi =
  async (): Promise<HRDashboardSummary> => {
    const [dash, leaders] = await Promise.all([
      apiClient.get<{
        userName?: string;
        employeesCount?: number;
        technicalEmployeesCount?: number;
        salesEmployeesCount?: number;
        pendingLeaveRequestsCount?: number;
        pendingProfileVerificationCount?: number;
      }>('/hr/dashboard'),
      apiClient
        .get<Array<{ position?: string; role?: string }>>('/hr/leaders')
        .catch(() => []),
    ]);

    const leaderList = Array.isArray(leaders) ? leaders : [];
    const teamLeadsCount = leaderList.filter(
      u => u.position === 'Team Lead' || u.role === 'team_lead',
    ).length;
    const techLeadsCount = leaderList.filter(
      u => u.position === 'Tech Lead' || u.role === 'tech_lead',
    ).length;

    return {
      userName: String(dash?.userName || 'HR Manager'),
      employeesCount: Number(dash?.employeesCount) || 0,
      technicalEmployeesCount: Number(dash?.technicalEmployeesCount) || 0,
      salesEmployeesCount: Number(dash?.salesEmployeesCount) || 0,
      teamLeadsCount,
      techLeadsCount,
      pendingLeaveRequestsCount: Number(dash?.pendingLeaveRequestsCount) || 0,
      pendingProfileVerificationCount:
        Number(dash?.pendingProfileVerificationCount) || 0,
    };
  };

// ---------------- 2. HR Self Attendance ----------------

export const getHRAttendanceByDateApi = async (
  date: string,
): Promise<AttendanceRecord | null> => {
  const res = await apiClient.get<BackendAttendanceRecord | null>(
    `/hr/attendance?date=${encodeURIComponent(date)}`,
  );
  return mapAttendanceRecord(res, date);
};

export const getHRAttendanceRangeApi = async (
  start: string,
  end: string,
): Promise<AttendanceRecord[]> => {
  const res = await apiClient.get<
    Record<string, BackendAttendanceRecord> | BackendAttendanceRecord[]
  >(
    `/hr/attendance?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
  );
  if (Array.isArray(res)) {
    return res
      .map(r => mapAttendanceRecord(r))
      .filter((r): r is AttendanceRecord => Boolean(r));
  }
  if (res && typeof res === 'object') {
    return Object.entries(res)
      .map(([dateKey, r]) => mapAttendanceRecord(r, dateKey))
      .filter((r): r is AttendanceRecord => Boolean(r));
  }
  return [];
};

export const hrCheckInApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/hr/attendance/checkin');
  return mapAttendanceRecord(res?.attendance || res);
};

export const hrCheckOutApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/hr/attendance/checkout');
  return mapAttendanceRecord(res?.attendance || res);
};

export const hrStartBreakApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/hr/attendance/break/start');
  return mapAttendanceRecord(res?.attendance || res);
};

export const hrEndBreakApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/hr/attendance/break/end');
  return mapAttendanceRecord(res?.attendance || res);
};

export const getHRHolidaysRangeApi = async (
  start: string,
  end: string,
): Promise<HolidayRecord[]> => {
  const data = await apiClient.get<
    Array<{ _id?: string; date?: string; description?: string; type?: string }>
  >(
    `/hr/holidays?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
  );
  return (Array.isArray(data) ? data : []).map(h => ({
    _id: h._id ? String(h._id) : undefined,
    date: toISTDateKey(h.date),
    description: String(h.description || 'Holiday'),
    type: h.type === 'WEEKEND' ? 'WEEKEND' : 'CUSTOM',
  }));
};

export const getHRCelebrationsApi = async (): Promise<CelebrationsResponse> => {
  const res = await apiClient.get<Partial<CelebrationsResponse>>(
    '/hr/celebrations/today',
  );
  return {
    birthdays: Array.isArray(res?.birthdays) ? res.birthdays : [],
    workAnniversaries: Array.isArray(res?.workAnniversaries)
      ? res.workAnniversaries
      : [],
    marriageAnniversaries: Array.isArray(res?.marriageAnniversaries)
      ? res.marriageAnniversaries
      : [],
  };
};

export const getHRMyLeavesForCalendarApi = async (): Promise<LeaveRecord[]> => {
  const res = await apiClient.get<
    Array<{
      _id: string;
      leaveType?: string;
      reason?: string;
      fromDate?: string;
      toDate?: string;
      totalDays?: number;
      halfDay?: boolean;
      halfDayType?: string | null;
      status?: string;
      approvalRemarks?: string;
      appliedAt?: string;
    }> | { leaves?: Array<any> }
  >('/hr/leave/my');
  const rawList = Array.isArray(res)
    ? res
    : Array.isArray(res?.leaves)
      ? res.leaves
      : [];
  return rawList.map(lv => ({
    _id: String(lv._id),
    leaveType:
      lv.leaveType === 'Casual' ||
      lv.leaveType === 'Sick' ||
      lv.leaveType === 'Earned'
        ? lv.leaveType
        : 'Other',
    reason: String(lv.reason || ''),
    fromDate: toISTDateKey(lv.fromDate),
    toDate: toISTDateKey(lv.toDate),
    totalDays: Number(lv.totalDays) || 1,
    halfDay: Boolean(lv.halfDay),
    halfDayType:
      lv.halfDayType === 'first_half' || lv.halfDayType === 'second_half'
        ? lv.halfDayType
        : null,
    status:
      lv.status === 'Approved' ||
      lv.status === 'Rejected' ||
      lv.status === 'Cancelled'
        ? lv.status
        : 'Pending',
    approvalRemarks: lv.approvalRemarks ? String(lv.approvalRemarks) : undefined,
    appliedAt: lv.appliedAt ? String(lv.appliedAt) : new Date().toISOString(),
  }));
};

// ---------------- 3. HR Employee Management ----------------

interface BackendManagedUser {
  _id: string;
  name?: string;
  email?: string;
  employeeId?: string;
  phone?: string;
  address?: string;
  role?: string;
  position?: string;
  department?: string;
  salary?: number;
  salaryPaymentStatus?: 'Paid' | 'Unpaid';
  pfEnabled?: boolean;
  isActive?: boolean;
  dateOfJoining?: string;
  reportingManager?: { _id?: string; name?: string; role?: string } | null;
  technicalReporting?: { _id?: string; name?: string; role?: string } | null;
  administrativeReporting?: {
    _id?: string;
    name?: string;
    role?: string;
  } | null;
}

const normalizeManagedRole = (
  rawRole?: string,
  rawPos?: string,
): HRManagedUser['role'] => {
  const r = String(rawRole || '').toLowerCase();
  const p = String(rawPos || '').toLowerCase();
  if (r === 'hr') return 'hr';
  if (r === 'tech_lead' || p === 'tech lead' || p === 'technical lead') {
    return 'tech_lead';
  }
  if (r === 'team_lead' || r === 'leader' || p === 'team lead') {
    return 'team_lead';
  }
  return 'employee';
};

const mapManagedUser = (u: BackendManagedUser): HRManagedUser => ({
  _id: String(u._id),
  name: String(u.name || 'Employee'),
  email: String(u.email || ''),
  employeeId: String(u.employeeId || ''),
  phone: String(u.phone || ''),
  address: String(u.address || ''),
  role: normalizeManagedRole(u.role, u.position),
  position: String(u.position || ''),
  department: String(u.department || ''),
  salary: Number(u.salary) || 0,
  salaryPaymentStatus: u.salaryPaymentStatus === 'Unpaid' ? 'Unpaid' : 'Paid',
  pfEnabled: u.pfEnabled !== false,
  isActive: u.isActive !== false,
  dateOfJoining: u.dateOfJoining ? toISTDateKey(u.dateOfJoining) : '',
  reportingManager: u.reportingManager?._id
    ? {
        _id: String(u.reportingManager._id),
        name: String(u.reportingManager.name || ''),
        role: u.reportingManager.role,
      }
    : undefined,
  technicalReporting: u.technicalReporting?._id
    ? {
        _id: String(u.technicalReporting._id),
        name: String(u.technicalReporting.name || ''),
        role: u.technicalReporting.role,
      }
    : undefined,
  administrativeReporting: u.administrativeReporting?._id
    ? {
        _id: String(u.administrativeReporting._id),
        name: String(u.administrativeReporting.name || ''),
        role: u.administrativeReporting.role,
      }
    : undefined,
});

export const getHRManagedUsersApi = async (): Promise<HRManagedUser[]> => {
  const data = await apiClient.get<BackendManagedUser[]>('/hr/management/users');
  return (Array.isArray(data) ? data : []).map(mapManagedUser);
};

export const getHRReportingAuthoritiesApi = async (): Promise<
  { _id: string; name: string; role: string; position: string }[]
> => {
  const data = await apiClient.get<
    Array<{ _id?: string; name?: string; role?: string; position?: string }>
  >('/hr/management/reporting-authorities');
  return (Array.isArray(data) ? data : []).map(a => ({
    _id: String(a._id || ''),
    name: String(a.name || ''),
    role: String(a.role || ''),
    position: String(a.position || ''),
  }));
};

export const createHRManagedUserApi = async (payload: {
  name: string;
  email: string;
  password?: string;
  phone?: string;
  address?: string;
  role: HRManagedUser['role'];
  position?: string;
  department?: string;
  salary?: number;
  pfEnabled?: boolean;
  isActive?: boolean;
  reportingManager?: string;
  technicalReporting?: string;
}): Promise<HRManagedUser> => {
  if (!payload.name.trim() || !payload.email.trim()) {
    throw new Error('Name and email are required');
  }
  const res = await apiClient.post<{ user?: BackendManagedUser } & BackendManagedUser>(
    '/hr/management/users',
    payload,
  );
  return mapManagedUser(res?.user || res);
};

export const updateHRManagedUserApi = async (
  id: string,
  payload: Partial<{
    name: string;
    email: string;
    phone: string;
    address: string;
    role: HRManagedUser['role'];
    position: string;
    department: string;
    salary: number;
    pfEnabled: boolean;
    isActive: boolean;
    reportingManager: string;
    technicalReporting: string;
  }>,
): Promise<HRManagedUser> => {
  const res = await apiClient.put<{ user?: BackendManagedUser } & BackendManagedUser>(
    `/hr/management/users/${encodeURIComponent(id)}`,
    payload,
  );
  return mapManagedUser(res?.user || res);
};

export const deleteHRManagedUserApi = async (id: string): Promise<void> => {
  await apiClient.delete(`/hr/management/users/${encodeURIComponent(id)}`);
};

// ---------------- 4. HR Employee Attendance (Org Roster & Presence Report) ----------------

interface BackendOrgAttendanceRow {
  _id?: string;
  user?: {
    _id?: string;
    name?: string;
    email?: string;
    role?: string;
    position?: string;
    department?: string;
    employeeId?: string;
  } | null;
  status?: string;
  checkIn?: string | null;
  checkOut?: string | null;
  total_break_minutes?: number;
  total_working_minutes?: number;
  breaks?: BackendBreakSession[];
}

const mapOrgRole = (
  role?: string,
  position?: string,
): 'employee' | 'team_lead' | 'tech_lead' => {
  const r = String(role || '').toLowerCase();
  const p = String(position || '').toLowerCase();
  if (r === 'tech_lead' || p === 'tech lead' || p === 'technical lead') {
    return 'tech_lead';
  }
  if (r === 'team_lead' || r === 'leader' || p === 'team lead') {
    return 'team_lead';
  }
  return 'employee';
};

export const getHROrgAttendanceApi = async (
  date: string,
): Promise<HROrgAttendanceRow[]> => {
  const data = await apiClient.get<BackendOrgAttendanceRow[]>(
    `/hr/manage/attendance?date=${encodeURIComponent(date)}`,
  );
  return (Array.isArray(data) ? data : []).map((row, idx) => {
    const mappedStatus: HROrgAttendanceRow['status'] =
      row.status === 'Present' ||
      row.status === 'Late' ||
      row.status === 'Early Checkout' ||
      row.status === 'Half Day' ||
      row.status === 'Leave' ||
      row.status === 'Absent'
        ? row.status
        : row.checkIn
          ? 'Present'
          : 'Absent';
    return {
      _id: String(row._id || row.user?._id || `hr-org-${idx}`),
      date,
      user: {
        _id: String(row.user?._id || ''),
        name: String(row.user?.name || 'Employee'),
        email: String(row.user?.email || ''),
        role: mapOrgRole(row.user?.role, row.user?.position),
        position: String(row.user?.position || ''),
        department: String(row.user?.department || ''),
        employeeId: String(row.user?.employeeId || ''),
      },
      status: mappedStatus,
      checkIn: row.checkIn ? String(row.checkIn) : null,
      checkOut: row.checkOut ? String(row.checkOut) : null,
      total_break_minutes: Number(row.total_break_minutes) || 0,
      total_working_minutes: Number(row.total_working_minutes) || 0,
      breaks: (Array.isArray(row.breaks) ? row.breaks : []).map(b => ({
        start: b.start ? String(b.start) : new Date().toISOString(),
        end: b.end ? String(b.end) : null,
      })),
    };
  });
};

export const buildHRPresenceReportFromRows = (
  date: string,
  rows: HROrgAttendanceRow[],
): HRPresenceReportSummary => {
  const isPresent = (r: HROrgAttendanceRow) =>
    r.status === 'Present' ||
    r.status === 'Late' ||
    r.status === 'Early Checkout' ||
    r.status === 'Half Day' ||
    Boolean(r.checkIn);

  const totalHeadcount = rows.length;
  const presentCount = rows.filter(isPresent).length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const leaveCount = rows.filter(r => r.status === 'Leave').length;
  const absentCount = rows.filter(
    r => !isPresent(r) && r.status !== 'Leave',
  ).length;
  const attendanceRatePct =
    totalHeadcount > 0 ? Math.round((presentCount / totalHeadcount) * 100) : 0;

  const categories: { category: HRAttendanceRoleCategory; label: string }[] = [
    { category: 'employee', label: 'Employee' },
    { category: 'team-lead', label: 'Team Lead' },
    { category: 'tech-lead', label: 'Tech Lead' },
  ];

  const getCat = (r: HROrgAttendanceRow): HRAttendanceRoleCategory => {
    if (r.user.role === 'team_lead') return 'team-lead';
    if (r.user.role === 'tech_lead') return 'tech-lead';
    return 'employee';
  };

  const byCategory = categories.map(c => {
    const sub = rows.filter(r => getCat(r) === c.category);
    return {
      category: c.category,
      label: c.label,
      total: sub.length,
      present: sub.filter(isPresent).length,
      leave: sub.filter(r => r.status === 'Leave').length,
      absent: sub.filter(r => !isPresent(r) && r.status !== 'Leave').length,
    };
  });

  const deptNames = Array.from(
    new Set(rows.map(r => r.user.department || 'General')),
  );
  const byDepartment = deptNames.map(department => {
    const sub = rows.filter(
      r => (r.user.department || 'General') === department,
    );
    return {
      department,
      total: sub.length,
      present: sub.filter(isPresent).length,
      leave: sub.filter(r => r.status === 'Leave').length,
      absent: sub.filter(r => !isPresent(r) && r.status !== 'Leave').length,
    };
  });

  return {
    date,
    totalHeadcount,
    presentCount,
    lateCount,
    leaveCount,
    absentCount,
    attendanceRatePct,
    byCategory,
    byDepartment,
  };
};

// ---------------- 5. HR Work Activity Logs (READ-ONLY) ----------------

interface BackendHRWorkLogEntry {
  _id?: string;
  timeSlot?: string;
  activity?: string;
  project?: { _id?: string; name?: string } | null;
  task?: {
    _id?: string;
    description?: string;
    status?: string;
    project?: { _id?: string; name?: string } | string | null;
  } | null;
  linkUrl?: string;
  attachmentUrl?: string;
  attachments?: string[];
  status?: string;
  createdAt?: string;
}

interface BackendHRWorkLog {
  _id?: string;
  date?: string;
  user?: {
    _id?: string;
    name?: string;
    role?: string;
    position?: string;
    department?: string;
    employeeId?: string;
  } | null;
  entries?: BackendHRWorkLogEntry[];
}

const normalizeWorkLogStatus = (raw?: string): WorkLogStatus => {
  if (raw === 'In Progress' || raw === 'On Hold' || raw === 'Error') {
    return raw;
  }
  if (raw === 'Blocked') return 'Error';
  return 'Completed';
};

export const getHRWorkLogsApi = async (
  dateStr?: string,
  userId?: string,
): Promise<HRWorkLogRecord[]> => {
  const qs = new URLSearchParams();
  if (dateStr) qs.set('date', dateStr);
  if (userId && userId !== 'All') qs.set('userId', userId);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiClient.get<BackendHRWorkLog[]>(
    `/hr/work-logs${suffix}`,
  );
  return (Array.isArray(data) ? data : [])
    .filter(item => Array.isArray(item.entries) && item.entries.length > 0)
    .map(raw => ({
      _id: String(raw._id || `hr-wl-${raw.date || Date.now()}`),
      date: String(raw.date || dateStr || ''),
      user: {
        _id: String(raw.user?._id || ''),
        name: String(raw.user?.name || 'Employee'),
        role: String(raw.user?.role || 'employee'),
        position: String(raw.user?.position || ''),
        department: String(raw.user?.department || ''),
        employeeId: String(raw.user?.employeeId || ''),
      },
      entries: (Array.isArray(raw.entries) ? raw.entries : []).map(
        (e): WorkLogEntry => ({
          _id: String(e._id || `wle-${Date.now()}`),
          timeSlot: String(e.timeSlot || ''),
          activity: String(e.activity || ''),
          project:
            e.project && typeof e.project === 'object'
              ? {
                  _id: String(e.project._id || ''),
                  name: String(e.project.name || 'Project'),
                }
              : undefined,
          task:
            e.task && typeof e.task === 'object'
              ? {
                  _id: String(e.task._id || ''),
                  description: String(e.task.description || 'Task'),
                  status: e.task.status,
                  project:
                    e.task.project && typeof e.task.project === 'object'
                      ? {
                          _id: String(e.task.project._id || ''),
                          name: String(e.task.project.name || 'Project'),
                        }
                      : e.task.project || undefined,
                }
              : undefined,
          linkUrl: e.linkUrl ? String(e.linkUrl) : undefined,
          attachmentUrl: e.attachmentUrl ? String(e.attachmentUrl) : undefined,
          attachments: Array.isArray(e.attachments)
            ? e.attachments.filter(Boolean).map(String)
            : e.attachmentUrl
              ? [String(e.attachmentUrl)]
              : [],
          status: normalizeWorkLogStatus(e.status),
          createdAt: e.createdAt
            ? String(e.createdAt)
            : new Date().toISOString(),
        }),
      ),
    }));
};

// ---------------- 6. HR Salary Management ----------------

const mapSalaryRecord = (raw: any): HRSalaryRecord => {
  const userObj = raw.user && typeof raw.user === 'object' ? raw.user : raw;
  const annualCtc = Number(userObj?.salary ?? raw.annualCtc ?? raw.salary) || 0;
  const presentDays = Number(raw.presentDays) || 22;
  const absentDays = Number(raw.absentDays ?? raw.lopDays) || 0;
  const bonusAmount = Number(raw.bonusAmount ?? raw.bonus) || 0;
  const pfEnabled =
    raw.pfEnabled !== undefined
      ? Boolean(raw.pfEnabled)
      : userObj?.pfEnabled !== false;
  const month = String(raw.month || 'December');
  const year = Number(raw.year) || new Date().getFullYear();

  const fallbackCalc = calculateHRPayslipData(
    annualCtc,
    presentDays,
    absentDays,
    month,
    year,
    pfEnabled,
    bonusAmount,
  );

  return {
    _id: String(raw._id || userObj?._id || ''),
    userId: String(userObj?._id || raw.userId || ''),
    name: String(userObj?.name || raw.name || 'Employee'),
    email: String(userObj?.email || raw.email || ''),
    employeeId: String(userObj?.employeeId || raw.employeeId || ''),
    position: String(userObj?.position || raw.position || ''),
    department: String(userObj?.department || raw.department || ''),
    annualCtc,
    salaryPaymentStatus:
      (userObj?.salaryPaymentStatus || raw.salaryPaymentStatus) === 'Unpaid'
        ? 'Unpaid'
        : 'Paid',
    pfEnabled,
    presentDays,
    absentDays,
    bonusAmount,
    month,
    year,
    isCredited: Boolean(raw.isCredited || raw.status === 'Credited'),
    creditedOn: raw.creditedAt
      ? String(raw.creditedAt)
      : raw.creditedOn
        ? String(raw.creditedOn)
        : undefined,
    calc: raw.calc || {
      ...fallbackCalc,
      basic: raw.basic !== undefined ? Number(raw.basic) : fallbackCalc.basic,
      hra: raw.hra !== undefined ? Number(raw.hra) : fallbackCalc.hra,
      lta: raw.lta !== undefined ? Number(raw.lta) : fallbackCalc.lta,
      pf:
        raw.pfEmployee !== undefined
          ? Number(raw.pfEmployee)
          : fallbackCalc.pf,
      tds: raw.tds !== undefined ? Number(raw.tds) : fallbackCalc.tds,
      lopDeduction:
        raw.lopDeduction !== undefined
          ? Number(raw.lopDeduction)
          : fallbackCalc.lopDeduction,
      netSalary:
        raw.netSalary !== undefined || raw.totalSalary !== undefined
          ? Number(raw.netSalary ?? raw.totalSalary)
          : fallbackCalc.netSalary,
    },
  };
};

export const getHRSalariesApi = async (): Promise<HRSalaryRecord[]> => {
  const data = await apiClient.get<any[]>('/hr/salary');
  return (Array.isArray(data) ? data : []).map(mapSalaryRecord);
};

export const calculateHRSalaryApi = async (
  salaryId: string,
  payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
): Promise<HRSalaryRecord> => {
  const res = await apiClient.post<any>('/hr/salary/calculate', {
    salaryId,
    absentDays: payload.absentDays,
    bonusAmount: payload.bonusAmount,
    pfEnabled: payload.pfEnabled,
  });
  return mapSalaryRecord(res?.salary || res);
};

export const creditHRSalaryApi = async (
  salaryId: string,
): Promise<HRSalaryRecord> => {
  const res = await apiClient.post<any>('/hr/salary/credit', { salaryId });
  return mapSalaryRecord(res?.salary || res);
};

export const downloadHRPayslipPdfApi = async (
  record: HRSalaryRecord,
): Promise<{ filePath: string; shared: boolean }> => {
  const token = await getAuthToken();
  const fileName = `Payslip_${record.employeeId || record.name}_${record.month}_${record.year}.pdf`;
  return downloadAndShareAuthenticatedPdf({
    url: `${getApiBaseUrl()}/hr/salary/slip/${encodeURIComponent(record._id)}`,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    fileName,
    title: `Payslip - ${record.name}`,
  });
};

// ---------------- 7. HR Leave Management ----------------

export const getHRMyLeavesApi = async (): Promise<HRMyLeavesResponse> => {
  const data = await apiClient.get<{
    leaves?: any[];
    leaveAllowance?: number;
    approvedUsedDays?: number;
    unpaidUsedDays?: number;
  }>('/hr/leave/my');
  const leaves: LeaveRecord[] = (
    Array.isArray(data?.leaves) ? data.leaves : []
  ).map(lv => ({
    _id: String(lv._id),
    leaveType:
      lv.leaveType === 'Casual' ||
      lv.leaveType === 'Sick' ||
      lv.leaveType === 'Earned'
        ? lv.leaveType
        : 'Other',
    reason: String(lv.reason || ''),
    fromDate: toISTDateKey(lv.fromDate),
    toDate: toISTDateKey(lv.toDate),
    totalDays: Number(lv.totalDays) || 1,
    halfDay: Boolean(lv.halfDay),
    halfDayType:
      lv.halfDayType === 'first_half' || lv.halfDayType === 'second_half'
        ? lv.halfDayType
        : null,
    status:
      lv.status === 'Approved' ||
      lv.status === 'Rejected' ||
      lv.status === 'Cancelled'
        ? lv.status
        : 'Pending',
    approvalRemarks: lv.approvalRemarks ? String(lv.approvalRemarks) : undefined,
    appliedAt: lv.appliedAt ? String(lv.appliedAt) : new Date().toISOString(),
  }));
  const leaveAllowance = Number.isFinite(data?.leaveAllowance)
    ? Number(data.leaveAllowance)
    : 12;
  const approvedUsedDays = Number.isFinite(data?.approvedUsedDays)
    ? Number(data.approvedUsedDays)
    : leaves
        .filter(l => l.status === 'Approved')
        .reduce((s, l) => s + (Number(l.totalDays) || 0), 0);
  const unpaidUsedDays = Number.isFinite(data?.unpaidUsedDays)
    ? Number(data.unpaidUsedDays)
    : Math.max(0, approvedUsedDays - leaveAllowance);

  return {
    leaves,
    leaveAllowance,
    remainingPaidLeaves: Math.max(0, leaveAllowance - approvedUsedDays),
    approvedUsedDays,
    unpaidUsedDays,
  };
};

export const applyHRLeaveApi = async (payload: {
  fromDate: string;
  toDate: string;
  leaveType: LeaveType;
  reason: string;
  halfDay: boolean;
  halfDayType?: HalfDayType | null;
}): Promise<LeaveRecord> => {
  if (!payload.reason.trim() || !payload.fromDate || !payload.toDate) {
    throw new Error('reason, fromDate and toDate are required');
  }
  const created = await apiClient.post<any>('/hr/leave/apply', {
    fromDate: payload.fromDate,
    toDate: payload.toDate,
    leaveType: payload.leaveType || 'Other',
    reason: payload.reason.trim(),
    halfDay: Boolean(payload.halfDay),
    halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
  });
  return {
    _id: String(created._id),
    leaveType: payload.leaveType || 'Other',
    reason: String(created.reason || payload.reason),
    fromDate: toISTDateKey(created.fromDate || payload.fromDate),
    toDate: toISTDateKey(created.toDate || payload.toDate),
    totalDays: Number(created.totalDays) || (payload.halfDay ? 0.5 : 1),
    halfDay: Boolean(created.halfDay),
    halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    status: 'Pending',
    appliedAt: created.appliedAt
      ? String(created.appliedAt)
      : new Date().toISOString(),
  };
};

export const updateHRMyLeaveApi = async (
  id: string,
  payload: {
    fromDate?: string;
    toDate?: string;
    leaveType?: LeaveType;
    reason?: string;
    halfDay?: boolean;
    halfDayType?: HalfDayType | null;
  },
): Promise<LeaveRecord> => {
  const updated = await apiClient.patch<any>(
    `/hr/leave/${encodeURIComponent(id)}`,
    payload,
  );
  return {
    _id: String(updated._id),
    leaveType: (updated.leaveType as LeaveType) || payload.leaveType || 'Other',
    reason: String(updated.reason || payload.reason || ''),
    fromDate: toISTDateKey(updated.fromDate || payload.fromDate),
    toDate: toISTDateKey(updated.toDate || payload.toDate),
    totalDays: Number(updated.totalDays) || 1,
    halfDay: Boolean(updated.halfDay),
    halfDayType: updated.halfDayType || null,
    status: updated.status || 'Pending',
    appliedAt: updated.appliedAt
      ? String(updated.appliedAt)
      : new Date().toISOString(),
  };
};

export const getHRManagedLeavesApi = async (): Promise<
  HRManagedLeaveItem[]
> => {
  const data = await apiClient.get<any[]>('/hr/manage/leaves');
  return (Array.isArray(data) ? data : []).map(lv => ({
    _id: String(lv._id),
    user: {
      _id: String(lv.user?._id || ''),
      name: String(lv.user?.name || 'Employee'),
      role: normalizeManagedRole(lv.user?.role, lv.user?.position),
      position: String(lv.user?.position || ''),
      department: String(lv.user?.department || ''),
    },
    leaveType:
      lv.leaveType === 'Casual' ||
      lv.leaveType === 'Sick' ||
      lv.leaveType === 'Earned'
        ? lv.leaveType
        : 'Other',
    fromDate: toISTDateKey(lv.fromDate),
    toDate: toISTDateKey(lv.toDate),
    totalDays: Number(lv.totalDays) || 1,
    halfDay: Boolean(lv.halfDay),
    halfDayType: lv.halfDayType || null,
    reason: String(lv.reason || ''),
    status:
      lv.status === 'Approved' ||
      lv.status === 'Rejected' ||
      lv.status === 'Cancelled'
        ? lv.status
        : 'Pending',
    approvalRemarks: lv.approvalRemarks ? String(lv.approvalRemarks) : undefined,
    appliedAt: lv.appliedAt ? String(lv.appliedAt) : new Date().toISOString(),
  }));
};

export const updateHRManagedLeaveStatusApi = async (
  id: string,
  status: 'Approved' | 'Rejected',
  remarks = '',
): Promise<HRManagedLeaveItem> => {
  const updated = await apiClient.put<any>(
    `/hr/manage/leave/${encodeURIComponent(id)}/status`,
    { status, remarks: remarks.trim() },
  );
  return {
    _id: String(updated._id),
    user: {
      _id: String(updated.user?._id || updated.user || ''),
      name: String(updated.user?.name || 'Employee'),
      role: normalizeManagedRole(updated.user?.role, updated.user?.position),
      position: String(updated.user?.position || ''),
      department: String(updated.user?.department || ''),
    },
    leaveType: updated.leaveType || 'Other',
    fromDate: toISTDateKey(updated.fromDate),
    toDate: toISTDateKey(updated.toDate),
    totalDays: Number(updated.totalDays) || 1,
    halfDay: Boolean(updated.halfDay),
    halfDayType: updated.halfDayType || null,
    reason: String(updated.reason || ''),
    status: updated.status || status,
    approvalRemarks: updated.approvalRemarks
      ? String(updated.approvalRemarks)
      : remarks.trim() || undefined,
    appliedAt: updated.appliedAt
      ? String(updated.appliedAt)
      : new Date().toISOString(),
  };
};

// ---------------- 8. HR Generate Letter ----------------

export const getHRLetterUsersApi = async (): Promise<
  { _id: string; name: string; email: string; salary: number }[]
> => {
  const data = await apiClient.get<any[]>('/hr/users');
  return (Array.isArray(data) ? data : []).map(u => ({
    _id: String(u._id || ''),
    name: String(u.name || ''),
    email: String(u.email || ''),
    salary: Number(u.salary) || 0,
  }));
};

export const getHRSentLettersApi = async (): Promise<HRSentLetterLog[]> => [];

export const sendHRLetterApi = async (payload: {
  recipientName: string;
  recipientEmail: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  previewText?: string;
}): Promise<HRSentLetterLog> => {
  if (!payload.recipientEmail.trim() || !payload.recipientName.trim()) {
    throw new Error('Recipient name and email are required');
  }
  const fd = new FormData();
  fd.append('to', payload.recipientEmail.trim());
  fd.append(
    'subject',
    `${payload.category} - ${payload.position} (${payload.employeeType})`,
  );
  fd.append(
    'body',
    payload.previewText ||
      `Dear ${payload.recipientName},\n\nPlease find your ${payload.category} for ${payload.position}.`,
  );
  await apiClient.post('/hr/send-letter', fd);
  return {
    _id: `letter-${Date.now()}`,
    recipientName: payload.recipientName.trim(),
    recipientEmail: payload.recipientEmail.trim(),
    employeeType: payload.employeeType,
    category: payload.category,
    position: payload.position,
    sentAt: new Date().toISOString(),
  };
};

export const exportHRLetterPdfApi = async (payload: {
  recipientName: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  previewText?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  const safeName = (payload.recipientName || 'Employee').replace(/\s+/g, '_');
  const fileName = `${safeName}_${payload.category.replace(/\s+/g, '_')}.pdf`;
  const html = `<html><body style="font-family:sans-serif;padding:24px;"><h2>${payload.category}</h2><p><strong>${payload.position} (${payload.employeeType})</strong></p><pre style="white-space:pre-wrap;font-family:sans-serif;">${payload.previewText || ''}</pre></body></html>`;
  const filePath = await generatePdfFromHtml({ html, fileName });
  return shareLocalFile({
    filePath,
    mimeType: 'application/pdf',
    title: payload.category,
    fileName,
  });
};

export const exportHRLetterDocApi = async (payload: {
  recipientName: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  previewText?: string;
}): Promise<{ filePath: string; shared: boolean }> => {
  const safeName = (payload.recipientName || 'Employee').replace(/\s+/g, '_');
  return saveAndShareTextFile({
    content: `${payload.category} (${payload.position} - ${payload.employeeType})\n\n${payload.previewText || ''}`,
    fileName: `${safeName}_${payload.category.replace(/\s+/g, '_')}.doc`,
    mimeType: 'application/msword',
  });
};

// ---------------- 9. HR Hiring ----------------

const mapHiringCandidate = (raw: any): HRHiringCandidate => {
  const rawInterviewers = Array.isArray(raw.interviewers)
    ? raw.interviewers
    : Array.isArray(raw.assignedInterviewers)
      ? raw.assignedInterviewers
      : [];
  const assignedInterviewerIds = Array.isArray(raw.assignedInterviewerIds)
    ? raw.assignedInterviewerIds.map(String)
    : rawInterviewers.map((iv: any) =>
        String(typeof iv === 'string' ? iv : iv?._id || ''),
      );
  const decisions = Array.isArray(raw.decisions)
    ? raw.decisions
    : rawInterviewers
        .filter((iv: any) => typeof iv === 'object' && iv)
        .map((iv: any) => ({
          interviewerId: String(iv._id || ''),
          interviewerName: String(iv.name || 'Interviewer'),
          role: String(iv.position || iv.role || 'Interviewer'),
          decision: iv.decision || 'Pending',
          remarks: iv.notes ? String(iv.notes) : undefined,
        }));

  return {
    _id: String(raw._id),
    name: String(raw.name || ''),
    email: String(raw.email || ''),
    phone: String(raw.phone || ''),
    role: String(raw.role || ''),
    source: raw.source || 'LinkedIn',
    status: (raw.status as HRHiringStatus) || 'New',
    interviewDate: raw.interviewDate ? toISTDateKey(raw.interviewDate) : '',
    resumeName: raw.resumeName ? String(raw.resumeName) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
    assignedInterviewerIds,
    decisions,
    lastEmailSent: raw.lastEmailSent,
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
  };
};

export const getHRHiringCandidatesApi = async (): Promise<
  HRHiringCandidate[]
> => {
  const data = await apiClient.get<any[]>('/hr/hiring/candidates');
  return (Array.isArray(data) ? data : []).map(mapHiringCandidate);
};

export const getHRHiringVacanciesApi = async (): Promise<HRHiringVacancy[]> => {
  const data = await apiClient.get<any[]>('/vacancies');
  return (Array.isArray(data) ? data : []).map(v => ({
    _id: String(v._id),
    title: String(v.positionTitle || v.jobRole || v.title || 'Vacancy'),
    department: String(v.department || ''),
    openings: Math.max(
      0,
      (Number(v.numberOfEmployeesRequired) || 1) -
        (Number(v.hiredEmployeesCount) || 0),
    ),
    priority:
      v.priorityLevel === 'Low' || v.priorityLevel === 'High'
        ? v.priorityLevel
        : 'Medium',
    status: v.status === 'Closed' ? 'Closed' : 'Open',
  }));
};

export const getHREligibleInterviewersApi = async (): Promise<
  HRInterviewerOption[]
> => {
  const data = await apiClient.get<any[]>('/hr/hiring/interviewers');
  return (Array.isArray(data) ? data : []).map(i => {
    const r = String(i.role || '').toLowerCase();
    const p = String(i.position || '').toLowerCase();
    const role: HRInterviewerOption['role'] =
      r === 'admin'
        ? 'admin'
        : r === 'hr'
          ? 'hr'
          : r === 'tech_lead' || p === 'tech lead' || p === 'technical lead'
            ? 'tech_lead'
            : 'team_lead';
    return {
      _id: String(i._id || ''),
      name: String(i.name || ''),
      role,
      position: String(i.position || ''),
    };
  });
};

export const parseHRResumeApi = async (
  fileName: string,
  file?: PickedDocumentFile,
): Promise<{
  fileName: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
}> => {
  let targetFile = file;
  if (!targetFile?.uri) {
    const picked = await pickDocumentFiles(false);
    if (picked.length === 0) {
      return { fileName: '', name: '', email: '', phone: '', notes: '' };
    }
    targetFile = picked[0];
  }
  const fd = new FormData();
  fd.append('resume', {
    uri: targetFile.uri,
    name: targetFile.name || fileName || 'resume.pdf',
    type: targetFile.type || 'application/pdf',
  } as unknown as Blob);
  const res = await apiClient.post<any>('/hr/hiring/parse-resume', fd);
  return {
    fileName: targetFile.name || fileName,
    name: String(res?.name || ''),
    email: String(res?.email || ''),
    phone: String(res?.phone || ''),
    notes: String(res?.notes || ''),
  };
};

export const createHRHiringCandidateApi = async (
  payload: any,
): Promise<HRHiringCandidate> => {
  const res = await apiClient.post<any>('/hr/hiring/candidates', payload);
  return mapHiringCandidate(res?.candidate || res);
};

export const updateHRHiringCandidateApi = async (
  id: string,
  payload: any,
): Promise<HRHiringCandidate> => {
  const res = await apiClient.put<any>(
    `/hr/hiring/candidates/${encodeURIComponent(id)}`,
    payload,
  );
  return mapHiringCandidate(res?.candidate || res);
};

export const assignHRInterviewersApi = async (
  id: string,
  interviewerIds: string[],
  interviewDate?: string,
): Promise<HRHiringCandidate> => {
  const res = await apiClient.put<any>(
    `/hr/hiring/candidates/${encodeURIComponent(id)}`,
    { interviewers: interviewerIds, ...(interviewDate ? { interviewDate } : {}) },
  );
  return mapHiringCandidate(res?.candidate || res);
};

export const sendHRHiringEmailApi = async (
  candidateId: string,
  subject: string,
  body: string,
  newStatus?: HRHiringStatus,
): Promise<HRHiringCandidate> => {
  const fd = new FormData();
  fd.append('subject', subject);
  fd.append('body', body);
  if (newStatus) fd.append('status', newStatus);
  const res = await apiClient.post<any>(
    `/hr/hiring/candidates/${encodeURIComponent(candidateId)}/email`,
    fd,
  );
  return mapHiringCandidate(res?.candidate || { _id: candidateId, lastEmailSent: { subject, sentAt: new Date().toISOString() } });
};

// ---------------- 10. HR Profile Verification ----------------

export const getHRVerificationUsersApi = async (): Promise<
  HRVerificationUser[]
> => {
  const data = await apiClient.get<any[]>('/hr/verification/employees');
  return (Array.isArray(data) ? data : []).map(u => ({
    _id: String(u._id),
    name: String(u.name || 'Employee'),
    email: String(u.email || ''),
    employeeId: String(u.employeeId || ''),
    role: normalizeManagedRole(u.role, u.position),
    position: String(u.position || ''),
    department: String(u.department || ''),
    joinedDate: u.dateOfJoining ? toISTDateKey(u.dateOfJoining) : '',
    profileVerified: Boolean(u.profileVerified),
    documents: u.documents || {},
  }));
};

export const verifyHRUserDocumentApi = async (
  userId: string,
  docKey: HRDocumentKey,
  verified: boolean,
  rejectionReason = '',
): Promise<HRVerificationUser> => {
  const path = verified
    ? `/hr/verification/${encodeURIComponent(userId)}/document/${encodeURIComponent(docKey)}`
    : rejectionReason.trim()
      ? `/hr/verification/${encodeURIComponent(userId)}/document/${encodeURIComponent(docKey)}`
      : `/hr/verification/${encodeURIComponent(userId)}/document/${encodeURIComponent(docKey)}/unverify`;

  const res = await apiClient.patch<any>(path, {
    verified,
    ...(rejectionReason.trim() ? { rejectionReason: rejectionReason.trim() } : {}),
  });
  const u = res?.user || res;
  return {
    _id: String(u._id || userId),
    name: String(u.name || 'Employee'),
    email: String(u.email || ''),
    employeeId: String(u.employeeId || ''),
    role: normalizeManagedRole(u.role, u.position),
    position: String(u.position || ''),
    department: String(u.department || ''),
    joinedDate: u.dateOfJoining ? toISTDateKey(u.dateOfJoining) : '',
    profileVerified: Boolean(u.profileVerified),
    documents: u.documents || {},
  };
};

// ---------------- 11. HR Profile ----------------

const mapHRProfile = (u: any): HRProfileData => ({
  _id: String(u._id),
  name: String(u.name || 'HR Manager'),
  email: String(u.email || ''),
  employeeId: String(u.employeeId || ''),
  role: String(u.role || 'hr'),
  position: String(u.position || 'HR'),
  department: String(u.department || 'HR'),
  phone: String(u.phone || ''),
  address: String(u.address || ''),
  bankName: String(u.bankName || u.documents?.bankName || ''),
  bankIFSC: String(u.bankIFSC || u.documents?.bankIFSC || ''),
  bankAccountNumber: String(
    u.bankAccount || u.documents?.bankAccountNumber || '',
  ),
  panNumber: String(u.panNumber || u.documents?.panNumber || ''),
  pfNumber: String(u.pfNumber || ''),
  uanNumber: String(u.uanNumber || ''),
  isMarried: Boolean(u.isMarried),
  marriageAnniversary: u.marriageAnniversary
    ? toISTDateKey(u.marriageAnniversary)
    : '',
  profileVerified: Boolean(u.profileVerified),
  reportingManager: u.reportingManager?._id
    ? {
        name: String(u.reportingManager.name || ''),
        position: String(
          u.reportingManager.position || u.reportingManager.role || '',
        ),
      }
    : undefined,
  administrativeReporting: u.administrativeReporting?._id
    ? {
        name: String(u.administrativeReporting.name || ''),
        position: String(
          u.administrativeReporting.position ||
            u.administrativeReporting.role ||
            '',
        ),
      }
    : undefined,
  documents: u.documents || {},
});

export const getHRProfileApi = async (): Promise<HRProfileData> => {
  const u = await apiClient.get<any>('/hr/profile');
  return mapHRProfile(u);
};

export const updateHRProfileApi = async (
  patch: Partial<HRProfileData>,
  _uploadedKeys?: HRDocumentKey[],
  pickedFiles?: Partial<Record<HRDocumentKey, PickedDocumentFile>>,
): Promise<HRProfileData> => {
  const fd = new FormData();
  if (patch.phone !== undefined) fd.append('phone', patch.phone);
  if (patch.address !== undefined) fd.append('address', patch.address);
  if (patch.bankIFSC !== undefined) fd.append('bankIFSC', patch.bankIFSC);
  if (patch.bankAccountNumber !== undefined) {
    fd.append('bankAccountNumber', patch.bankAccountNumber);
  }
  if (pickedFiles) {
    (Object.keys(pickedFiles) as HRDocumentKey[]).forEach(key => {
      const file = pickedFiles[key];
      if (file?.uri) {
        fd.append(key, {
          uri: file.uri,
          name: file.name || `${key}.pdf`,
          type: file.type || 'application/octet-stream',
        } as unknown as Blob);
      }
    });
  }
  const res = await apiClient.put<{ user: any }>('/hr/profile', fd);
  return mapHRProfile(res.user);
};
