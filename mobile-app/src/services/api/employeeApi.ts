import {
  AttendanceRecord,
  BreakSession,
  CelebrationsResponse,
  DailyWorkLogRecord,
  DirectoryEmployee,
  EmployeeDocumentKey,
  EmployeeDocumentRecord,
  EmployeeIssueRecord,
  EmployeeProfile,
  EmployeeProfileDocuments,
  EmployeeProjectSummary,
  EmployeeSalaryRecord,
  EmployeeTaskSummary,
  EmployeeTeam,
  HalfDayType,
  HolidayRecord,
  IssueAttachment,
  IssueCategory,
  IssueComment,
  IssuePriority,
  IssueRecipient,
  IssueStatus,
  LeaveRecord,
  LeaveType,
  ReportingPerson,
  TASK_STAGES,
  TaskAttachment,
  TaskStatus,
  WorkLogEntry,
  WorkLogStatus,
} from '../mockEmployeeService';
import { apiClient } from './apiClient';

export interface EmployeeDashboardData {
  employeeName: string;
  leaves: LeaveRecord[];
  tasks: EmployeeTaskSummary[];
  projects: EmployeeProjectSummary[];
}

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

interface BackendLeaveRecord {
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
}

interface BackendHolidayRecord {
  _id?: string;
  date?: string;
  description?: string;
  type?: string;
}

interface BackendTaskRecord {
  _id: string;
  description?: string;
  project?: { _id?: string; name?: string } | string | null;
  assignedBy?: { _id?: string; name?: string; email?: string } | string | null;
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

interface BackendProjectRecord {
  _id: string;
  name?: string;
  description?: string;
  status?: string;
  completion?: number;
  completedTasks?: number;
  totalTasks?: number;
  members?: Array<{
    _id?: string;
    name?: string;
    position?: string;
    email?: string;
  }>;
}

interface BackendTeamRecord {
  _id: string;
  name?: string;
  leader?: { _id?: string; name?: string; email?: string } | null;
  members?: Array<{ _id?: string; name?: string; email?: string }>;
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
      duration_minutes:
        typeof b.duration_minutes === 'number' ? b.duration_minutes : undefined,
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
    total_break_minutes: Number(rec.total_break_minutes) || 0,
    is_on_break:
      typeof rec.is_on_break === 'boolean' ? rec.is_on_break : hasOpenBreak,
  };
};

const mapLeaveRecord = (lv: BackendLeaveRecord): LeaveRecord => {
  const leaveType: LeaveRecord['leaveType'] =
    lv.leaveType === 'Casual' ||
    lv.leaveType === 'Sick' ||
    lv.leaveType === 'Earned' ||
    lv.leaveType === 'Other'
      ? lv.leaveType
      : 'Other';
  const status: LeaveRecord['status'] =
    lv.status === 'Approved' ||
    lv.status === 'Rejected' ||
    lv.status === 'Cancelled'
      ? lv.status
      : 'Pending';
  const halfDayType: LeaveRecord['halfDayType'] =
    lv.halfDayType === 'first_half' || lv.halfDayType === 'second_half'
      ? lv.halfDayType
      : null;
  return {
    _id: String(lv._id),
    leaveType,
    reason: String(lv.reason || ''),
    fromDate: toISTDateKey(lv.fromDate),
    toDate: toISTDateKey(lv.toDate),
    totalDays: Number(lv.totalDays) || (lv.halfDay ? 0.5 : 1),
    halfDay: Boolean(lv.halfDay),
    halfDayType,
    status,
    approvalRemarks: lv.approvalRemarks || undefined,
    appliedAt: lv.appliedAt ? String(lv.appliedAt) : new Date().toISOString(),
  };
};

const mapTaskRecord = (t: BackendTaskRecord): EmployeeTaskSummary => {
  const validStatus: TaskStatus = TASK_STAGES.includes(t.status as TaskStatus)
    ? (t.status as TaskStatus)
    : 'Pending';
  const project =
    t.project && typeof t.project === 'object'
      ? {
          _id: String(t.project._id || ''),
          name: String(t.project.name || 'Project'),
        }
      : undefined;
  const assignedBy =
    t.assignedBy && typeof t.assignedBy === 'object'
      ? {
          _id: String(t.assignedBy._id || ''),
          name: String(t.assignedBy.name || 'Leader'),
          email: t.assignedBy.email,
        }
      : undefined;
  const attachments: TaskAttachment[] | undefined = Array.isArray(t.attachments)
    ? t.attachments
        .filter(a => Boolean(a?.url))
        .map(a => ({
          url: String(a.url),
          name: String(a.name || 'View Attachment'),
        }))
    : undefined;

  return {
    _id: String(t._id),
    description: String(t.description || ''),
    project,
    assignedBy,
    status: validStatus,
    assignedAt: t.assignedAt ? String(t.assignedAt) : undefined,
    deadline: t.deadline ? String(t.deadline) : undefined,
    completedAt: t.completedAt ? String(t.completedAt) : undefined,
    completionDescription: t.completionDescription || undefined,
    deployedLink: t.deployedLink || undefined,
    referenceUrl: t.referenceUrl || undefined,
    attachmentUrl: t.attachmentUrl || undefined,
    attachmentName: t.attachmentName || undefined,
    attachments,
  };
};

