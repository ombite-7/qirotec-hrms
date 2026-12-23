import {
  AttendanceRecord,
  BreakSession,
  CelebrationsResponse,
  EmployeeDocumentKey,
  EmployeeProfile,
  HalfDayType,
  HolidayRecord,
  LeaveRecord,
  LeaveType,
  TaskAttachment,
  TaskStatus,
  WorkLogEntry,
  WorkLogStatus,
} from '../mockEmployeeService';
import {
  InterviewDecisionValue,
  LeaderAnalyticsData,
  LeaderAnalyticsPeriod,
  LeaderAssignedInterviewItem,
  LeaderAssignedTaskItem,
  LeaderDashboardSummary,
  LeaderDirectoryEmployee,
  LeaderEmployeeOption,
  LeaderMyLeavesResponse,
  LeaderProjectItem,
  LeaderProjectStatus,
  LeaderTeamItem,
  LeaderVacancyItem,
  LeaderWorkLogRecord,
  TeamAttendanceResponse,
  TeamLeaveItem,
  TeamMemberAttendanceItem,
  VacancyEmploymentType,
  VacancyPriorityLevel,
} from '../mockLeaderService';
import { apiClient } from './apiClient';
import {
  getEmployeeProfileApi,
  UploadableFilePart,
  updateEmployeeProfileApi,
} from './employeeApi';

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
  total_working_minutes?: number;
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
    _id: String(rec._id || `att-${fallbackDate || Date.now()}`),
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

// ---------------- Dashboard ----------------

export const getLeaderDashboardSummaryApi =
  async (): Promise<LeaderDashboardSummary> => {
    const [summary, interviews, tasks] = await Promise.all([
      apiClient.get<{
        teamMembers?: number;
        tasksAssigned?: number;
        projectsUnderLeader?: number;
        leaderName?: string;
      }>('/leader/dashboard'),
      apiClient
        .get<Array<{ _id?: string; interviewStatus?: string }>>(
          '/leader/hiring/assigned-interviews',
        )
        .catch(() => []),
      apiClient
        .get<
          Array<{
            _id?: string;
            description?: string;
            project?: { _id?: string; name?: string } | null;
            assignedTo?: {
              _id?: string;
              name?: string;
              email?: string;
              position?: string;
            } | null;
            status?: string;
            assignedAt?: string;
            deadline?: string;
          }>
        >('/leader/my-assigned-tasks')
        .catch(() => []),
    ]);

    const scheduledIds = new Set(
      (Array.isArray(interviews) ? interviews : [])
        .filter(i => i?.interviewStatus === 'Scheduled')
        .map(i => String(i._id || '')),
    );

    const recentTasks = (Array.isArray(tasks) ? tasks : []).slice(0, 5).map(t => ({
      _id: String(t._id || ''),
      description: String(t.description || ''),
      project: t.project?._id
        ? { _id: String(t.project._id), name: String(t.project.name || '') }
        : undefined,
      assignedTo: t.assignedTo?._id
        ? {
            _id: String(t.assignedTo._id),
            name: String(t.assignedTo.name || 'Member'),
            email: t.assignedTo.email,
            position: t.assignedTo.position,
          }
        : undefined,
      status: (t.status === 'R&D' ||
      t.status === 'Development' ||
      t.status === 'Under Testing' ||
      t.status === 'In Progress' ||
      t.status === 'Completed'
        ? t.status
        : 'Pending') as LeaderDashboardSummary['recentTasks'][number]['status'],
      assignedAt: t.assignedAt ? String(t.assignedAt) : new Date().toISOString(),
      deadline: t.deadline ? String(t.deadline) : undefined,
    }));

    return {
      teamMembers: Number(summary?.teamMembers) || 0,
      tasksAssigned: Number(summary?.tasksAssigned) || 0,
      scheduledInterviewCount: scheduledIds.size,
      recentTasks,
    };
  };

export const getLeaderDashboardAnalyticsApi = async (
  period: LeaderAnalyticsPeriod = 'daily',
): Promise<LeaderAnalyticsData> => {
  const data = await apiClient.get<{
    projects?: {
      total?: number;
      completed?: number;
      ongoing?: number;
      details?: Array<{
        _id?: string;
        name?: string;
        startDate?: string;
        expectedCompletionDate?: string;
        status?: string;
        assignedEmployees?: string[];
      }>;
    };
    attendance?: Array<{ name?: string; count?: number }>;
    positions?: Array<{
      position?: string;
      name?: string;
      count?: number;
      percentage?: number;
    }>;
  }>(`/leader/dashboard-analytics?period=${encodeURIComponent(period)}&department=all`);

  const attendanceMap = new Map<
    'Present' | 'Absent' | 'Late' | 'Leave',
    number
  >([
    ['Present', 0],
    ['Absent', 0],
    ['Late', 0],
    ['Leave', 0],
  ]);

  (Array.isArray(data?.attendance) ? data.attendance : []).forEach(a => {
    const rawName = String(a.name || '');
    const key: 'Present' | 'Absent' | 'Late' | 'Leave' =
      rawName === 'On Leave' || rawName === 'Leave'
        ? 'Leave'
        : rawName === 'Half Day' || rawName === 'Late'
          ? 'Late'
          : rawName === 'Absent'
            ? 'Absent'
            : 'Present';
    attendanceMap.set(key, (attendanceMap.get(key) || 0) + (Number(a.count) || 0));
  });

  return {
    period,
    projects: {
      total: Number(data?.projects?.total) || 0,
      completed: Number(data?.projects?.completed) || 0,
      ongoing: Number(data?.projects?.ongoing) || 0,
      details: (Array.isArray(data?.projects?.details)
        ? data.projects!.details
        : []
      ).map(d => ({
        _id: String(d._id || ''),
        name: String(d.name || 'Project'),
        startDate: d.startDate ? String(d.startDate) : '',
        expectedCompletionDate: d.expectedCompletionDate
          ? String(d.expectedCompletionDate)
          : '',
        status: d.status === 'Completed' ? 'Completed' : 'Ongoing',
        assignedEmployees: Array.isArray(d.assignedEmployees)
          ? d.assignedEmployees.map(String)
          : [],
      })),
    },
    attendance: Array.from(attendanceMap.entries()).map(([name, count]) => ({
      name,
      count,
    })),
    positions: (Array.isArray(data?.positions) ? data.positions : []).map(p => ({
      name: String(p.position || p.name || ''),
      count: Number(p.count) || 0,
    })),
  };
};

