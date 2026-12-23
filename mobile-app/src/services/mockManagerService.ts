import { getISTDate, getTodayISTKey } from '../utils/dateUtils';
import {
  AdminAttendanceRow,
  AdminDashboardSummary,
  AdminLeaveRecord,
  AdminManagedUser,
  AdminPresenceReport,
  AdminSystemRole,
} from './mockAdminService';
import { EmployeeNotification, WorkLogEntry } from './mockEmployeeService';
import {
  HRDocumentKey,
  HRHiringCandidate,
  HRHiringStatus,
  HRHiringVacancy,
  HRInterviewerOption,
  HRProfileData,
  HRSalaryRecord,
  HRSentLetterLog,
  HRVerificationDoc,
  HRVerificationUser,
  HRWorkLogRecord,
  HR_DOCUMENT_LABELS,
  calculateHRPayslipData,
} from './mockHRService';

const delay = (ms = 60) => new Promise<void>(resolve => setTimeout(() => resolve(), ms));

export const MANAGER_ALLOWED_ROLES: AdminSystemRole[] = [
  'hr',
  'team_lead',
  'tech_lead',
  'employee',
];

const createInitialManagerUsers = (): AdminManagedUser[] => [
  {
    _id: 'u-hr-01',
    name: 'Priya Shah',
    email: 'hr@qirotech.com',
    employeeId: 'QT-HR001',
    phone: '+91 98230 99001',
    address: 'Baner, Pune',
    role: 'hr',
    position: 'HR Manager',
    department: 'HR',
    salary: 960000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2022-04-01',
  },
  {
    _id: 'u-lead-01',
    name: 'Aarav Mehta',
    email: 'leader@qirotech.com',
    employeeId: 'QT-LDR004',
    phone: '+91 98239 10020',
    address: 'Baner Road, Pune',
    role: 'team_lead',
    position: 'Team Lead',
    department: 'Technical',
    salary: 1200000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2022-01-10',
  },
  {
    _id: 'u-techlead-01',
    name: 'Kunal Joshi',
    email: 'techlead@qirotech.com',
    employeeId: 'QT-TL002',
    phone: '+91 98240 20030',
    address: 'Pashan, Pune',
    role: 'tech_lead',
    position: 'Tech Lead',
    department: 'Technical',
    salary: 1500000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2021-08-15',
  },
  {
    _id: 'emp-101',
    name: 'Om Ganesh Bite',
    email: 'ombite121@gmail.com',
    employeeId: 'QT-EMP101',
    phone: '+91 98230 11223',
    address: 'Baner, Pune',
    role: 'employee',
    position: 'React Native Developer',
    department: 'Technical',
    salary: 600000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2024-03-01',
    reportingManager: { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead' },
    technicalReporting: { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead' },
  },
  {
    _id: 'emp-102',
    name: 'Meera Iyer',
    email: 'meera.i@qirotech.com',
    employeeId: 'QT-EMP102',
    phone: '+91 98237 33221',
    address: 'Shivajinagar, Pune',
    role: 'employee',
    position: 'BA',
    department: 'Sales',
    salary: 540000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2024-06-01',
    reportingManager: { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead' },
  },
  {
    _id: 'emp-103',
    name: 'Karan Joshi',
    email: 'karan.j@qirotech.com',
    employeeId: 'QT-EMP103',
    phone: '+91 98234 55443',
    address: 'Aundh, Pune',
    role: 'employee',
    position: 'Sales Executive',
    department: 'Sales',
    salary: 420000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: false,
    isActive: true,
    dateOfJoining: '2023-09-04',
    reportingManager: { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead' },
  },
];

const createInitialManagerAttendance = (users: AdminManagedUser[]): AdminAttendanceRow[] => {
  const today = getTodayISTKey();
  const ist = getISTDate();
  const y = ist.getFullYear();
  const m = ist.getMonth();
  const d = ist.getDate();

  return users.map((u, idx) => {
    const status: AdminAttendanceRow['status'] =
      idx === 4 ? 'Leave' : idx === 5 ? 'Absent' : idx === 1 ? 'Late' : 'Present';
    const hasCheck = status !== 'Leave' && status !== 'Absent';
    return {
      _id: `mgr-att-${u._id}`,
      date: today,
      user: {
        _id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        position: u.position,
        department: u.department,
        employeeId: u.employeeId,
      },
      status,
      checkIn: hasCheck
        ? new Date(y, m, d, status === 'Late' ? 10 : 9, status === 'Late' ? 12 : 40).toISOString()
        : null,
      checkOut: null,
      total_break_minutes: hasCheck ? 20 : 0,
      total_working_minutes: hasCheck ? 320 : 0,
    };
  });
};

const MANAGER_WORK_LOG_PROJECTS = [
  { _id: 'mgr-proj-1', name: 'Qirotec HRMS Mobile App' },
  { _id: 'mgr-proj-2', name: 'Payroll Compliance Engine' },
  { _id: 'mgr-proj-3', name: 'Enterprise CRM Rollout' },
];

const createInitialManagerWorkLogs = (): HRWorkLogRecord[] => {
  const today = getTodayISTKey();
  return [
    {
      _id: 'mgr-wl-1',
      date: today,
      user: {
        _id: 'emp-101',
        name: 'Om Ganesh Bite',
        role: 'employee',
        position: 'React Native Developer',
        department: 'Technical',
        employeeId: 'QT-EMP101',
      },
      entries: [
        {
          _id: 'mgr-wle-1',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Implemented Manager role navigation & permission boundaries.',
          project: { _id: 'mgr-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'Completed',
          linkUrl: 'https://github.com/qirotech/hrms-mobile/pull/12',
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'mgr-wle-2',
          timeSlot: '10:30 AM - 11:30 AM',
          activity: 'Testing editable work-log modal validations.',
          project: { _id: 'mgr-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'In Progress',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'mgr-wl-2',
      date: today,
      user: {
        _id: 'emp-103',
        name: 'Karan Joshi',
        role: 'employee',
        position: 'Sales Executive',
        department: 'Sales',
        employeeId: 'QT-EMP103',
      },
      entries: [
        {
          _id: 'mgr-wle-3',
          timeSlot: '11:30 AM - 12:30 PM',
          activity: 'Followed up with 4 enterprise prospects.',
          project: { _id: 'mgr-proj-3', name: 'Enterprise CRM Rollout' },
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
      ],
    },
  ];
};

const createInitialManagerNotifications = (): EmployeeNotification[] => [
  {
    _id: 'mgr-n-1',
    message: 'Om Ganesh Bite submitted a profile document for verification.',
    readStatus: false,
    timestamp: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
  },
  {
    _id: 'mgr-n-2',
    message: 'New leave request from Karan Joshi awaiting approval.',
    readStatus: false,
    timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
  },
  {
    _id: 'mgr-n-3',
    message: 'Aarav Mehta checked in at 09:42 AM (attendance update).',
    readStatus: false,
    timestamp: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
  },
  {
    _id: 'mgr-n-4',
    message: 'Om Ganesh Bite started a break (work activity update).',
    readStatus: true,
    timestamp: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
  },
];

let managerUsersStore: AdminManagedUser[] = createInitialManagerUsers();
let managerAttendanceStore: AdminAttendanceRow[] = createInitialManagerAttendance(managerUsersStore);
let managerWorkLogsStore: HRWorkLogRecord[] = createInitialManagerWorkLogs();
let managerNotificationsStore: EmployeeNotification[] = createInitialManagerNotifications();

export const resetMockManagerStore = (): void => {
  managerUsersStore = createInitialManagerUsers();
  managerAttendanceStore = createInitialManagerAttendance(managerUsersStore);
  managerWorkLogsStore = createInitialManagerWorkLogs();
  managerNotificationsStore = createInitialManagerNotifications();
  managerSalariesStore = createInitialManagerSalaries(managerUsersStore);
  managerLeavesStore = createInitialManagerLeaves();
  managerLeaveAllowances = { 'u-hr-01': 15, 'u-lead-01': 15, 'u-techlead-01': 15, 'emp-101': 12, 'emp-102': 12, 'emp-103': 12 };
  managerSentLettersStore = [];
  managerHiringCandidatesStore = createInitialManagerHiringCandidates();
  managerVerificationStore = createInitialManagerVerificationUsers();
  managerProfileStore = createInitialManagerProfile();
};

export const getManagerDashboardSummaryMock = async (): Promise<AdminDashboardSummary> => {
  await delay();
  const personnel = managerUsersStore;
  const chartUsers = personnel.filter(u => u.isActive && u.position.trim());
  const posMap = new Map<string, number>();
  chartUsers.forEach(u => {
    const pos = u.position.trim();
    posMap.set(pos, (posMap.get(pos) || 0) + 1);
  });
  const totalPos = Array.from(posMap.values()).reduce((a, b) => a + b, 0);
  const positionDistribution = Array.from(posMap.entries())
    .map(([position, count]) => ({
      position,
      count,
      percentage: totalPos ? Math.round((count / totalPos) * 1000) / 10 : 0,
    }))
    .sort((a, b) => a.position.localeCompare(b.position));

  const projectStatusCounts = [
    { name: 'Completed', value: 2, color: '#0E4D64' },
    { name: 'In Progress', value: 3, color: '#12637E' },
    { name: 'Planning', value: 1, color: '#1A9DC2' },
    { name: 'To Do', value: 1, color: '#4CB5D3' },
    { name: 'On Hold', value: 0, color: '#8AD0E3' },
    { name: 'Cancelled', value: 0, color: '#94A3B8' },
  ];

  const isPresent = (r: AdminAttendanceRow) =>
    r.status === 'Present' || r.status === 'Late' || r.status === 'Early Checkout' || r.status === 'Half Day';

  const today = getTodayISTKey();
  return {
    totalManagers: 1,
    totalTeamLeads: personnel.filter(u => u.role === 'team_lead').length,
    totalTechLeads: personnel.filter(u => u.role === 'tech_lead').length,
    totalBA: personnel.filter(u => u.role === 'employee' && u.position === 'BA').length,
    totalSalesExecutives: personnel.filter(
      u => u.role === 'employee' && u.position === 'Sales Executive',
    ).length,
    todaysPresent: managerAttendanceStore.filter(isPresent).length,
    todayLeaveCount: 1,
    totalProjects: projectStatusCounts.reduce((acc, s) => acc + s.value, 0),
    pendingProfiles: 2,
    positionDistribution,
    projectStatusCounts,
    recentLeaves: [
      {
        _id: 'mgr-lv-1',
        userName: 'Karan Joshi',
        role: 'employee',
        leaveType: 'Casual',
        fromDate: today,
        toDate: today,
        status: 'Pending',
      },
      {
        _id: 'mgr-lv-2',
        userName: 'Meera Iyer',
        role: 'employee',
        leaveType: 'Sick',
        fromDate: today,
        toDate: today,
        status: 'Approved',
      },
    ],
  };
};

// Employee Management (Strictly enforces denyManagerAdminManagement: NO admin or manager accounts)
export const getManagerManagedUsersMock = async (): Promise<AdminManagedUser[]> => {
  await delay();
  return managerUsersStore
    .filter(u => u.role !== 'admin' && u.role !== 'manager')
    .map(u => ({ ...u }));
};

export const getManagerReportingAuthoritiesMock = async () => {
  await delay(30);
  return managerUsersStore
    .filter(u => ['hr', 'team_lead', 'tech_lead'].includes(u.role))
    .map(u => ({ _id: u._id, name: u.name, role: u.role, position: u.position }));
};

export const createManagerManagedUserMock = async (payload: {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: AdminSystemRole;
  position: string;
  department: string;
  salary?: number;
  pfEnabled?: boolean;
  isActive?: boolean;
  reportingManagerId?: string;
  technicalReportingId?: string;
}): Promise<AdminManagedUser> => {
  await delay();
  if (payload.role === 'admin' || payload.role === 'manager') {
    throw new Error('Managers cannot manage Admin or Manager accounts');
  }
  if (!payload.name.trim() || !payload.email.trim()) {
    throw new Error('Full name and email are required');
  }
  const findAuth = (id?: string) => {
    const match = id ? managerUsersStore.find(u => u._id === id) : undefined;
    return match ? { _id: match._id, name: match.name, role: match.role } : undefined;
  };
  const salaryVal = Math.max(0, Number(payload.salary) || 0);
  const created: AdminManagedUser = {
    _id: `mgr-u-${Date.now()}`,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    employeeId: `QT-EMP${String(managerUsersStore.length + 101)}`,
    phone: (payload.phone || '').trim(),
    address: (payload.address || '').trim(),
    role: payload.role,
    position: payload.position.trim() || payload.role,
    department: payload.department.trim() || 'Technical',
    salary: salaryVal,
    salaryPaymentStatus: salaryVal > 0 ? 'Paid' : 'Unpaid',
    pfEnabled: Boolean(payload.pfEnabled),
    isActive: payload.isActive !== false,
    dateOfJoining: getTodayISTKey(),
    reportingManager: findAuth(payload.reportingManagerId),
    technicalReporting: findAuth(payload.technicalReportingId),
  };
  managerUsersStore = [created, ...managerUsersStore];
  return { ...created };
};

export const updateManagerManagedUserMock = async (
  userId: string,
  payload: Partial<
    Omit<AdminManagedUser, '_id' | 'employeeId' | 'reportingManager' | 'technicalReporting'>
  > & { reportingManagerId?: string; technicalReportingId?: string },
): Promise<AdminManagedUser> => {
  await delay();
  if (payload.role === 'admin' || payload.role === 'manager') {
    throw new Error('Managers cannot manage Admin or Manager accounts');
  }
  const idx = managerUsersStore.findIndex(u => u._id === userId);
  if (idx === -1) throw new Error('User not found');
  const cur = managerUsersStore[idx];
  if (cur.role === 'admin' || cur.role === 'manager') {
    throw new Error('Managers cannot manage Admin or Manager accounts');
  }
  const findAuth = (id?: string) => {
    const match = id ? managerUsersStore.find(u => u._id === id) : undefined;
    return match ? { _id: match._id, name: match.name, role: match.role } : undefined;
  };
  const nextSalary = payload.salary !== undefined ? Math.max(0, Number(payload.salary) || 0) : cur.salary;
  const updated: AdminManagedUser = {
    ...cur,
    ...payload,
    salary: nextSalary,
    salaryPaymentStatus: nextSalary > 0 ? 'Paid' : 'Unpaid',
    reportingManager:
      payload.reportingManagerId !== undefined
        ? findAuth(payload.reportingManagerId)
        : cur.reportingManager,
    technicalReporting:
      payload.technicalReportingId !== undefined
        ? findAuth(payload.technicalReportingId)
        : cur.technicalReporting,
  };
  managerUsersStore[idx] = updated;
  return { ...updated };
};

export const deleteManagerManagedUserMock = async (userId: string): Promise<void> => {
  await delay();
  const target = managerUsersStore.find(u => u._id === userId);
  if (target && (target.role === 'admin' || target.role === 'manager')) {
    throw new Error('Managers cannot manage Admin or Manager accounts');
  }
  managerUsersStore = managerUsersStore.filter(u => u._id !== userId);
};

// Attendance & Presence Report
export const getManagerAttendanceByDateMock = async (
  dateStr?: string,
): Promise<AdminAttendanceRow[]> => {
  await delay();
  const target = dateStr || getTodayISTKey();
  return managerAttendanceStore.map(r => ({ ...r, date: target, user: { ...r.user } }));
};

export const getManagerPresenceReportMock = async (
  dateStr?: string,
): Promise<AdminPresenceReport> => {
  await delay(40);
  const target = dateStr || getTodayISTKey();
  const rows = managerAttendanceStore;
  const isPresent = (r: AdminAttendanceRow) =>
    r.status === 'Present' || r.status === 'Late' || r.status === 'Early Checkout' || r.status === 'Half Day';
  const presentCount = rows.filter(isPresent).length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const leaveCount = rows.filter(r => r.status === 'Leave').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const totalHeadcount = rows.length;
  const attendanceRatePct = totalHeadcount ? Math.round((presentCount / totalHeadcount) * 100) : 0;

  const roleGroups: { key: AdminSystemRole[]; label: string }[] = [
    { key: ['hr'], label: 'HR' },
    { key: ['team_lead'], label: 'Team Lead' },
    { key: ['tech_lead'], label: 'Tech Lead' },
    { key: ['employee'], label: 'Employee' },
  ];

  const byRole = roleGroups.map(g => {
    const bucket = rows.filter(r => g.key.includes(r.user.role));
    return {
      roleLabel: g.label,
      total: bucket.length,
      present: bucket.filter(isPresent).length,
      leave: bucket.filter(r => r.status === 'Leave').length,
      absent: bucket.filter(r => r.status === 'Absent').length,
    };
  });

  const depts = Array.from(new Set(rows.map(r => r.user.department))).sort();
  const byDepartment = depts.map(dept => {
    const bucket = rows.filter(r => r.user.department === dept);
    return {
      department: dept,
      total: bucket.length,
      present: bucket.filter(isPresent).length,
      leave: bucket.filter(r => r.status === 'Leave').length,
      absent: bucket.filter(r => r.status === 'Absent').length,
    };
  });

  return {
    date: target,
    totalHeadcount,
    presentCount,
    lateCount,
    leaveCount,
    absentCount,
    attendanceRatePct,
    byRole,
    byDepartment,
  };
};

// Editable Work Activity Logs (Manager can edit via PUT /admin/work-logs/:userId/:entryId)
export const getManagerWorkLogsMock = async (
  dateStr?: string,
  userId = 'All',
): Promise<HRWorkLogRecord[]> => {
  await delay();
  const target = dateStr || getTodayISTKey();
  return managerWorkLogsStore
    .filter(l => l.date === target && (userId === 'All' || l.user._id === userId))
    .map(l => ({
      ...l,
      user: { ...l.user },
      entries: l.entries.map(e => ({ ...e })),
    }));
};

export const getManagerWorkLogProjectsMock = async () => {
  await delay(25);
  return MANAGER_WORK_LOG_PROJECTS.map(p => ({ ...p }));
};

export const updateManagerWorkLogEntryMock = async (
  userId: string,
  entryId: string,
  payload: {
    timeSlot: string;
    activity: string;
    projectId?: string;
    status: NonNullable<WorkLogEntry['status']>;
    linkUrl?: string;
  },
): Promise<WorkLogEntry> => {
  await delay();
  if (!payload.activity.trim()) {
    throw new Error('Activity description is required');
  }
  const logIdx = managerWorkLogsStore.findIndex(l => l.user._id === userId);
  if (logIdx === -1) throw new Error('Work log not found for user');
  const log = managerWorkLogsStore[logIdx];
  const entryIdx = log.entries.findIndex(e => e._id === entryId);
  if (entryIdx === -1) throw new Error('Work log entry not found');

  const proj = payload.projectId
    ? MANAGER_WORK_LOG_PROJECTS.find(p => p._id === payload.projectId)
    : undefined;

  const updatedEntry: WorkLogEntry = {
    ...log.entries[entryIdx],
    timeSlot: payload.timeSlot,
    activity: payload.activity.trim(),
    project: proj ? { _id: proj._id, name: proj.name } : undefined,
    status: payload.status,
    linkUrl: payload.linkUrl?.trim() || undefined,
  };
  const nextEntries = [...log.entries];
  nextEntries[entryIdx] = updatedEntry;
  managerWorkLogsStore[logIdx] = { ...log, entries: nextEntries };
  return { ...updatedEntry };
};

// Notifications
export const getManagerNotificationsMock = async (): Promise<EmployeeNotification[]> => {
  await delay(30);
  return managerNotificationsStore.map(n => ({ ...n }));
};

export const markManagerNotificationReadMock = async (id: string): Promise<void> => {
  await delay(20);
  managerNotificationsStore = managerNotificationsStore.map(n =>
    n._id === id ? { ...n, readStatus: true } : n,
  );
};

export const markAllManagerNotificationsReadMock = async (): Promise<void> => {
  await delay(20);
  managerNotificationsStore = managerNotificationsStore.map(n => ({
    ...n,
    readStatus: true,
  }));
};

// ---------------- Manager Batch 2: Salary ----------------
const createInitialManagerSalaries = (users: AdminManagedUser[]): HRSalaryRecord[] => {
  const ist = getISTDate();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const month = monthNames[ist.getMonth()];
  const year = ist.getFullYear();
  return users.map((u, idx) => {
    const absentDays = idx === 3 ? 1 : 0;
    const presentDays = 22 - absentDays;
    const bonusAmount = idx === 0 ? 3000 : 0;
    const calc = calculateHRPayslipData(
      u.salary,
      presentDays,
      absentDays,
      month,
      year,
      u.pfEnabled,
      bonusAmount,
    );
    const isCredited = idx === 1 || idx === 2;
    return {
      _id: `mgr-sal-${u._id}`,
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
      isCredited,
      creditedOn: isCredited ? new Date().toISOString() : undefined,
      calc,
    };
  });
};

let managerSalariesStore: HRSalaryRecord[] = createInitialManagerSalaries(managerUsersStore);

export const getManagerSalariesMock = async (): Promise<HRSalaryRecord[]> => {
  await delay();
  return managerSalariesStore.map(s => ({ ...s, calc: { ...s.calc } }));
};

export const calculateManagerSalaryMock = async (
  salaryId: string,
  payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
): Promise<HRSalaryRecord> => {
  await delay();
  const idx = managerSalariesStore.findIndex(s => s._id === salaryId);
  if (idx === -1) throw new Error('Salary record not found');
  const current = managerSalariesStore[idx];
  const calc = calculateHRPayslipData(
    current.annualCtc,
    current.presentDays,
    payload.absentDays,
    current.month,
    current.year,
    payload.pfEnabled,
    payload.bonusAmount,
  );
  const updated: HRSalaryRecord = {
    ...current,
    absentDays: Math.max(0, Number(payload.absentDays) || 0),
    bonusAmount: Math.max(0, Number(payload.bonusAmount) || 0),
    pfEnabled: payload.pfEnabled,
    calc,
  };
  managerSalariesStore[idx] = updated;
  return { ...updated, calc: { ...updated.calc } };
};

export const creditManagerSalaryMock = async (
  salaryId: string,
): Promise<HRSalaryRecord> => {
  await delay();
  const idx = managerSalariesStore.findIndex(s => s._id === salaryId);
  if (idx === -1) throw new Error('Salary record not found');
  const updated: HRSalaryRecord = {
    ...managerSalariesStore[idx],
    isCredited: true,
    creditedOn: new Date().toISOString(),
  };
  managerSalariesStore[idx] = updated;
  return { ...updated, calc: { ...updated.calc } };
};

// ---------------- Manager Batch 2: Leave Management ----------------
const createInitialManagerLeaves = (): AdminLeaveRecord[] => {
  const today = getTodayISTKey();
  return [
    {
      _id: 'mgr-lv-101',
      userId: 'emp-103',
      userName: 'Karan Joshi',
      role: 'employee',
      department: 'Sales',
      position: 'Sales Executive',
      leaveType: 'Casual',
      fromDate: today,
      toDate: today,
      totalDays: 1,
      halfDay: false,
      reason: 'Personal family travel.',
      status: 'Pending',
      appliedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    },
    {
      _id: 'mgr-lv-102',
      userId: 'emp-101',
      userName: 'Om Ganesh Bite',
      role: 'employee',
      department: 'Technical',
      position: 'React Native Developer',
      leaveType: 'Sick',
      fromDate: today,
      toDate: today,
      totalDays: 0.5,
      halfDay: true,
      reason: 'Medical checkup.',
      status: 'Pending',
      appliedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    },
    {
      _id: 'mgr-lv-103',
      userId: 'emp-102',
      userName: 'Meera Iyer',
      role: 'employee',
      department: 'Sales',
      position: 'BA',
      leaveType: 'Sick',
      fromDate: today,
      toDate: today,
      totalDays: 1,
      halfDay: false,
      reason: 'Rest advised by doctor.',
      status: 'Approved',
      approvalRemarks: 'Approved by Manager',
      appliedAt: new Date(Date.now() - 20 * 3600 * 1000).toISOString(),
    },
  ];
};

let managerLeavesStore: AdminLeaveRecord[] = createInitialManagerLeaves();
let managerLeaveAllowances: Record<string, number> = {
  'u-hr-01': 15,
  'u-lead-01': 15,
  'u-techlead-01': 15,
  'emp-101': 12,
  'emp-102': 12,
  'emp-103': 12,
};

export const getManagerLeavesMock = async (): Promise<AdminLeaveRecord[]> => {
  await delay();
  return managerLeavesStore.map(l => ({ ...l }));
};

export const approveManagerLeaveMock = async (
  leaveId: string,
  remarks = '',
): Promise<AdminLeaveRecord> => {
  await delay();
  const idx = managerLeavesStore.findIndex(l => l._id === leaveId);
  if (idx === -1) throw new Error('Leave request not found');
  const updated: AdminLeaveRecord = {
    ...managerLeavesStore[idx],
    status: 'Approved',
    approvalRemarks: remarks.trim() || 'Approved by Manager',
  };
  managerLeavesStore[idx] = updated;
  return { ...updated };
};

export const rejectManagerLeaveMock = async (
  leaveId: string,
  remarks = '',
): Promise<AdminLeaveRecord> => {
  await delay();
  const idx = managerLeavesStore.findIndex(l => l._id === leaveId);
  if (idx === -1) throw new Error('Leave request not found');
  const updated: AdminLeaveRecord = {
    ...managerLeavesStore[idx],
    status: 'Rejected',
    approvalRemarks: remarks.trim() || 'Rejected by Manager',
  };
  managerLeavesStore[idx] = updated;
  return { ...updated };
};

export const getManagerUserLeaveAllowanceMock = async (userId: string): Promise<number> => {
  await delay(25);
  return managerLeaveAllowances[userId] ?? 12;
};

export const updateManagerUserLeaveAllowanceMock = async (
  userId: string,
  allowance: number,
): Promise<number> => {
  await delay();
  const val = Number(allowance);
  if (Number.isNaN(val) || val < 0 || val > 60) {
    throw new Error('Leave allowance must be between 0 and 60 days');
  }
  managerLeaveAllowances[userId] = Math.round(val);
  return managerLeaveAllowances[userId];
};

// ---------------- Manager Batch 2: Generate Letter ----------------
let managerSentLettersStore: HRSentLetterLog[] = [];

export const getManagerSentLettersMock = async (): Promise<HRSentLetterLog[]> => {
  await delay(25);
  return managerSentLettersStore.map(l => ({ ...l }));
};

export const sendManagerLetterMock = async (payload: {
  recipientName: string;
  recipientEmail: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
}): Promise<HRSentLetterLog> => {
  await delay();
  if (!payload.recipientName.trim() || !payload.recipientEmail.trim()) {
    throw new Error('Recipient name and email are required');
  }
  const entry: HRSentLetterLog = {
    _id: `mgr-letter-${Date.now()}`,
    recipientName: payload.recipientName.trim(),
    recipientEmail: payload.recipientEmail.trim(),
    employeeType: payload.employeeType,
    category: payload.category,
    position: payload.position,
    sentAt: new Date().toISOString(),
  };
  managerSentLettersStore = [entry, ...managerSentLettersStore];
  return { ...entry };
};

// ---------------- Manager Batch 2: Hiring ----------------
const MANAGER_INTERVIEWERS: HRInterviewerOption[] = [
  { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr', position: 'HR Manager' },
  { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead', position: 'Team Lead' },
  { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead', position: 'Tech Lead' },
];

const MANAGER_HIRING_VACANCIES: HRHiringVacancy[] = [
  { _id: 'mvac-1', title: 'Front-End Developer', department: 'Technical', openings: 2, priority: 'High', status: 'Open' },
  { _id: 'mvac-2', title: 'Sales Executive', department: 'Sales', openings: 1, priority: 'Medium', status: 'Open' },
];

const createInitialManagerHiringCandidates = (): HRHiringCandidate[] => [
  {
    _id: 'mgr-cand-1',
    name: 'Ritika Deshmukh',
    email: 'ritika.d@example.com',
    phone: '+91 98221 33445',
    role: 'Front-End Developer',
    source: 'LinkedIn',
    status: 'Interview Scheduled',
    interviewDate: getTodayISTKey(),
    resumeName: 'Ritika_Deshmukh_Frontend.pdf',
    notes: '3.5 years React & TypeScript.',
    assignedInterviewerIds: ['u-lead-01', 'u-techlead-01'],
    decisions: [
      {
        interviewerId: 'u-lead-01',
        interviewerName: 'Aarav Mehta',
        role: 'Team Lead',
        decision: 'Selected',
        remarks: 'Strong UI architecture.',
        decidedAt: new Date().toISOString(),
      },
      {
        interviewerId: 'u-techlead-01',
        interviewerName: 'Kunal Joshi',
        role: 'Tech Lead',
        decision: 'Pending',
      },
    ],
    createdAt: new Date().toISOString(),
  },
];

let managerHiringCandidatesStore: HRHiringCandidate[] = createInitialManagerHiringCandidates();

export const getManagerHiringCandidatesMock = async (): Promise<HRHiringCandidate[]> => {
  await delay();
  return managerHiringCandidatesStore.map(c => ({
    ...c,
    assignedInterviewerIds: [...c.assignedInterviewerIds],
    decisions: c.decisions.map(d => ({ ...d })),
  }));
};

export const getManagerHiringVacanciesMock = async (): Promise<HRHiringVacancy[]> => {
  await delay(25);
  return MANAGER_HIRING_VACANCIES.map(v => ({ ...v }));
};

export const getManagerEligibleInterviewersMock = async (): Promise<HRInterviewerOption[]> => {
  await delay(25);
  return MANAGER_INTERVIEWERS.map(i => ({ ...i }));
};

export const parseManagerResumeMock = async (fileName: string) => {
  await delay(80);
  return {
    fileName,
    name: 'Nikhil Rao',
    email: 'nikhil.rao@example.com',
    phone: '+91 98233 44556',
    notes: `Auto-parsed from ${fileName}: React Native & Node.js developer.`,
  };
};

export const createManagerHiringCandidateMock = async (payload: {
  name: string;
  email: string;
  phone: string;
  role: string;
  source: HRHiringCandidate['source'];
  status: HRHiringStatus;
  interviewDate?: string;
  resumeName?: string;
  notes?: string;
  assignedInterviewerIds: string[];
}): Promise<HRHiringCandidate> => {
  await delay();
  const decisions = payload.assignedInterviewerIds.map(id => {
    const auth = MANAGER_INTERVIEWERS.find(i => i._id === id);
    return {
      interviewerId: id,
      interviewerName: auth?.name || 'Interviewer',
      role: auth?.position || 'Interviewer',
      decision: 'Pending' as const,
    };
  });
  const created: HRHiringCandidate = {
    _id: `mgr-cand-${Date.now()}`,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone.trim(),
    role: payload.role,
    source: payload.source,
    status: payload.status,
    interviewDate: payload.interviewDate,
    resumeName: payload.resumeName,
    notes: payload.notes?.trim(),
    assignedInterviewerIds: [...payload.assignedInterviewerIds],
    decisions,
    createdAt: new Date().toISOString(),
  };
  managerHiringCandidatesStore = [created, ...managerHiringCandidatesStore];
  return { ...created, decisions: created.decisions.map(d => ({ ...d })) };
};

export const updateManagerHiringCandidateMock = async (
  candidateId: string,
  payload: Partial<Pick<HRHiringCandidate, 'name' | 'email' | 'phone' | 'role' | 'source' | 'status' | 'interviewDate' | 'notes'>>,
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = managerHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const updated = { ...managerHiringCandidatesStore[idx], ...payload };
  managerHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const assignManagerInterviewersMock = async (
  candidateId: string,
  interviewerIds: string[],
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = managerHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const existing = managerHiringCandidatesStore[idx];
  const nextDecisions = interviewerIds.map(id => {
    const prev = existing.decisions.find(d => d.interviewerId === id);
    if (prev) return { ...prev };
    const auth = MANAGER_INTERVIEWERS.find(i => i._id === id);
    return {
      interviewerId: id,
      interviewerName: auth?.name || 'Interviewer',
      role: auth?.position || 'Interviewer',
      decision: 'Pending' as const,
    };
  });
  const updated = {
    ...existing,
    assignedInterviewerIds: [...interviewerIds],
    decisions: nextDecisions,
  };
  managerHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const sendManagerHiringEmailMock = async (
  candidateId: string,
  subject: string,
  _body: string,
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = managerHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const updated = {
    ...managerHiringCandidatesStore[idx],
    lastEmailSent: { subject: subject.trim(), sentAt: new Date().toISOString() },
  };
  managerHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

// ---------------- Manager Batch 3: Profile Verification ----------------
const buildMgrDocs = (
  preset: 'verified' | 'partial' | 'pending',
): Record<HRDocumentKey, HRVerificationDoc> => {
  const keys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
  const out = {} as Record<HRDocumentKey, HRVerificationDoc>;
  keys.forEach((key, idx) => {
    if (preset === 'verified') {
      out[key] = { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: true };
    } else if (preset === 'partial') {
      out[key] =
        idx < 6
          ? { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: true }
          : { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: false };
    } else {
      out[key] =
        idx < 5
          ? { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: false }
          : { verified: false };
    }
  });
  return out;
};

const createInitialManagerVerificationUsers = (): HRVerificationUser[] => [
  {
    _id: 'emp-101',
    name: 'Om Ganesh Bite',
    email: 'ombite121@gmail.com',
    role: 'employee',
    position: 'React Native Developer',
    department: 'Technical',
    employeeId: 'QT-EMP101',
    joinedDate: '2024-03-01',
    profileVerified: false,
    documents: buildMgrDocs('partial'),
  },
  {
    _id: 'u-lead-01',
    name: 'Aarav Mehta',
    email: 'leader@qirotech.com',
    role: 'team_lead',
    position: 'Team Lead',
    department: 'Technical',
    employeeId: 'QT-LDR004',
    joinedDate: '2022-01-10',
    profileVerified: false,
    documents: buildMgrDocs('pending'),
  },
  {
    _id: 'u-techlead-01',
    name: 'Kunal Joshi',
    email: 'techlead@qirotech.com',
    role: 'tech_lead',
    position: 'Tech Lead',
    department: 'Technical',
    employeeId: 'QT-TL002',
    joinedDate: '2021-08-15',
    profileVerified: true,
    documents: buildMgrDocs('verified'),
  },
];

let managerVerificationStore: HRVerificationUser[] =
  createInitialManagerVerificationUsers();

export const getManagerVerificationUsersMock = async (): Promise<
  HRVerificationUser[]
> => {
  await delay();
  return managerVerificationStore.map(u => ({
    ...u,
    documents: Object.fromEntries(
      Object.entries(u.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  }));
};

export const verifyManagerUserDocumentMock = async (
  userId: string,
  docKey: HRDocumentKey,
  verified: boolean,
  rejectionReason = '',
): Promise<HRVerificationUser> => {
  await delay();
  const idx = managerVerificationStore.findIndex(u => u._id === userId);
  if (idx === -1) throw new Error('User not found');
  const user = managerVerificationStore[idx];
  const nextDocs: Record<HRDocumentKey, HRVerificationDoc> = {
    ...user.documents,
    [docKey]: {
      ...user.documents[docKey],
      verified,
      rejectionReason: verified ? '' : rejectionReason.trim(),
    },
  };
  const allUploaded = Object.values(nextDocs).filter(d => Boolean(d.path));
  const profileVerified =
    allUploaded.length === Object.keys(HR_DOCUMENT_LABELS).length &&
    allUploaded.every(d => d.verified);
  const updated: HRVerificationUser = { ...user, documents: nextDocs, profileVerified };
  managerVerificationStore[idx] = updated;
  return {
    ...updated,
    documents: Object.fromEntries(
      Object.entries(updated.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  };
};

// ---------------- Manager Batch 3: Manager Profile ----------------
const createInitialManagerProfile = (): HRProfileData => ({
  _id: 'u-mgr-01',
  name: 'Sanjay Kapoor',
  email: 'manager@qirotech.com',
  employeeId: 'QT-MGR001',
  department: 'Management',
  position: 'Manager',
  role: 'manager',
  phone: '+91 98200 10002',
  address: 'Aundh, Pune, Maharashtra',
  bankName: 'ICICI Bank',
  bankIFSC: 'ICIC0000456',
  bankAccountNumber: '000401556789',
  panNumber: 'ABCPK5678M',
  pfNumber: 'MH/PUN/0012345/000/0000042',
  uanNumber: '101234560042',
  isMarried: true,
  marriageAnniversary: '14/02/2018',
  profileVerified: true,
  documents: buildMgrDocs('verified'),
});

let managerProfileStore: HRProfileData = createInitialManagerProfile();

export const getManagerProfileMock = async (): Promise<HRProfileData> => {
  await delay();
  return {
    ...managerProfileStore,
    documents: Object.fromEntries(
      Object.entries(managerProfileStore.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  };
};

export const updateManagerProfileMock = async (
  payload: Partial<
    Pick<
      HRProfileData,
      | 'employeeId'
      | 'phone'
      | 'address'
      | 'bankName'
      | 'bankIFSC'
      | 'bankAccountNumber'
      | 'panNumber'
      | 'pfNumber'
      | 'uanNumber'
      | 'isMarried'
      | 'marriageAnniversary'
    >
  >,
  uploadedDocKeys: HRDocumentKey[] = [],
): Promise<HRProfileData> => {
  await delay();
  const nextDocs = { ...managerProfileStore.documents };
  uploadedDocKeys.forEach(key => {
    nextDocs[key] = {
      path: `https://ik.imagekit.io/qirotech/manager/${key}_${Date.now()}.jpg`,
      verified: false,
      rejectionReason: '',
    };
  });
  managerProfileStore = {
    ...managerProfileStore,
    ...payload,
    documents: nextDocs,
  };
  return getManagerProfileMock();
};