// ---------------- Employee Batch 1.1: Dashboard ----------------

export const getEmployeeLeavesSummaryApi = async (): Promise<LeaveRecord[]> => {
  const res = await apiClient.get<
    BackendLeaveRecord[] | { leaves?: BackendLeaveRecord[] }
  >('/employee/leave/my');
  const list = Array.isArray(res) ? res : Array.isArray(res?.leaves) ? res.leaves : [];
  return list.map(mapLeaveRecord);
};

export const getEmployeeDashboardApi = async (
  fallbackName = 'Employee',
): Promise<EmployeeDashboardData> => {
  const [dash, leaves, tasks, projects] = await Promise.all([
    apiClient.get<{ employeeName?: string }>('/employee/dashboard'),
    getEmployeeLeavesSummaryApi(),
    getEmployeeTasksApi(),
    getEmployeeProjectsApi(),
  ]);

  return {
    employeeName: String(dash?.employeeName || fallbackName),
    leaves,
    tasks,
    projects,
  };
};

// ---------------- Employee Batch 1.2: Attendance ----------------

export const getEmployeeAttendanceByDateApi = async (
  dateStr: string,
): Promise<AttendanceRecord | null> => {
  const rec = await apiClient.get<BackendAttendanceRecord | null>(
    `/employee/attendance?date=${encodeURIComponent(dateStr)}`,
  );
  return mapAttendanceRecord(rec, dateStr);
};