// ---------------- Attendance (Self & Team) ----------------

export const getLeaderAttendanceByDateApi = async (
  date: string,
): Promise<AttendanceRecord | null> => {
  const res = await apiClient.get<BackendAttendanceRecord | null>(
    `/leader/attendance?date=${encodeURIComponent(date)}`,
  );
  return mapAttendanceRecord(res, date);
};

export const getLeaderAttendanceRangeApi = async (
  start: string,
  end: string,
): Promise<AttendanceRecord[]> => {
  const res = await apiClient.get<
    Record<string, BackendAttendanceRecord> | BackendAttendanceRecord[]
  >(
    `/leader/attendance?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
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

export const leaderCheckInApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/leader/attendance/checkin');
  return mapAttendanceRecord(res?.attendance || res);
};

export const leaderCheckOutApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/leader/attendance/checkout');
  return mapAttendanceRecord(res?.attendance || res);
};

export const leaderStartBreakApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/leader/attendance/break/start');
  return mapAttendanceRecord(res?.attendance || res);
};

export const leaderEndBreakApi = async (): Promise<AttendanceRecord | null> => {
  const res = await apiClient.post<{
    attendance?: BackendAttendanceRecord;
  } & BackendAttendanceRecord>('/leader/attendance/break/end');
  return mapAttendanceRecord(res?.attendance || res);
};

export const getLeaderHolidaysRangeApi = async (
  start: string,
  end: string,
): Promise<HolidayRecord[]> => {
  const data = await apiClient.get<
    Array<{ _id?: string; date?: string; description?: string; type?: string }>
  >(
    `/leader/holidays?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
  );
  return (Array.isArray(data) ? data : []).map(h => ({
    _id: h._id ? String(h._id) : undefined,
    date: toISTDateKey(h.date),
    description: String(h.description || 'Holiday'),
    type: h.type === 'WEEKEND' ? 'WEEKEND' : 'CUSTOM',
  }));
};