export const getEmployeeAttendanceRangeApi = async (
  start: string,
  end: string,
): Promise<Record<string, AttendanceRecord>> => {
  const map = await apiClient.get<Record<string, BackendAttendanceRecord>>(
    `/employee/attendance?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
  );
  const out: Record<string, AttendanceRecord> = {};
  if (map && typeof map === 'object') {
    Object.entries(map).forEach(([dateKey, raw]) => {
      const mapped = mapAttendanceRecord(raw, dateKey);
      if (mapped) out[dateKey] = mapped;
    });
  }
  return out;
};

export const employeeCheckInApi = async (): Promise<AttendanceRecord> => {
  const res = await apiClient.post<
    BackendAttendanceRecord & { attendance?: BackendAttendanceRecord }
  >('/employee/attendance/checkin', {});
  const mapped = mapAttendanceRecord(res?.attendance ?? res);
  if (!mapped) throw new Error('Invalid check-in response from server');
  return mapped;
};

export const employeeCheckOutApi = async (): Promise<AttendanceRecord> => {
  const res = await apiClient.post<
    BackendAttendanceRecord & { attendance?: BackendAttendanceRecord }
  >('/employee/attendance/checkout', {});
  const mapped = mapAttendanceRecord(res?.attendance ?? res);
  if (!mapped) throw new Error('Invalid check-out response from server');
  return mapped;
};

export const employeeStartBreakApi = async (): Promise<AttendanceRecord> => {
  const res = await apiClient.post<
    BackendAttendanceRecord & { attendance?: BackendAttendanceRecord }
  >('/employee/attendance/break/start', {});
  const mapped = mapAttendanceRecord(res?.attendance ?? res);
  if (!mapped) throw new Error('Invalid break start response from server');
  return mapped;
};

export const employeeEndBreakApi = async (): Promise<AttendanceRecord> => {
  const res = await apiClient.post<
    BackendAttendanceRecord & { attendance?: BackendAttendanceRecord }
  >('/employee/attendance/break/end', {});
  const mapped = mapAttendanceRecord(res?.attendance ?? res);
  if (!mapped) throw new Error('Invalid break end response from server');
  return mapped;
};

export const getEmployeeHolidaysRangeApi = async (
  start: string,
  end: string,
): Promise<HolidayRecord[]> => {
  const data = await apiClient.get<BackendHolidayRecord[]>(
    `/employee/holidays?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`,
  );
  return (Array.isArray(data) ? data : []).map(h => ({
    _id: h._id ? String(h._id) : undefined,
    date: toISTDateKey(h.date),
    description: String(h.description || 'Holiday'),
    type: h.type === 'WEEKEND' ? 'WEEKEND' : 'CUSTOM',
  }));
};

export const getTodayCelebrationsApi = async (): Promise<CelebrationsResponse> => {
  const data = await apiClient.get<Partial<CelebrationsResponse>>(
    '/employee/celebrations/today',
  );
  return {
    birthdays: Array.isArray(data?.birthdays) ? data.birthdays : [],
    workAnniversaries: Array.isArray(data?.workAnniversaries)
      ? data.workAnniversaries
      : [],
    marriageAnniversaries: Array.isArray(data?.marriageAnniversaries)
      ? data.marriageAnniversaries
      : [],
  };
};

// ---------------- Employee Batch 1.3: My Tasks ----------------

export const getEmployeeTasksApi = async (): Promise<EmployeeTaskSummary[]> => {
  const data = await apiClient.get<BackendTaskRecord[]>('/employee/tasks');
  return (Array.isArray(data) ? data : []).map(mapTaskRecord);
};

export const updateEmployeeTaskStatusApi = async (
  taskId: string,
  status: TaskStatus,
  extra?: { completionDescription?: string; deployedLink?: string },
): Promise<EmployeeTaskSummary> => {
  const res = await apiClient.patch<{
    message?: string;
    task?: BackendTaskRecord;
  }>(`/employee/tasks/${encodeURIComponent(taskId)}/status`, {
    status,
    ...(extra?.completionDescription
      ? { completionDescription: extra.completionDescription }
      : {}),
    ...(extra?.deployedLink ? { deployedLink: extra.deployedLink } : {}),
  });
  if (!res?.task) {
    throw new Error('Invalid task update response from server');
  }
  return mapTaskRecord(res.task);
};

// ---------------- Employee Batch 1.4: My Projects ----------------

export const getEmployeeProjectsApi = async (): Promise<
  EmployeeProjectSummary[]
> => {
  const data = await apiClient.get<BackendProjectRecord[]>('/employee/projects');
  return (Array.isArray(data) ? data : []).map(p => {
    const validStatus: EmployeeProjectSummary['status'] =
      p.status === 'To Do' ||
      p.status === 'Planning' ||
      p.status === 'In Progress' ||
      p.status === 'Completed' ||
      p.status === 'On Hold' ||
      p.status === 'Cancelled'
        ? p.status
        : 'Planning';
    return {
      _id: String(p._id),
      name: String(p.name || 'Project'),
      description: p.description || undefined,
      status: validStatus,
      completion: Math.max(0, Math.min(100, Math.round(Number(p.completion) || 0))),
      completedTasks:
        typeof p.completedTasks === 'number' ? p.completedTasks : undefined,
      totalTasks: typeof p.totalTasks === 'number' ? p.totalTasks : undefined,
      members: Array.isArray(p.members)
        ? p.members.map(m => ({
            _id: String(m._id || ''),
            name: String(m.name || 'Member'),
            position: m.position,
            email: m.email,
          }))
        : [],
    };
  });
};

// ---------------- Employee Batch 1.5: My Teams ----------------

export const getEmployeeTeamsApi = async (): Promise<EmployeeTeam[]> => {
  const data = await apiClient.get<BackendTeamRecord[]>('/employee/teams');
  return (Array.isArray(data) ? data : []).map(t => ({
    _id: String(t._id),
    name: String(t.name || 'Team'),
    leader: t.leader?._id
      ? {
          _id: String(t.leader._id),
          name: String(t.leader.name || 'Leader'),
          email: t.leader.email,
        }
      : undefined,
    members: (Array.isArray(t.members) ? t.members : []).map(m => ({
      _id: String(m._id || ''),
      name: String(m.name || 'Member'),
      email: m.email,
    })),
  }));
};

// ---------------- Employee: Raise Ticket (Issues) ----------------

interface BackendIssuePerson {
  _id?: string;
  name?: string;
  email?: string;
  position?: string;
  role?: string;
}

interface BackendIssueComment {
  _id?: string;
  author?: BackendIssuePerson | string | null;
  message?: string;
  createdAt?: string;
}

interface BackendIssueRecord {
  _id: string;
  title?: string;
  description?: string;
  priority?: string;
  category?: string;
  status?: string;
  raisedBy?: BackendIssuePerson | string | null;
  assignedTo?: BackendIssuePerson | string | null;
  project?: { _id?: string; name?: string } | string | null;
  attachments?: Array<{ url?: string; name?: string }>;
  comments?: BackendIssueComment[];
  createdAt?: string;
  updatedAt?: string;
}

const mapIssuePerson = (
  raw?: BackendIssuePerson | string | null,
): IssueRecipient | undefined => {
  if (!raw || typeof raw === 'string') return undefined;
  return {
    _id: String(raw._id || ''),
    name: String(raw.name || 'User'),
    position: raw.position ? String(raw.position) : '',
    role: String(raw.role || 'employee'),
  };
};

const mapIssueRecord = (raw: BackendIssueRecord): EmployeeIssueRecord => {
  const priority: IssuePriority =
    raw.priority === 'Low' || raw.priority === 'High'
      ? raw.priority
      : 'Medium';
  const category: IssueCategory =
    raw.category === 'Bug / Error' ||
    raw.category === 'Blocker' ||
    raw.category === 'Access Issue' ||
    raw.category === 'Need Help' ||
    raw.category === 'Other'
      ? raw.category
      : 'Bug / Error';
  const status: IssueStatus =
    raw.status === 'In Progress' || raw.status === 'Resolved'
      ? raw.status
      : 'Open';

  const comments: IssueComment[] = (
    Array.isArray(raw.comments) ? raw.comments : []
  ).map(c => {
    const authorObj =
      c.author && typeof c.author === 'object' ? c.author : null;
    return {
      _id: String(c._id || `cmt-${Date.now()}`),
      author: {
        _id: String(authorObj?._id || ''),
        name: String(authorObj?.name || 'User'),
        role: authorObj?.role,
        position: authorObj?.position,
      },
      message: String(c.message || ''),
      createdAt: c.createdAt ? String(c.createdAt) : new Date().toISOString(),
    };
  });

  const attachments: IssueAttachment[] = (
    Array.isArray(raw.attachments) ? raw.attachments : []
  )
    .filter(a => Boolean(a?.url))
    .map(a => ({
      url: String(a.url),
      name: String(a.name || 'attachment'),
    }));

  const project =
    raw.project && typeof raw.project === 'object'
      ? {
          _id: String(raw.project._id || ''),
          name: String(raw.project.name || 'Project'),
        }
      : undefined;

  return {
    _id: String(raw._id),
    title: String(raw.title || ''),
    description: String(raw.description || ''),
    priority,
    category,
    status,
    raisedBy: mapIssuePerson(raw.raisedBy) || {
      _id: '',
      name: 'Employee',
      role: 'employee',
    },
    assignedTo: mapIssuePerson(raw.assignedTo),
    project,
    attachments,
    comments,
    createdAt: raw.createdAt ? String(raw.createdAt) : new Date().toISOString(),
  };
};

export const getEmployeeIssueRecipientsApi = async (): Promise<
  IssueRecipient[]
> => {
  const data = await apiClient.get<BackendIssuePerson[]>('/issues/recipients');
  return (Array.isArray(data) ? data : []).map(u => ({
    _id: String(u._id || ''),
    name: String(u.name || 'User'),
    position: u.position ? String(u.position) : '',
    role: String(u.role || 'employee'),
  }));
};

export const getEmployeeIssuesApi = async (): Promise<
  EmployeeIssueRecord[]
> => {
  const data = await apiClient.get<BackendIssueRecord[]>('/issues');
  return (Array.isArray(data) ? data : []).map(mapIssueRecord);
};

export const createEmployeeIssueApi = async (payload: {
  title: string;
  description: string;
  assignedToId?: string;
  category?: IssueCategory;
  priority?: IssuePriority;
  projectId?: string;
  attachments?: IssueAttachment[];
}): Promise<EmployeeIssueRecord> => {
  if (!payload.title.trim() || !payload.description.trim() || !payload.assignedToId) {
    throw new Error(
      'Title, description, and recipient (Tech Lead / Team Lead) are required.',
    );
  }
  const attachments = (payload.attachments || []).filter(att => Boolean(att.url));
  if (attachments.length > 0) {
    const fd = new FormData();
    fd.append('title', payload.title.trim());
    fd.append('description', payload.description.trim());
    fd.append('assignedTo', payload.assignedToId);
    fd.append('category', payload.category || 'Bug / Error');
    fd.append('priority', payload.priority || 'Medium');
    if (payload.projectId) {
      fd.append('project', payload.projectId);
    }
    attachments.forEach(att => {
      fd.append('files', {
        uri: att.url,
        name: att.name || 'attachment',
        type: att.type || 'application/octet-stream',
      } as unknown as Blob);
    });
    const created = await apiClient.post<BackendIssueRecord>('/issues', fd);
    return mapIssueRecord(created);
  }
  const created = await apiClient.post<BackendIssueRecord>('/issues', {
    title: payload.title.trim(),
    description: payload.description.trim(),
    assignedTo: payload.assignedToId,
    category: payload.category || 'Bug / Error',
    priority: payload.priority || 'Medium',
    ...(payload.projectId ? { project: payload.projectId } : {}),
  });
  return mapIssueRecord(created);
};

export const updateEmployeeIssueApi = async (
  issueId: string,
  payload: { status?: IssueStatus; comment?: string; authorName?: string },
): Promise<EmployeeIssueRecord> => {
  const updated = await apiClient.patch<BackendIssueRecord>(
    `/issues/${encodeURIComponent(issueId)}`,
    {
      ...(payload.status ? { status: payload.status } : {}),
      ...(payload.comment?.trim() ? { comment: payload.comment.trim() } : {}),
    },
  );
  return mapIssueRecord(updated);
};

// ---------------- Employee Batch 2: Work Activity Logs ----------------

export interface UploadableFilePart {
  name: string;
  uri?: string;
  type?: string;
}

interface BackendWorkLogEntry {
  _id?: string;
  timeSlot?: string;
  activity?: string;
  project?: { _id?: string; name?: string } | string | null;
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

interface BackendDailyWorkLog {
  _id?: string;
  user?: {
    _id?: string;
    name?: string;
    role?: string;
    position?: string;
    employeeId?: string;
  } | null;
  date?: string;
  entries?: BackendWorkLogEntry[];
}

const normalizeWorkLogStatus = (raw?: string): WorkLogStatus => {
  if (raw === 'In Progress' || raw === 'On Hold' || raw === 'Error') {
    return raw;
  }
  if (raw === 'Blocked') return 'Error';
  return 'Completed';
};

const mapWorkLogEntry = (e: BackendWorkLogEntry): WorkLogEntry => {
  const projectObj =
    e.project && typeof e.project === 'object'
      ? { _id: String(e.project._id || ''), name: String(e.project.name || 'Project') }
      : undefined;
  const taskObj =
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
      : undefined;

  return {
    _id: String(e._id || `wle-${Date.now()}`),
    timeSlot: String(e.timeSlot || ''),
    activity: String(e.activity || ''),
    project: projectObj,
    task: taskObj,
    linkUrl: e.linkUrl ? String(e.linkUrl) : undefined,
    attachmentUrl: e.attachmentUrl ? String(e.attachmentUrl) : undefined,
    attachments: Array.isArray(e.attachments)
      ? e.attachments.filter(Boolean).map(String)
      : e.attachmentUrl
        ? [String(e.attachmentUrl)]
        : [],
    status: normalizeWorkLogStatus(e.status),
    createdAt: e.createdAt ? String(e.createdAt) : new Date().toISOString(),
  };
};

const mapDailyWorkLog = (
  raw: BackendDailyWorkLog,
  fallbackUserName = 'Employee',
): DailyWorkLogRecord => ({
  _id: String(raw._id || `dwl-${raw.date || Date.now()}`),
  user: {
    _id: String(raw.user?._id || ''),
    name: String(raw.user?.name || fallbackUserName),
    role: String(raw.user?.role || 'employee'),
    position: raw.user?.position,
    employeeId: raw.user?.employeeId,
  },
  date: String(raw.date || ''),
  entries: (Array.isArray(raw.entries) ? raw.entries : []).map(mapWorkLogEntry),
});

export const getEmployeeWorkLogsApi = async (params?: {
  date?: string;
  projectId?: string;
  fallbackUserName?: string;
}): Promise<DailyWorkLogRecord[]> => {
  const qs = new URLSearchParams();
  if (params?.date) qs.set('date', params.date);
  if (params?.projectId && params.projectId !== 'All') {
    qs.set('projectId', params.projectId);
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiClient.get<BackendDailyWorkLog | BackendDailyWorkLog[]>(
    `/employee/work-logs${suffix}`,
  );
  const list = Array.isArray(data) ? data : data ? [data] : [];
  return list
    .filter(item => Array.isArray(item.entries) && item.entries.length > 0)
    .map(item => mapDailyWorkLog(item, params?.fallbackUserName));
};

export const getEmployeeWorkLogAvailabilityApi = async (
  date: string,
): Promise<{ date: string; submittedTimeSlots: string[] }> => {
  const res = await apiClient.get<{
    date?: string;
    submittedTimeSlots?: string[];
  }>(`/employee/work-logs/availability?date=${encodeURIComponent(date)}`);
  return {
    date: String(res?.date || date),
    submittedTimeSlots: Array.isArray(res?.submittedTimeSlots)
      ? res.submittedTimeSlots
      : [],
  };
};

export const addEmployeeWorkLogEntryApi = async (payload: {
  date: string;
  timeSlot: string;
  activity: string;
  projectId?: string;
  taskId?: string;
  linkUrl?: string;
  files?: UploadableFilePart[];
  status?: WorkLogStatus;
}): Promise<DailyWorkLogRecord | null> => {
  if (!payload.timeSlot.trim() || !payload.activity.trim()) {
    throw new Error('Time slot and activity are required');
  }

  const uploadableFiles = (payload.files || []).filter(f => Boolean(f.uri));
  let res: { dailyLog?: BackendDailyWorkLog };
  if (uploadableFiles.length > 0) {
    const fd = new FormData();
    fd.append('date', payload.date);
    fd.append('timeSlot', payload.timeSlot.trim());
    fd.append('activity', payload.activity.trim());
    if (payload.projectId) fd.append('projectId', payload.projectId);
    if (payload.taskId) fd.append('taskId', payload.taskId);
    if (payload.linkUrl?.trim()) fd.append('linkUrl', payload.linkUrl.trim());
    fd.append('status', payload.status || 'Completed');
    uploadableFiles.forEach(file => {
      fd.append('files', {
        uri: file.uri!,
        name: file.name || 'attachment.png',
        type: file.type || 'application/octet-stream',
      } as unknown as Blob);
    });
    res = await apiClient.post<{ dailyLog?: BackendDailyWorkLog }>(
      '/employee/work-logs',
      fd,
    );
  } else {
    res = await apiClient.post<{ dailyLog?: BackendDailyWorkLog }>(
      '/employee/work-logs',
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
  return res?.dailyLog ? mapDailyWorkLog(res.dailyLog) : null;
};

export const updateEmployeeWorkLogEntryApi = async (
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
): Promise<DailyWorkLogRecord | null> => {
  const res = await apiClient.put<{ dailyLog?: BackendDailyWorkLog }>(
    `/employee/work-logs/${encodeURIComponent(userId)}/${encodeURIComponent(entryId)}`,
    {
      ...(payload.timeSlot !== undefined ? { timeSlot: payload.timeSlot.trim() } : {}),
      ...(payload.activity !== undefined ? { activity: payload.activity.trim() } : {}),
      projectId: payload.projectId || '',
      taskId: payload.taskId || '',
      linkUrl: payload.linkUrl?.trim() || '',
      ...(payload.status !== undefined ? { status: payload.status } : {}),
    },
  );
  return res?.dailyLog ? mapDailyWorkLog(res.dailyLog) : null;
};

// ---------------- Employee Batch 2: Apply Leave ----------------

export interface EmployeeLeavesResponse {
  leaves: LeaveRecord[];
  leaveAllowance: number;
  approvedUsedDays: number;
  paidUsedDays: number;
  unpaidUsedDays: number;
  salaryPaymentStatus: string;
}

export const getEmployeeLeavesApi = async (): Promise<EmployeeLeavesResponse> => {
  const data = await apiClient.get<{
    leaves?: BackendLeaveRecord[];
    leaveAllowance?: number;
    approvedUsedDays?: number;
    paidUsedDays?: number;
    unpaidUsedDays?: number;
    salaryPaymentStatus?: string;
  }>('/employee/leave/my');
  const rawLeaves = Array.isArray(data?.leaves) ? data.leaves : [];
  const leaveAllowance = Number.isFinite(data?.leaveAllowance)
    ? Number(data.leaveAllowance)
    : 12;
  const approvedUsedDays = Number.isFinite(data?.approvedUsedDays)
    ? Number(data.approvedUsedDays)
    : 0;
  const paidUsedDays = Number.isFinite(data?.paidUsedDays)
    ? Number(data.paidUsedDays)
    : Math.min(approvedUsedDays, leaveAllowance);
  const unpaidUsedDays = Number.isFinite(data?.unpaidUsedDays)
    ? Number(data.unpaidUsedDays)
    : Math.max(0, approvedUsedDays - leaveAllowance);
  return {
    leaves: rawLeaves.map(mapLeaveRecord),
    leaveAllowance,
    approvedUsedDays,
    paidUsedDays,
    unpaidUsedDays,
    salaryPaymentStatus: String(data?.salaryPaymentStatus || ''),
  };
};

export const applyEmployeeLeaveApi = async (payload: {
  fromDate: string;
  toDate: string;
  leaveType: LeaveType;
  reason: string;
  halfDay: boolean;
  halfDayType?: HalfDayType;
}): Promise<LeaveRecord> => {
  if (!payload.reason.trim() || !payload.fromDate || !payload.toDate) {
    throw new Error('reason, fromDate and toDate are required');
  }
  const created = await apiClient.post<BackendLeaveRecord>(
    '/employee/leave/apply',
    {
      fromDate: payload.fromDate,
      toDate: payload.toDate,
      leaveType: payload.leaveType || 'Other',
      reason: payload.reason.trim(),
      halfDay: Boolean(payload.halfDay),
      halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    },
  );
  return mapLeaveRecord(created);
};

export const updateEmployeeLeaveApi = async (
  id: string,
  payload: {
    fromDate?: string;
    toDate?: string;
    leaveType?: LeaveType;
    reason?: string;
  },
): Promise<LeaveRecord> => {
  const updated = await apiClient.patch<BackendLeaveRecord>(
    `/employee/leave/${encodeURIComponent(id)}`,
    {
      ...(payload.reason !== undefined ? { reason: payload.reason.trim() } : {}),
      ...(payload.leaveType !== undefined ? { leaveType: payload.leaveType } : {}),
      ...(payload.fromDate ? { fromDate: payload.fromDate } : {}),
      ...(payload.toDate ? { toDate: payload.toDate } : {}),
    },
  );
  return mapLeaveRecord(updated);
};

// ---------------- Employee Batch 2: Profile & Documents ----------------

interface BackendReportingPerson {
  _id?: string;
  name?: string;
  email?: string;
  role?: string;
}

interface BackendEmployeeProfile {
  _id: string;
  name?: string;
  email?: string;
  employeeId?: string;
  phone?: string;
  address?: string;
  position?: string;
  department?: string;
  location?: string;
  role?: string;
  bankName?: string;
  bankAccount?: string;
  bankIFSC?: string;
  panNumber?: string;
  pfNumber?: string;
  uanNumber?: string;
  salary?: number;
  salaryPaymentStatus?: 'Paid' | 'Unpaid';
  pfEnabled?: boolean;
  isMarried?: boolean;
  marriageAnniversary?: string | null;
  profileVerified?: boolean;
  reportingManager?: BackendReportingPerson | string | null;
  technicalReporting?: BackendReportingPerson | string | null;
  administrativeReporting?: BackendReportingPerson | string | null;
  documents?: Record<string, unknown>;
}

const mapReportingPerson = (
  raw?: BackendReportingPerson | string | null,
): ReportingPerson | undefined => {
  if (!raw || typeof raw === 'string') return undefined;
  return {
    _id: String(raw._id || ''),
    name: String(raw.name || 'Manager'),
    email: raw.email ? String(raw.email) : undefined,
    role: raw.role ? String(raw.role) : undefined,
  };
};

const mapProfileDoc = (raw: unknown): EmployeeDocumentRecord | undefined => {
  if (!raw || typeof raw !== 'object') return undefined;
  const doc = raw as Record<string, unknown>;
  return {
    path: doc.path ? String(doc.path) : undefined,
    verified: Boolean(doc.verified),
    uploadedAt: doc.uploadedAt ? String(doc.uploadedAt) : undefined,
    rejectionReason: doc.rejectionReason
      ? String(doc.rejectionReason)
      : undefined,
  };
};

const mapEmployeeProfile = (raw: BackendEmployeeProfile): EmployeeProfile => {
  const docs = (raw.documents || {}) as Record<string, unknown>;
  const mappedDocs: EmployeeProfileDocuments = {
    passportPhoto: mapProfileDoc(docs.passportPhoto),
    tenthMarksheet: mapProfileDoc(docs.tenthMarksheet),
    twelthDiplomaMarksheet: mapProfileDoc(docs.twelthDiplomaMarksheet),
    graduationMarksheet: mapProfileDoc(docs.graduationMarksheet),
    bankPassbookPhoto: mapProfileDoc(docs.bankPassbookPhoto),
    aadharFront: mapProfileDoc(docs.aadharFront),
    aadharBack: mapProfileDoc(docs.aadharBack),
    panCard: mapProfileDoc(docs.panCard),
    cv: mapProfileDoc(docs.cv),
    bankName: docs.bankName ? String(docs.bankName) : undefined,
    bankIFSC: docs.bankIFSC ? String(docs.bankIFSC) : undefined,
    bankAccountNumber: docs.bankAccountNumber
      ? String(docs.bankAccountNumber)
      : undefined,
    panNumber: docs.panNumber ? String(docs.panNumber) : undefined,
  };

  return {
    _id: String(raw._id),
    name: String(raw.name || 'Employee'),
    email: String(raw.email || ''),
    employeeId: raw.employeeId ? String(raw.employeeId) : undefined,
    phone: raw.phone ? String(raw.phone) : undefined,
    address: raw.address ? String(raw.address) : undefined,
    position: raw.position ? String(raw.position) : undefined,
    department: raw.department ? String(raw.department) : undefined,
    location: raw.location ? String(raw.location) : undefined,
    role: String(raw.role || 'employee'),
    bankName: raw.bankName ? String(raw.bankName) : undefined,
    bankAccount: raw.bankAccount ? String(raw.bankAccount) : undefined,
    bankIFSC: raw.bankIFSC ? String(raw.bankIFSC) : undefined,
    panNumber: raw.panNumber ? String(raw.panNumber) : undefined,
    pfNumber: raw.pfNumber ? String(raw.pfNumber) : undefined,
    uanNumber: raw.uanNumber ? String(raw.uanNumber) : undefined,
    salary: typeof raw.salary === 'number' ? raw.salary : undefined,
    salaryPaymentStatus: raw.salaryPaymentStatus,
    pfEnabled: Boolean(raw.pfEnabled),
    isMarried: Boolean(raw.isMarried),
    marriageAnniversary: raw.marriageAnniversary
      ? String(raw.marriageAnniversary)
      : null,
    profileVerified: Boolean(raw.profileVerified),
    reportingManager: mapReportingPerson(raw.reportingManager),
    technicalReporting: mapReportingPerson(raw.technicalReporting),
    administrativeReporting: mapReportingPerson(raw.administrativeReporting),
    documents: mappedDocs,
  };
};

export const getEmployeeProfileApi = async (): Promise<EmployeeProfile> => {
  const data = await apiClient.get<BackendEmployeeProfile>('/employee/profile');
  return mapEmployeeProfile(data);
};

export const updateEmployeeProfileApi = async (payload: {
  employeeId?: string;
  phone?: string;
  address?: string;
  bankName?: string;
  bankIFSC?: string;
  bankAccountNumber?: string;
  panNumber?: string;
  pfNumber?: string;
  uanNumber?: string;
  isMarried?: boolean;
  marriageAnniversary?: string | null;
  uploadedDocuments?: Partial<Record<EmployeeDocumentKey, UploadableFilePart>>;
}): Promise<EmployeeProfile> => {
  const fd = new FormData();
  if (payload.employeeId !== undefined) fd.append('employeeId', payload.employeeId);
  if (payload.phone !== undefined) fd.append('phone', payload.phone);
  if (payload.address !== undefined) fd.append('address', payload.address);
  if (payload.bankName !== undefined) fd.append('bankName', payload.bankName);
  if (payload.bankIFSC !== undefined) fd.append('bankIFSC', payload.bankIFSC);
  if (payload.bankAccountNumber !== undefined) {
    fd.append('bankAccount', payload.bankAccountNumber);
    fd.append('bankAccountNumber', payload.bankAccountNumber);
  }
  if (payload.panNumber !== undefined) fd.append('panNumber', payload.panNumber);
  if (payload.pfNumber !== undefined) fd.append('pfNumber', payload.pfNumber);
  if (payload.uanNumber !== undefined) fd.append('uanNumber', payload.uanNumber);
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

  const res = await apiClient.put<{
    message?: string;
    user: BackendEmployeeProfile;
  }>('/employee/profile', fd);
  return mapEmployeeProfile(res.user);
};

// ---------------- Employee Batch 2: Contact Employee ----------------

export const searchEmployeeContactsApi = async (
  query: string,
): Promise<DirectoryEmployee[]> => {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error('Search query is required to lookup employees');
  }
  const data = await apiClient.get<DirectoryEmployee[]>(
    `/employee/contact?query=${encodeURIComponent(trimmed)}`,
  );
  return Array.isArray(data)
    ? data.map(emp => ({
        _id: String(emp._id),
        name: String(emp.name || 'Employee'),
        email: emp.email ? String(emp.email) : undefined,
        phone: emp.phone ? String(emp.phone) : undefined,
        address: emp.address ? String(emp.address) : undefined,
        position: emp.position ? String(emp.position) : undefined,
        department: emp.department ? String(emp.department) : undefined,
        dateOfBirth: emp.dateOfBirth ? String(emp.dateOfBirth) : undefined,
        dateOfJoining: emp.dateOfJoining
          ? String(emp.dateOfJoining)
          : undefined,
        role: emp.role ? String(emp.role) : undefined,
        isActive: emp.isActive,
      }))
    : [];
};

// ---------------- Employee Batch 3: Salary & Payslips ----------------

export interface EmployeeSalariesResponse {
  profile: EmployeeProfile;
  salaries: EmployeeSalaryRecord[];
  salaryHistorySupported: boolean;
}

export const getEmployeeSalariesApi =
  async (): Promise<EmployeeSalariesResponse> => {
    const profile = await getEmployeeProfileApi();
    return {
      profile,
      salaries: [],
      salaryHistorySupported: false,
    };
  };