export const getLeaderCelebrationsApi =
  async (): Promise<CelebrationsResponse> => {
    const res = await apiClient.get<Partial<CelebrationsResponse>>(
      '/leader/celebrations/today',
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

export const getLeaderMyLeavesForCalendarApi = async (): Promise<
  LeaveRecord[]
> => {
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
  >('/leader/leave/my');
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

export const getLeaderTeamAttendanceApi = async (
  date: string,
): Promise<TeamAttendanceResponse> => {
  const data = await apiClient.get<
    Array<{
      _id?: string;
      employeeId?: string;
      name?: string;
      email?: string;
      position?: string;
      department?: string;
      status?: string;
      isOnHoliday?: boolean;
      attendance?: BackendAttendanceRecord | null;
    }>
  >(`/leader/team-attendance?date=${encodeURIComponent(date)}`);

  const employees: TeamMemberAttendanceItem[] = (
    Array.isArray(data) ? data : []
  ).map(item => {
    const att = item.attendance;
    const mappedStatus: TeamMemberAttendanceItem['status'] =
      item.status === 'Late' ||
      item.status === 'Leave' ||
      item.status === 'Absent'
        ? item.status
        : item.status === 'Early Checkout' ||
            item.status === 'Over-time' ||
            item.status === 'Present'
          ? 'Present'
          : att?.checkIn
            ? 'Present'
            : 'Absent';

    return {
      _id: String(item._id || ''),
      employeeId: String(item.employeeId || ''),
      name: String(item.name || 'Employee'),
      email: String(item.email || ''),
      position: String(item.position || ''),
      department: String(item.department || ''),
      status: mappedStatus,
      checkIn: att?.checkIn ? String(att.checkIn) : null,
      checkOut: att?.checkOut ? String(att.checkOut) : null,
      total_working_minutes: Number(att?.total_working_minutes) || 0,
      isOnHoliday: Boolean(item.isOnHoliday),
    };
  });

  const summary = {
    total: employees.length,
    presentCount: employees.filter(e => e.status === 'Present').length,
    lateCount: employees.filter(e => e.status === 'Late').length,
    leaveCount: employees.filter(e => e.status === 'Leave').length,
    absentCount: employees.filter(e => e.status === 'Absent').length,
    holidayCount: employees.filter(e => e.isOnHoliday).length,
  };

  return {
    date,
    isOnHoliday: employees.length > 0 && employees.every(e => e.isOnHoliday),
    summary,
    employees,
  };
};

// ---------------- Employee Management (Contact Employee) ----------------

export const getLeaderContactDirectoryApi = async (
  query = '',
): Promise<LeaderDirectoryEmployee[]> => {
  const trimmed = query.trim();
  const suffix = trimmed ? `?query=${encodeURIComponent(trimmed)}` : '';
  const data = await apiClient.get<LeaderDirectoryEmployee[]>(
    `/leader/contact${suffix}`,
  );
  return (Array.isArray(data) ? data : []).map(emp => ({
    _id: String(emp._id),
    name: String(emp.name || 'Employee'),
    email: String(emp.email || ''),
    phone: emp.phone ? String(emp.phone) : undefined,
    address: emp.address ? String(emp.address) : undefined,
    position: emp.position ? String(emp.position) : undefined,
    department: emp.department ? String(emp.department) : undefined,
    dateOfBirth: emp.dateOfBirth ? String(emp.dateOfBirth) : undefined,
    dateOfJoining: emp.dateOfJoining ? String(emp.dateOfJoining) : undefined,
    role: emp.role ? String(emp.role) : undefined,
    isActive: emp.isActive,
  }));
};

// ---------------- Teams ----------------

interface BackendTeamItem {
  _id: string;
  name?: string;
  leader?: { _id?: string; name?: string } | null;
  members?: Array<{
    _id?: string;
    name?: string;
    email?: string;
    employeeId?: string;
    position?: string;
    department?: string;
  }>;
}

const mapLeaderTeam = (t: BackendTeamItem): LeaderTeamItem => ({
  _id: String(t._id),
  name: String(t.name || 'Team'),
  leader: {
    _id: String(t.leader?._id || ''),
    name: String(t.leader?.name || 'Leader'),
  },
  members: (Array.isArray(t.members) ? t.members : []).map(m => ({
    _id: String(m._id || ''),
    name: String(m.name || 'Member'),
    email: String(m.email || ''),
    employeeId: String(m.employeeId || ''),
    position: String(m.position || ''),
    department: String(m.department || ''),
  })),
});

export const getLeaderTeamsApi = async (): Promise<LeaderTeamItem[]> => {
  const data = await apiClient.get<BackendTeamItem[]>('/leader/all-teams');
  return (Array.isArray(data) ? data : []).map(mapLeaderTeam);
};

export const getLeaderAllEmployeesApi = async (): Promise<
  LeaderEmployeeOption[]
> => {
  const data = await apiClient.get<
    Array<{
      _id?: string;
      name?: string;
      email?: string;
      employeeId?: string;
      position?: string;
      department?: string;
    }>
  >('/leader/all-employees');
  return (Array.isArray(data) ? data : []).map(e => ({
    _id: String(e._id || ''),
    name: String(e.name || 'Employee'),
    email: String(e.email || ''),
    employeeId: String(e.employeeId || ''),
    position: String(e.position || ''),
    department: String(e.department || ''),
  }));
};

export const createLeaderTeamApi = async (payload: {
  name: string;
  members: string[];
}): Promise<LeaderTeamItem> => {
  if (!payload.name.trim()) throw new Error('Team name is required');
  if (payload.members.length === 0) {
    throw new Error('Select at least one employee');
  }
  const created = await apiClient.post<BackendTeamItem>('/leader/teams', {
    name: payload.name.trim(),
    members: payload.members,
  });
  return mapLeaderTeam(created);
};

export const updateLeaderTeamApi = async (
  id: string,
  payload: { name: string; members: string[] },
): Promise<LeaderTeamItem> => {
  if (!payload.name.trim()) throw new Error('Team name is required');
  if (payload.members.length === 0) {
    throw new Error('Select at least one employee');
  }
  const updated = await apiClient.put<BackendTeamItem>(
    `/leader/teams/${encodeURIComponent(id)}`,
    {
      name: payload.name.trim(),
      members: payload.members,
    },
  );
  return mapLeaderTeam(updated);
};

export const deleteLeaderTeamApi = async (id: string): Promise<void> => {
  await apiClient.delete(`/leader/teams/${encodeURIComponent(id)}`);
};

// ---------------- Projects ----------------

interface BackendProjectItem {
  _id: string;
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  completion?: number;
  totalTasks?: number;
  completedTasks?: number;
  assignedTeams?: Array<{ _id?: string; name?: string } | string>;
}

const mapLeaderProject = (p: BackendProjectItem): LeaderProjectItem => {
  const status: LeaderProjectStatus =
    p.status === 'To Do' ||
    p.status === 'Planning' ||
    p.status === 'In Progress' ||
    p.status === 'On Hold' ||
    p.status === 'Completed' ||
    p.status === 'Cancelled'
      ? p.status
      : 'Planning';
  return {
    _id: String(p._id),
    name: String(p.name || 'Project'),
    description: p.description ? String(p.description) : '',
    startDate: p.startDate ? toISTDateKey(p.startDate) : null,
    endDate: p.endDate ? toISTDateKey(p.endDate) : null,
    status,
    completion: Math.max(
      0,
      Math.min(100, Math.round(Number(p.completion) || 0)),
    ),
    totalTasks: typeof p.totalTasks === 'number' ? p.totalTasks : undefined,
    completedTasks:
      typeof p.completedTasks === 'number' ? p.completedTasks : undefined,
    assignedTeams: (Array.isArray(p.assignedTeams) ? p.assignedTeams : []).map(
      t =>
        typeof t === 'string'
          ? { _id: t, name: 'Team' }
          : { _id: String(t._id || ''), name: String(t.name || 'Team') },
    ),
  };
};

export const getLeaderProjectsApi = async (): Promise<LeaderProjectItem[]> => {
  const data = await apiClient.get<BackendProjectItem[]>('/leader/projects');
  return (Array.isArray(data) ? data : []).map(mapLeaderProject);
};

export const createLeaderProjectApi = async (payload: {
  name: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  status?: LeaderProjectStatus;
  completion?: number;
  assignedTeams?: string[];
}): Promise<LeaderProjectItem> => {
  if (!payload.name.trim()) throw new Error('Project name is required');
  const created = await apiClient.post<BackendProjectItem>('/leader/projects', {
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    startDate: payload.startDate || undefined,
    endDate: payload.endDate || undefined,
    status: payload.status || 'Planning',
    completion: Number(payload.completion) || 0,
    assignedTeams: payload.assignedTeams || [],
  });
  return mapLeaderProject(created);
};

export const updateLeaderProjectApi = async (
  id: string,
  payload: {
    name: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    status?: LeaderProjectStatus;
    completion?: number;
    assignedTeams?: string[];
  },
): Promise<LeaderProjectItem> => {
  if (!payload.name.trim()) throw new Error('Project name is required');
  const updated = await apiClient.put<BackendProjectItem>(
    `/leader/projects/${encodeURIComponent(id)}`,
    {
      name: payload.name.trim(),
      description: payload.description?.trim() || '',
      startDate: payload.startDate || undefined,
      endDate: payload.endDate || undefined,
      status: payload.status || 'Planning',
      completion: Number(payload.completion) || 0,
      assignedTeams: payload.assignedTeams || [],
    },
  );
  return mapLeaderProject(updated);
};

export const updateLeaderProjectStatusApi = async (
  id: string,
  status: LeaderProjectStatus,
): Promise<LeaderProjectItem> => {
  const updated = await apiClient.patch<BackendProjectItem>(
    `/leader/projects/${encodeURIComponent(id)}/status`,
    { status },
  );
  return mapLeaderProject(updated);
};

export const deleteLeaderProjectApi = async (id: string): Promise<void> => {
  await apiClient.delete(`/leader/projects/${encodeURIComponent(id)}`);
};

// ---------------- Batch 2: Assigned Task ----------------

interface BackendLeaderTask {
  _id: string;
  description?: string;
  project?: { _id?: string; name?: string } | string | null;
  assignedTo?: {
    _id?: string;
    name?: string;
    email?: string;
    position?: string;
  } | null;
  status?: string;
  assignedAt?: string;
  deadline?: string;
  completedAt?: string;
  completionDescription?: string;
  deployedLink?: string;
  referenceUrl?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachments?: Array<{ url?: string; name?: string }>;
}

const normalizeTaskStatus = (raw?: string): TaskStatus => {
  if (
    raw === 'Pending' ||
    raw === 'R&D' ||
    raw === 'Development' ||
    raw === 'Under Testing' ||
    raw === 'In Progress' ||
    raw === 'Completed'
  ) {
    return raw;
  }
  return 'Pending';
};

const mapLeaderTask = (t: BackendLeaderTask): LeaderAssignedTaskItem => {
  const attachments: TaskAttachment[] = (
    Array.isArray(t.attachments) ? t.attachments : []
  )
    .filter(a => Boolean(a?.url))
    .map(a => ({
      url: String(a.url),
      name: String(a.name || 'attachment'),
    }));

  const proj =
    t.project && typeof t.project === 'object'
      ? { _id: String(t.project._id || ''), name: String(t.project.name || '') }
      : undefined;

  return {
    _id: String(t._id),
    description: String(t.description || ''),
    project: proj,
    assignedTo: t.assignedTo?._id
      ? {
          _id: String(t.assignedTo._id),
          name: String(t.assignedTo.name || 'Employee'),
          email: t.assignedTo.email,
        }
      : {
          _id: '',
          name: 'Employee',
        },
    status: normalizeTaskStatus(t.status),
    assignedAt: t.assignedAt ? String(t.assignedAt) : new Date().toISOString(),
    deadline: t.deadline ? toISTDateKey(t.deadline) : undefined,
    completionDescription: t.completionDescription
      ? String(t.completionDescription)
      : undefined,
    deployedLink: t.deployedLink ? String(t.deployedLink) : undefined,
    referenceUrl: t.referenceUrl ? String(t.referenceUrl) : undefined,
    attachments,
  };
};

export const getLeaderMyAssignedTasksApi = async (): Promise<
  LeaderAssignedTaskItem[]
> => {
  const data = await apiClient.get<BackendLeaderTask[]>(
    '/leader/my-assigned-tasks',
  );
  return (Array.isArray(data) ? data : []).map(mapLeaderTask);
};

export const getLeaderTeamMembersByProjectApi = async (
  projectId: string,
): Promise<LeaderEmployeeOption[]> => {
  const data = await apiClient.get<
    Array<{
      _id?: string;
      name?: string;
      email?: string;
      employeeId?: string;
      position?: string;
      department?: string;
      isOnHoliday?: boolean;
    }>
  >(`/leader/team-members?projectId=${encodeURIComponent(projectId)}`);
  return (Array.isArray(data) ? data : []).map(m => ({
    _id: String(m._id || ''),
    name: String(m.name || 'Employee'),
    email: String(m.email || ''),
    employeeId: String(m.employeeId || ''),
    position: String(m.position || ''),
    department: String(m.department || ''),
    isOnHoliday: Boolean(m.isOnHoliday),
  }));
};

export const assignLeaderTaskApi = async (payload: {
  description: string;
  assignedTo: string[];
  projectId?: string;
  deadline?: string | null;
  referenceUrl?: string;
  files?: UploadableFilePart[];
}): Promise<LeaderAssignedTaskItem[]> => {
  if (!payload.description.trim() || payload.assignedTo.length === 0) {
    throw new Error('Employee and task description are required');
  }
  const uploadable = (payload.files || []).filter(f => Boolean(f.uri));
  let res: { tasks?: BackendLeaderTask[] };
  if (uploadable.length > 0) {
    const fd = new FormData();
    fd.append('description', payload.description.trim());
    fd.append('assignedTo', payload.assignedTo.join(','));
    if (payload.projectId) fd.append('projectId', payload.projectId);
    if (payload.deadline) fd.append('deadline', payload.deadline);
    if (payload.referenceUrl?.trim()) {
      fd.append('referenceUrl', payload.referenceUrl.trim());
    }
    uploadable.forEach(file => {
      fd.append('attachments', {
        uri: file.uri!,
        name: file.name || 'attachment',
        type: file.type || 'application/octet-stream',
      } as unknown as Blob);
    });
    res = await apiClient.post<{ tasks?: BackendLeaderTask[] }>(
      '/leader/assign-task',
      fd,
    );
  } else {
    res = await apiClient.post<{ tasks?: BackendLeaderTask[] }>(
      '/leader/assign-task',
      {
        description: payload.description.trim(),
        assignedTo: payload.assignedTo,
        ...(payload.projectId ? { projectId: payload.projectId } : {}),
        ...(payload.deadline ? { deadline: payload.deadline } : {}),
        ...(payload.referenceUrl?.trim()
          ? { referenceUrl: payload.referenceUrl.trim() }
          : {}),
      },
    );
  }
  return (Array.isArray(res?.tasks) ? res.tasks : []).map(mapLeaderTask);
};

export const updateLeaderTaskApi = async (
  taskId: string,
  payload: {
    description?: string;
    assignedTo?: string;
    projectId?: string;
    deadline?: string | null;
    status?: TaskStatus;
    referenceUrl?: string;
  },
): Promise<LeaderAssignedTaskItem> => {
  const res = await apiClient.put<{ task: BackendLeaderTask }>(
    `/leader/tasks/${encodeURIComponent(taskId)}`,
    {
      ...(payload.description !== undefined
        ? { description: payload.description.trim() }
        : {}),
      ...(payload.assignedTo ? { assignedTo: payload.assignedTo } : {}),
      projectId: payload.projectId || '',
      ...(payload.deadline ? { deadline: payload.deadline } : {}),
      ...(payload.status ? { status: payload.status } : {}),
      ...(payload.referenceUrl !== undefined
        ? { referenceUrl: payload.referenceUrl.trim() }
        : {}),
    },
  );
  return mapLeaderTask(res.task);
};

export const deleteLeaderTaskApi = async (taskId: string): Promise<void> => {
  await apiClient.delete(`/leader/tasks/${encodeURIComponent(taskId)}`);
};

// ---------------- Batch 2: Work Activity Logs ----------------

interface BackendWorkLogEntry {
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

interface BackendLeaderWorkLog {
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
  entries?: BackendWorkLogEntry[];
}

const normalizeWorkLogStatus = (raw?: string): WorkLogStatus => {
  if (raw === 'In Progress' || raw === 'On Hold' || raw === 'Error') {
    return raw;
  }
  if (raw === 'Blocked') return 'Error';
  return 'Completed';
};

const mapWorkLogEntry = (e: BackendWorkLogEntry): WorkLogEntry => ({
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
  createdAt: e.createdAt ? String(e.createdAt) : new Date().toISOString(),
});

const mapLeaderWorkLog = (raw: BackendLeaderWorkLog): LeaderWorkLogRecord => ({
  _id: String(raw._id || `lwl-${raw.date || Date.now()}`),
  date: String(raw.date || ''),
  user: {
    _id: String(raw.user?._id || ''),
    name: String(raw.user?.name || 'Employee'),
    role: String(raw.user?.role || 'employee'),
    position: raw.user?.position ? String(raw.user.position) : undefined,
    employeeId: raw.user?.employeeId ? String(raw.user.employeeId) : undefined,
  },
  entries: (Array.isArray(raw.entries) ? raw.entries : []).map(mapWorkLogEntry),
});

export const getLeaderWorkLogsApi = async (params?: {
  date?: string;
  userId?: string;
  projectId?: string;
}): Promise<LeaderWorkLogRecord[]> => {
  const qs = new URLSearchParams();
  if (params?.date) qs.set('date', params.date);
  if (params?.userId && params.userId !== 'All') {
    qs.set('userId', params.userId);
  }
  if (params?.projectId && params.projectId !== 'All') {
    qs.set('projectId', params.projectId);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiClient.get<BackendLeaderWorkLog[]>(
    `/leader/work-logs${suffix}`,
  );
  return (Array.isArray(data) ? data : [])
    .filter(item => Array.isArray(item.entries) && item.entries.length > 0)
    .map(mapLeaderWorkLog);
};

export const getLeaderWorkLogAvailabilityApi = async (
  date: string,
): Promise<{ date: string; submittedTimeSlots: string[] }> => {
  const res = await apiClient.get<{
    date?: string;
    submittedTimeSlots?: string[];
  }>(`/leader/work-logs/availability?date=${encodeURIComponent(date)}`);
  return {
    date: String(res?.date || date),
    submittedTimeSlots: Array.isArray(res?.submittedTimeSlots)
      ? res.submittedTimeSlots
      : [],
  };
};

export const addLeaderWorkLogEntryApi = async (payload: {
  date: string;
  timeSlot: string;
  activity: string;
  projectId?: string;
  taskId?: string;
  linkUrl?: string;
  files?: UploadableFilePart[];
  status?: WorkLogStatus;
}): Promise<LeaderWorkLogRecord | null> => {
  if (!payload.timeSlot.trim() || !payload.activity.trim()) {
    throw new Error('Time slot and activity are required');
  }
  const uploadable = (payload.files || []).filter(f => Boolean(f.uri));
  let res: { dailyLog?: BackendLeaderWorkLog };
  if (uploadable.length > 0) {
    const fd = new FormData();
    fd.append('date', payload.date);
    fd.append('timeSlot', payload.timeSlot.trim());
    fd.append('activity', payload.activity.trim());
    if (payload.projectId) fd.append('projectId', payload.projectId);
    if (payload.taskId) fd.append('taskId', payload.taskId);
    if (payload.linkUrl?.trim()) fd.append('linkUrl', payload.linkUrl.trim());
    fd.append('status', payload.status || 'Completed');
    uploadable.forEach(file => {
      fd.append('files', {
        uri: file.uri!,
        name: file.name || 'attachment.png',
        type: file.type || 'application/octet-stream',
      } as unknown as Blob);
    });
    res = await apiClient.post<{ dailyLog?: BackendLeaderWorkLog }>(
      '/leader/work-logs',
      fd,
    );
  } else {
    res = await apiClient.post<{ dailyLog?: BackendLeaderWorkLog }>(
      '/leader/work-logs',
      {
        date: payload.date,
        timeSlot: payload.timeSlot.trim(),
        activity: payload.activity.trim(),
        ...(payload.projectId ? { projectId: payload.projectId } : {}),
        ...(payload.taskId ? { taskId: payload.taskId } : {}),
        ...(payload.linkUrl?.trim() ? { linkUrl: payload.linkUrl.trim() } : {}),
        status: payload.status || 'Completed',
      },
    );
  }
  return res?.dailyLog ? mapLeaderWorkLog(res.dailyLog) : null;
};

export const updateLeaderWorkLogEntryApi = async (
  userId: string,
  entryId: string,
  payload: {
    timeSlot?: string;
    activity?: string;
    projectId?: string;
    taskId?: string;
    linkUrl?: string;
    status?: WorkLogStatus;
  },
): Promise<LeaderWorkLogRecord | null> => {
  const res = await apiClient.put<{ dailyLog?: BackendLeaderWorkLog }>(
    `/leader/work-logs/${encodeURIComponent(userId)}/${encodeURIComponent(entryId)}`,
    {
      ...(payload.timeSlot !== undefined
        ? { timeSlot: payload.timeSlot.trim() }
        : {}),
      ...(payload.activity !== undefined
        ? { activity: payload.activity.trim() }
        : {}),
      projectId: payload.projectId || '',
      taskId: payload.taskId || '',
      linkUrl: payload.linkUrl?.trim() || '',
      ...(payload.status !== undefined ? { status: payload.status } : {}),
    },
  );
  return res?.dailyLog ? mapLeaderWorkLog(res.dailyLog) : null;
};

// ---------------- Batch 2: Issues ----------------

export const deleteLeaderIssueApi = async (issueId: string): Promise<void> => {
  await apiClient.delete(`/issues/${encodeURIComponent(issueId)}`);
};

// ---------------- Batch 2: Leaves ----------------

interface BackendLeaderLeave {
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
  user?: {
    _id?: string;
    name?: string;
    employeeId?: string;
    department?: string;
    position?: string;
  } | null;
}

const mapLeaderLeaveRecord = (lv: BackendLeaderLeave): LeaveRecord => ({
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
});

export const getLeaderMyLeavesApi =
  async (): Promise<LeaderMyLeavesResponse> => {
    const data = await apiClient.get<{
      leaves?: BackendLeaderLeave[];
      leaveAllowance?: number;
    }>('/leader/leave/my');
    const leaves = (Array.isArray(data?.leaves) ? data.leaves : []).map(
      mapLeaderLeaveRecord,
    );
    const leaveAllowance = Number.isFinite(data?.leaveAllowance)
      ? Number(data.leaveAllowance)
      : 12;
    const approvedUsedDays = leaves
      .filter(l => l.status === 'Approved')
      .reduce((sum, l) => sum + (Number(l.totalDays) || 0), 0);
    return {
      leaves,
      leaveAllowance,
      remainingPaidLeaves: Math.max(0, leaveAllowance - approvedUsedDays),
      approvedUsedDays,
      unpaidUsedDays: Math.max(0, approvedUsedDays - leaveAllowance),
    };
  };

export const getLeaderTeamLeavesApi = async (): Promise<TeamLeaveItem[]> => {
  const data = await apiClient.get<BackendLeaderLeave[]>('/leader/leave/team');
  return (Array.isArray(data) ? data : []).map(lv => ({
    _id: String(lv._id),
    employee: {
      _id: String(lv.user?._id || ''),
      name: String(lv.user?.name || 'Employee'),
      employeeId: String(lv.user?.employeeId || ''),
      department: String(lv.user?.department || ''),
      position: String(lv.user?.position || ''),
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
    halfDayType:
      lv.halfDayType === 'first_half' || lv.halfDayType === 'second_half'
        ? lv.halfDayType
        : null,
    reason: String(lv.reason || ''),
    status:
      lv.status === 'Approved' ||
      lv.status === 'Rejected' ||
      lv.status === 'Cancelled'
        ? lv.status
        : 'Pending',
    appliedAt: lv.appliedAt ? String(lv.appliedAt) : new Date().toISOString(),
  }));
};

export const applyLeaderLeaveApi = async (payload: {
  fromDate: string;
  toDate: string;
  leaveType?: LeaveType;
  reason: string;
  halfDay: boolean;
  halfDayType?: HalfDayType | null;
}): Promise<LeaveRecord> => {
  if (!payload.reason.trim() || !payload.fromDate || !payload.toDate) {
    throw new Error('reason, fromDate and toDate are required');
  }
  const created = await apiClient.post<BackendLeaderLeave>(
    '/leader/leave/apply',
    {
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      reason: payload.reason.trim(),
      halfDay: Boolean(payload.halfDay),
      halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    },
  );
  return mapLeaderLeaveRecord(created);
};

export const updateLeaderMyLeaveApi = async (
  id: string,
  payload: {
    fromDate?: string;
    toDate?: string;
    reason?: string;
  },
): Promise<LeaveRecord> => {
  const updated = await apiClient.patch<BackendLeaderLeave>(
    `/leader/leave/${encodeURIComponent(id)}`,
    {
      ...(payload.reason !== undefined ? { reason: payload.reason.trim() } : {}),
      ...(payload.fromDate ? { fromDate: payload.fromDate } : {}),
      ...(payload.toDate ? { toDate: payload.toDate } : {}),
    },
  );
  return mapLeaderLeaveRecord(updated);
};

// ---------------- Batch 2: Hiring Requirement ----------------

interface BackendVacancy {
  _id: string;
  jobRole?: string;
  positionTitle?: string;
  department?: string;
  requiredSkills?: string;
  experienceRequired?: string;
  salaryRange?: string;
  employmentType?: string;
  priorityLevel?: string;
  numberOfEmployeesRequired?: number;
  hiredEmployeesCount?: number;
  lastDateToApply?: string;
  jobDescription?: string;
  status?: string;
}

const mapVacancy = (v: BackendVacancy): LeaderVacancyItem => ({
  _id: String(v._id),
  jobRole: String(v.jobRole || ''),
  positionTitle: String(v.positionTitle || ''),
  department: String(v.department || ''),
  requiredSkills: String(v.requiredSkills || ''),
  experienceRequired: String(v.experienceRequired || ''),
  salaryRange: String(v.salaryRange || ''),
  employmentType:
    v.employmentType === 'Part-Time' ||
    v.employmentType === 'Contract' ||
    v.employmentType === 'Internship'
      ? v.employmentType
      : 'Full-Time',
  priorityLevel:
    v.priorityLevel === 'Low' ||
    v.priorityLevel === 'High' ||
    v.priorityLevel === 'Urgent'
      ? v.priorityLevel
      : 'Medium',
  numberOfEmployeesRequired: Math.max(
    1,
    Number(v.numberOfEmployeesRequired) || 1,
  ),
  hiredEmployeesCount: Math.max(0, Number(v.hiredEmployeesCount) || 0),
  lastDateToApply: v.lastDateToApply ? toISTDateKey(v.lastDateToApply) : '',
  jobDescription: String(v.jobDescription || ''),
  status:
    v.status === 'Closed' || v.status === 'Inactive' ? v.status : 'Active',
});

export const getLeaderVacanciesApi = async (): Promise<LeaderVacancyItem[]> => {
  const data = await apiClient.get<BackendVacancy[]>('/vacancies');
  return (Array.isArray(data) ? data : []).map(mapVacancy);
};

export const createLeaderVacancyApi = async (payload: {
  jobRole: string;
  positionTitle: string;
  department: string;
  requiredSkills: string;
  experienceRequired?: string;
  salaryRange?: string;
  employmentType: VacancyEmploymentType;
  priorityLevel: VacancyPriorityLevel;
  numberOfEmployeesRequired: number;
  lastDateToApply?: string;
  jobDescription: string;
}): Promise<LeaderVacancyItem> => {
  if (
    !payload.jobRole.trim() ||
    !payload.positionTitle.trim() ||
    !payload.department.trim() ||
    !payload.requiredSkills.trim() ||
    !payload.jobDescription.trim()
  ) {
    throw new Error('All required vacancy fields must be filled');
  }
  const created = await apiClient.post<BackendVacancy>('/vacancies', {
    ...payload,
    jobRole: payload.jobRole.trim(),
    positionTitle: payload.positionTitle.trim(),
    department: payload.department.trim(),
    requiredSkills: payload.requiredSkills.trim(),
    jobDescription: payload.jobDescription.trim(),
    numberOfEmployeesRequired: Math.max(
      1,
      Number(payload.numberOfEmployeesRequired) || 1,
    ),
  });
  return mapVacancy(created);
};

export const updateLeaderVacancyApi = async (
  id: string,
  payload: Partial<{
    jobRole: string;
    positionTitle: string;
    department: string;
    requiredSkills: string;
    experienceRequired: string;
    salaryRange: string;
    employmentType: VacancyEmploymentType;
    priorityLevel: VacancyPriorityLevel;
    numberOfEmployeesRequired: number;
    lastDateToApply: string;
    jobDescription: string;
    status: 'Active' | 'Inactive' | 'Closed';
  }>,
): Promise<LeaderVacancyItem> => {
  const updated = await apiClient.put<BackendVacancy>(
    `/vacancies/${encodeURIComponent(id)}`,
    payload,
  );
  return mapVacancy(updated);
};

export const deleteLeaderVacancyApi = async (id: string): Promise<void> => {
  await apiClient.delete(`/vacancies/${encodeURIComponent(id)}`);
};

export const getLeaderAssignedInterviewsApi = async (): Promise<
  LeaderAssignedInterviewItem[]
> => {
  const data = await apiClient.get<LeaderAssignedInterviewItem[]>(
    '/leader/hiring/assigned-interviews',
  );
  return Array.isArray(data) ? data : [];
};

export const submitLeaderInterviewDecisionApi = async (
  candidateId: string,
  payload: { decision: InterviewDecisionValue; notes?: string },
): Promise<LeaderAssignedInterviewItem> => {
  return apiClient.patch<LeaderAssignedInterviewItem>(
    `/leader/hiring/candidates/${encodeURIComponent(candidateId)}/interview-decision`,
    {
      decision: payload.decision,
      notes: payload.notes?.trim() || '',
    },
  );
};

// ---------------- Batch 2: Leader Profile ----------------

export const getLeaderProfileApi = async (): Promise<EmployeeProfile> => {
  // Reuse the identical backend User profile mapper via /leader/profile
  const data = await apiClient.get<Parameters<typeof getEmployeeProfileApi> extends never ? never : any>(
    '/leader/profile',
  );
  return {
    _id: String(data._id),
    name: String(data.name || 'Leader'),
    email: String(data.email || ''),
    employeeId: data.employeeId ? String(data.employeeId) : undefined,
    phone: data.phone ? String(data.phone) : undefined,
    address: data.address ? String(data.address) : undefined,
    position: data.position ? String(data.position) : undefined,
    department: data.department ? String(data.department) : undefined,
    location: data.location ? String(data.location) : undefined,
    role: String(data.role || 'leader'),
    bankName: data.bankName ? String(data.bankName) : undefined,
    bankAccount: data.bankAccount ? String(data.bankAccount) : undefined,
    bankIFSC: data.bankIFSC ? String(data.bankIFSC) : undefined,
    panNumber: data.panNumber ? String(data.panNumber) : undefined,
    pfNumber: data.pfNumber ? String(data.pfNumber) : undefined,
    uanNumber: data.uanNumber ? String(data.uanNumber) : undefined,
    salary: typeof data.salary === 'number' ? data.salary : undefined,
    salaryPaymentStatus: data.salaryPaymentStatus,
    pfEnabled: Boolean(data.pfEnabled),
    isMarried: Boolean(data.isMarried),
    marriageAnniversary: data.marriageAnniversary
      ? String(data.marriageAnniversary)
      : null,
    profileVerified: Boolean(data.profileVerified),
    reportingManager: data.reportingManager,
    technicalReporting: data.technicalReporting,
    administrativeReporting: data.administrativeReporting,
    documents: data.documents || {},
  };
};

export const updateLeaderProfileApi = async (payload: {
  phone?: string;
  address?: string;
  bankIFSC?: string;
  bankAccountNumber?: string;
  isMarried?: boolean;
  marriageAnniversary?: string | null;
  uploadedDocuments?: Partial<Record<EmployeeDocumentKey, UploadableFilePart>>;
}): Promise<EmployeeProfile> => {
  // Reuse FormData construction logic targeting /leader/profile
  const fd = new FormData();
  if (payload.phone !== undefined) fd.append('phone', payload.phone);
  if (payload.address !== undefined) fd.append('address', payload.address);
  if (payload.bankIFSC !== undefined) fd.append('bankIFSC', payload.bankIFSC);
  if (payload.bankAccountNumber !== undefined) {
    fd.append('bankAccountNumber', payload.bankAccountNumber);
  }
  if (payload.isMarried !== undefined) {
    fd.append('isMarried', String(payload.isMarried));
  }
  if (payload.isMarried && payload.marriageAnniversary) {
    fd.append('marriageAnniversary', payload.marriageAnniversary);
  } else if (payload.isMarried === false) {
    fd.append('marriageAnniversary', '');
  }

  if (payload.uploadedDocuments) {
    (Object.keys(payload.uploadedDocuments) as EmployeeDocumentKey[]).forEach(
      key => {
        const file = payload.uploadedDocuments?.[key];
        if (file?.uri) {
          fd.append(key, {
            uri: file.uri,
            name: file.name || `${key}.pdf`,
            type: file.type || 'application/octet-stream',
          } as unknown as Blob);
        }
      },
    );
  }

  const res = await apiClient.put<{ message?: string; user: any }>(
    '/leader/profile',
    fd,
  );
  const u = res.user;
  return {
    ...(u as EmployeeProfile),
    _id: String(u._id),
    name: String(u.name || 'Leader'),
    email: String(u.email || ''),
    role: String(u.role || 'leader'),
    documents: u.documents || {},
  };
};

// Keep unused imports tree-shaken cleanly
export type { UploadableFilePart };
export { updateEmployeeProfileApi };
