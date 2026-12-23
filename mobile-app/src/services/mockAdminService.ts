import { getISTDate, getTodayISTKey, pad2, toYMD } from '../utils/dateUtils';
import { EmployeeNotification } from './mockEmployeeService';
import {
  HRDocumentKey,
  HRHiringCandidate,
  HRHiringStatus,
  HRHiringVacancy,
  HRInterviewerOption,
  HRSalaryRecord,
  HRSentLetterLog,
  HRVerificationDoc,
  HRVerificationUser,
  HRWorkLogRecord,
  HR_DOCUMENT_LABELS,
  calculateHRPayslipData,
} from './mockHRService';

export type AdminSystemRole =
  | 'admin'
  | 'manager'
  | 'hr'
  | 'team_lead'
  | 'tech_lead'
  | 'employee';

export interface AdminManagedUser {
  _id: string;
  name: string;
  email: string;
  employeeId: string;
  phone: string;
  address: string;
  role: AdminSystemRole;
  position: string;
  department: string;
  salary: number;
  salaryPaymentStatus: 'Paid' | 'Unpaid';
  pfEnabled: boolean;
  isActive: boolean;
  dateOfJoining: string;
  reportingManager?: { _id: string; name: string; role: string };
  technicalReporting?: { _id: string; name: string; role: string };
  administrativeReporting?: { _id: string; name: string; role: string };
}

export interface AdminAttendanceRow {
  _id: string;
  date: string;
  user: {
    _id: string;
    name: string;
    email: string;
    role: AdminSystemRole;
    position: string;
    department: string;
    employeeId: string;
  };
  status:
    | 'Present'
    | 'Late'
    | 'Early Checkout'
    | 'Half Day'
    | 'Leave'
    | 'Absent';
  checkIn: string | null;
  checkOut: string | null;
  total_break_minutes: number;
  total_working_minutes: number;
}

export interface AdminPresenceReport {
  date: string;
  totalHeadcount: number;
  presentCount: number;
  lateCount: number;
  leaveCount: number;
  absentCount: number;
  attendanceRatePct: number;
  byRole: { roleLabel: string; total: number; present: number; leave: number; absent: number }[];
  byDepartment: { department: string; total: number; present: number; leave: number; absent: number }[];
}

export interface AdminHoliday {
  _id: string;
  date: string; // YYYY-MM-DD
  description: string;
  type: 'CUSTOM' | 'WEEKEND';
}

export interface AdminDashboardLeaveItem {
  _id: string;
  userName: string;
  role: AdminSystemRole;
  leaveType: string;
  fromDate: string;
  toDate: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export interface AdminDashboardSummary {
  totalManagers: number;
  totalTeamLeads: number;
  totalTechLeads: number;
  totalBA: number;
  totalSalesExecutives: number;
  todaysPresent: number;
  todayLeaveCount: number;
  totalProjects: number;
  pendingProfiles: number;
  positionDistribution: { position: string; count: number; percentage: number }[];
  projectStatusCounts: { name: string; value: number; color: string }[];
  recentLeaves: AdminDashboardLeaveItem[];
}

const delay = (ms = 60) => new Promise<void>(resolve => setTimeout(() => resolve(), ms));

const createInitialAdminUsers = (): AdminManagedUser[] => [
  {
    _id: 'u-admin-01',
    name: 'Vikram Rao',
    email: 'admin@qirotech.com',
    employeeId: 'QT-ADM001',
    phone: '+91 98200 10001',
    address: 'Baner, Pune',
    role: 'admin',
    position: 'Admin',
    department: 'Management',
    salary: 2400000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: false,
    isActive: true,
    dateOfJoining: '2020-01-01',
  },
  {
    _id: 'u-mgr-01',
    name: 'Sanjay Kapoor',
    email: 'manager@qirotech.com',
    employeeId: 'QT-MGR001',
    phone: '+91 98200 10002',
    address: 'Aundh, Pune',
    role: 'manager',
    position: 'Manager',
    department: 'Management',
    salary: 1800000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2021-03-10',
  },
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
    reportingManager: { _id: 'u-mgr-01', name: 'Sanjay Kapoor', role: 'manager' },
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
    reportingManager: { _id: 'u-mgr-01', name: 'Sanjay Kapoor', role: 'manager' },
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
    reportingManager: { _id: 'u-mgr-01', name: 'Sanjay Kapoor', role: 'manager' },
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
    reportingManager: { _id: 'u-mgr-01', name: 'Sanjay Kapoor', role: 'manager' },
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

const createInitialAdminHolidays = (): AdminHoliday[] => {
  const ist = getISTDate();
  const y = ist.getFullYear();
  const m = pad2(ist.getMonth() + 1);
  return [
    { _id: 'hol-1', date: `${y}-${m}-25`, description: 'Christmas', type: 'CUSTOM' },
    { _id: 'hol-2', date: `${y}-01-26`, description: 'Republic Day', type: 'CUSTOM' },
    { _id: 'hol-3', date: `${y}-08-15`, description: 'Independence Day', type: 'CUSTOM' },
    { _id: 'hol-4', date: `${y}-10-02`, description: 'Gandhi Jayanti', type: 'CUSTOM' },
  ];
};

const createInitialAdminNotifications = (): EmployeeNotification[] => [
  {
    _id: 'adm-n-1',
    message: 'Om Ganesh Bite submitted a profile document for verification.',
    readStatus: false,
    timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
  },
  {
    _id: 'adm-n-2',
    message: 'New leave request from Karan Joshi awaiting approval.',
    readStatus: false,
    timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  },
  {
    _id: 'adm-n-3',
    message: 'Aarav Mehta checked in at 09:46 AM (attendance update).',
    readStatus: false,
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    _id: 'adm-n-4',
    message: 'Task "API Auth Refactor" was marked delayed.',
    readStatus: true,
    timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
];

const createInitialAdminAttendance = (users: AdminManagedUser[]): AdminAttendanceRow[] => {
  const today = getTodayISTKey();
  const ist = getISTDate();
  const y = ist.getFullYear();
  const m = ist.getMonth();
  const d = ist.getDate();

  return users
    .filter(u => u.role !== 'admin')
    .map((u, idx) => {
      const status: AdminAttendanceRow['status'] =
        idx === 4 ? 'Leave' : idx === 6 ? 'Absent' : idx === 2 ? 'Late' : 'Present';
      const hasCheck = status !== 'Leave' && status !== 'Absent';
      return {
        _id: `adm-att-${u._id}`,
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
          ? new Date(y, m, d, status === 'Late' ? 10 : 9, status === 'Late' ? 18 : 42).toISOString()
          : null,
        checkOut: null,
        total_break_minutes: hasCheck ? 25 : 0,
        total_working_minutes: hasCheck ? 310 : 0,
      };
    });
};

const createInitialDashboardLeaves = (): AdminDashboardLeaveItem[] => {
  const today = getTodayISTKey();
  return [
    {
      _id: 'adm-lv-1',
      userName: 'Karan Joshi',
      role: 'employee',
      leaveType: 'Casual',
      fromDate: today,
      toDate: today,
      status: 'Pending',
    },
    {
      _id: 'adm-lv-2',
      userName: 'Kunal Joshi',
      role: 'tech_lead',
      leaveType: 'Sick',
      fromDate: today,
      toDate: today,
      status: 'Approved',
    },
    {
      _id: 'adm-lv-3',
      userName: 'Meera Iyer',
      role: 'employee',
      leaveType: 'Casual',
      fromDate: today,
      toDate: today,
      status: 'Rejected',
    },
  ];
};

const PROJECT_STATUS_COLORS: Record<string, string> = {
  Completed: '#0E4D64',
  'In Progress': '#12637E',
  Planning: '#1A9DC2',
  'To Do': '#4CB5D3',
  'On Hold': '#8AD0E3',
  Cancelled: '#94A3B8',
};

let adminUsersStore: AdminManagedUser[] = createInitialAdminUsers();
let adminHolidaysStore: AdminHoliday[] = createInitialAdminHolidays();
let adminNotificationsStore: EmployeeNotification[] = createInitialAdminNotifications();
let adminAttendanceStore: AdminAttendanceRow[] = createInitialAdminAttendance(adminUsersStore);
let adminDashboardLeavesStore: AdminDashboardLeaveItem[] = createInitialDashboardLeaves();

export const resetMockAdminStore = (): void => {
  adminUsersStore = createInitialAdminUsers();
  adminHolidaysStore = createInitialAdminHolidays();
  adminNotificationsStore = createInitialAdminNotifications();
  adminAttendanceStore = createInitialAdminAttendance(adminUsersStore);
  adminDashboardLeavesStore = createInitialDashboardLeaves();
  adminLeavesStore = createInitialAdminLeaves();
  adminLeaveAllowances = createInitialLeaveAllowances();
  adminSalariesStore = createInitialAdminSalaries(adminUsersStore);
  adminVerificationStore = createInitialAdminVerificationUsers();
  adminSentLettersStore = [];
  adminHiringCandidatesStore = createInitialAdminHiringCandidates();
};

export const getAdminDashboardSummaryMock = async (): Promise<AdminDashboardSummary> => {
  await delay();
  const personnel = adminUsersStore;
  const chartUsers = personnel.filter(
    u => u.role !== 'admin' && u.isActive && u.position.trim(),
  );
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
    { name: 'Completed', value: 2, color: PROJECT_STATUS_COLORS.Completed },
    { name: 'In Progress', value: 3, color: PROJECT_STATUS_COLORS['In Progress'] },
    { name: 'Planning', value: 1, color: PROJECT_STATUS_COLORS.Planning },
    { name: 'To Do', value: 1, color: PROJECT_STATUS_COLORS['To Do'] },
    { name: 'On Hold', value: 0, color: PROJECT_STATUS_COLORS['On Hold'] },
    { name: 'Cancelled', value: 0, color: PROJECT_STATUS_COLORS.Cancelled },
  ];

  const isPresent = (r: AdminAttendanceRow) =>
    r.status === 'Present' || r.status === 'Late' || r.status === 'Early Checkout' || r.status === 'Half Day';

  return {
    totalManagers: personnel.filter(u => u.role === 'manager').length,
    totalTeamLeads: personnel.filter(u => u.role === 'team_lead').length,
    totalTechLeads: personnel.filter(u => u.role === 'tech_lead').length,
    totalBA: personnel.filter(u => u.role === 'employee' && u.position === 'BA').length,
    totalSalesExecutives: personnel.filter(
      u => u.role === 'employee' && u.position === 'Sales Executive',
    ).length,
    todaysPresent: adminAttendanceStore.filter(isPresent).length,
    todayLeaveCount: adminDashboardLeavesStore.filter(l => l.status === 'Approved').length,
    totalProjects: projectStatusCounts.reduce((acc, s) => acc + s.value, 0),
    pendingProfiles: 2,
    positionDistribution,
    projectStatusCounts,
    recentLeaves: adminDashboardLeavesStore.map(l => ({ ...l })),
  };
};

// Centralized User Management (Admin Scope)
export const getAdminManagedUsersMock = async (): Promise<AdminManagedUser[]> => {
  await delay();
  return adminUsersStore.map(u => ({ ...u }));
};

export const getAdminReportingAuthoritiesMock = async () => {
  await delay(30);
  return adminUsersStore
    .filter(u => ['admin', 'manager', 'hr', 'team_lead', 'tech_lead'].includes(u.role))
    .map(u => ({ _id: u._id, name: u.name, role: u.role, position: u.position }));
};

export const createAdminManagedUserMock = async (payload: {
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
  if (!payload.name.trim() || !payload.email.trim()) {
    throw new Error('Full name and email are required');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim())) {
    throw new Error('Enter a valid email address');
  }
  const findAuth = (id?: string) => {
    const match = id ? adminUsersStore.find(u => u._id === id) : undefined;
    return match ? { _id: match._id, name: match.name, role: match.role } : undefined;
  };
  const salaryVal = Math.max(0, Number(payload.salary) || 0);
  const created: AdminManagedUser = {
    _id: `adm-u-${Date.now()}`,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    employeeId: `QT-${payload.role.toUpperCase().slice(0, 3)}${String(adminUsersStore.length + 101)}`,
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
  adminUsersStore = [created, ...adminUsersStore];
  return { ...created };
};

export const updateAdminManagedUserMock = async (
  userId: string,
  payload: Partial<
    Omit<AdminManagedUser, '_id' | 'employeeId' | 'reportingManager' | 'technicalReporting'>
  > & { reportingManagerId?: string; technicalReportingId?: string },
): Promise<AdminManagedUser> => {
  await delay();
  const idx = adminUsersStore.findIndex(u => u._id === userId);
  if (idx === -1) throw new Error('User not found');
  const findAuth = (id?: string) => {
    const match = id ? adminUsersStore.find(u => u._id === id) : undefined;
    return match ? { _id: match._id, name: match.name, role: match.role } : undefined;
  };
  const cur = adminUsersStore[idx];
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
  adminUsersStore[idx] = updated;
  return { ...updated };
};

export const deleteAdminManagedUserMock = async (userId: string): Promise<void> => {
  await delay();
  adminUsersStore = adminUsersStore.filter(u => u._id !== userId);
};

// Attendance & Presence Report
export const getAdminAttendanceByDateMock = async (
  dateStr?: string,
): Promise<AdminAttendanceRow[]> => {
  await delay();
  const target = dateStr || getTodayISTKey();
  return adminAttendanceStore.map(r => ({ ...r, date: target, user: { ...r.user } }));
};

export const getAdminPresenceReportMock = async (
  dateStr?: string,
): Promise<AdminPresenceReport> => {
  await delay(40);
  const target = dateStr || getTodayISTKey();
  const rows = adminAttendanceStore;
  const isPresent = (r: AdminAttendanceRow) =>
    r.status === 'Present' || r.status === 'Late' || r.status === 'Early Checkout' || r.status === 'Half Day';
  const presentCount = rows.filter(isPresent).length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const leaveCount = rows.filter(r => r.status === 'Leave').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const totalHeadcount = rows.length;
  const attendanceRatePct = totalHeadcount ? Math.round((presentCount / totalHeadcount) * 100) : 0;

  const roleGroups: { key: AdminSystemRole[]; label: string }[] = [
    { key: ['manager'], label: 'Manager' },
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

// Holiday Calendar CRUD
export const getAdminHolidaysMock = async (
  year: number,
  month?: number, // 0-11 optional for yearly view
): Promise<AdminHoliday[]> => {
  await delay(40);
  const custom = adminHolidaysStore.filter(h => {
    const [hy, hm] = h.date.split('-').map(Number);
    if (hy !== year) return false;
    if (month !== undefined && hm - 1 !== month) return false;
    return true;
  });

  const weekends: AdminHoliday[] = [];
  const startMonth = month !== undefined ? month : 0;
  const endMonth = month !== undefined ? month : 11;
  for (let m = startMonth; m <= endMonth; m += 1) {
    const days = new Date(year, m + 1, 0).getDate();
    for (let d = 1; d <= days; d += 1) {
      const dt = new Date(year, m, d);
      const dayOfWeek = dt.getDay();
      if (dayOfWeek === 0 || dayOfWeek === 6) {
        const key = toYMD(dt);
        if (!custom.some(c => c.date === key)) {
          weekends.push({
            _id: `wk-${key}`,
            date: key,
            description: dayOfWeek === 0 ? 'Sunday Weekend' : 'Saturday Weekend',
            type: 'WEEKEND',
          });
        }
      }
    }
  }
  return [...custom, ...weekends].sort((a, b) => a.date.localeCompare(b.date));
};

export const createAdminHolidayMock = async (
  date: string,
  description: string,
): Promise<AdminHoliday> => {
  await delay();
  if (!date.trim() || !description.trim()) {
    throw new Error('Date and description are required');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    throw new Error('Date must be in YYYY-MM-DD format');
  }
  const existing = adminHolidaysStore.find(h => h.date === date.trim());
  if (existing) {
    throw new Error('A custom holiday already exists on this date');
  }
  const created: AdminHoliday = {
    _id: `hol-${Date.now()}`,
    date: date.trim(),
    description: description.trim(),
    type: 'CUSTOM',
  };
  adminHolidaysStore = [...adminHolidaysStore, created];
  return { ...created };
};

export const deleteAdminHolidayMock = async (holiday: AdminHoliday): Promise<void> => {
  await delay();
  if (holiday.type === 'WEEKEND') {
    throw new Error('Weekend holidays cannot be removed');
  }
  adminHolidaysStore = adminHolidaysStore.filter(h => h._id !== holiday._id);
};

// Notifications
export const getAdminNotificationsMock = async (): Promise<EmployeeNotification[]> => {
  await delay(30);
  return adminNotificationsStore.map(n => ({ ...n }));
};

export const markAdminNotificationReadMock = async (id: string): Promise<void> => {
  await delay(20);
  adminNotificationsStore = adminNotificationsStore.map(n =>
    n._id === id ? { ...n, readStatus: true } : n,
  );
};

export const markAllAdminNotificationsReadMock = async (): Promise<void> => {
  await delay(20);
  adminNotificationsStore = adminNotificationsStore.map(n => ({
    ...n,
    readStatus: true,
  }));
};

// ---------------- Admin Batch 2: Leave Management & Allowance ----------------
export interface AdminLeaveRecord {
  _id: string;
  userId: string;
  userName: string;
  role: AdminSystemRole;
  department: string;
  position: string;
  leaveType: 'Casual' | 'Sick' | 'Paid' | 'Other';
  fromDate: string;
  toDate: string;
  totalDays: number;
  halfDay: boolean;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  approvalRemarks?: string;
  appliedAt: string;
}

const createInitialAdminLeaves = (): AdminLeaveRecord[] => {
  const today = getTodayISTKey();
  return [
    {
      _id: 'adm-lv-101',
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
      reason: 'Personal family commitment.',
      status: 'Pending',
      appliedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    },
    {
      _id: 'adm-lv-102',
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
      reason: 'Dental appointment in the second half.',
      status: 'Pending',
      appliedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    },
    {
      _id: 'adm-lv-103',
      userId: 'u-techlead-01',
      userName: 'Kunal Joshi',
      role: 'tech_lead',
      department: 'Technical',
      position: 'Tech Lead',
      leaveType: 'Sick',
      fromDate: today,
      toDate: today,
      totalDays: 1,
      halfDay: false,
      reason: 'Fever and rest advised.',
      status: 'Approved',
      approvalRemarks: 'Approved — take care.',
      appliedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
    },
    {
      _id: 'adm-lv-104',
      userId: 'emp-102',
      userName: 'Meera Iyer',
      role: 'employee',
      department: 'Sales',
      position: 'BA',
      leaveType: 'Casual',
      fromDate: '2026-12-10',
      toDate: '2026-12-11',
      totalDays: 2,
      halfDay: false,
      reason: 'Out of station travel.',
      status: 'Rejected',
      approvalRemarks: 'Client demo scheduled.',
      appliedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    },
  ];
};

const createInitialLeaveAllowances = (): Record<string, number> => ({
  'u-mgr-01': 18,
  'u-hr-01': 15,
  'u-lead-01': 15,
  'u-techlead-01': 15,
  'emp-101': 12,
  'emp-102': 12,
  'emp-103': 12,
});

let adminLeavesStore: AdminLeaveRecord[] = createInitialAdminLeaves();
let adminLeaveAllowances: Record<string, number> = createInitialLeaveAllowances();

export const getAdminLeavesMock = async (): Promise<AdminLeaveRecord[]> => {
  await delay();
  return adminLeavesStore.map(l => ({ ...l }));
};

export const approveAdminLeaveMock = async (
  leaveId: string,
  remarks = '',
): Promise<AdminLeaveRecord> => {
  await delay();
  const idx = adminLeavesStore.findIndex(l => l._id === leaveId);
  if (idx === -1) throw new Error('Leave request not found');
  const updated: AdminLeaveRecord = {
    ...adminLeavesStore[idx],
    status: 'Approved',
    approvalRemarks: remarks.trim() || 'Approved by Admin',
  };
  adminLeavesStore[idx] = updated;
  return { ...updated };
};

export const rejectAdminLeaveMock = async (
  leaveId: string,
  remarks = '',
): Promise<AdminLeaveRecord> => {
  await delay();
  const idx = adminLeavesStore.findIndex(l => l._id === leaveId);
  if (idx === -1) throw new Error('Leave request not found');
  const updated: AdminLeaveRecord = {
    ...adminLeavesStore[idx],
    status: 'Rejected',
    approvalRemarks: remarks.trim() || 'Rejected by Admin',
  };
  adminLeavesStore[idx] = updated;
  return { ...updated };
};

export const getAdminUserLeaveAllowanceMock = async (userId: string): Promise<number> => {
  await delay(30);
  return adminLeaveAllowances[userId] ?? 12;
};

export const updateAdminUserLeaveAllowanceMock = async (
  userId: string,
  allowance: number,
): Promise<number> => {
  await delay();
  const val = Number(allowance);
  if (Number.isNaN(val) || val < 0 || val > 60) {
    throw new Error('Leave allowance must be between 0 and 60 days');
  }
  adminLeaveAllowances[userId] = Math.round(val);
  return adminLeaveAllowances[userId];
};

// ---------------- Admin Batch 2: Teams (STRICTLY READ-ONLY) ----------------
export interface AdminTeamRecord {
  _id: string;
  name: string;
  department: string;
  leadName: string;
  leadRole: string;
  members: { _id: string; name: string; position: string }[];
  projects: string[];
  description: string;
}

const ADMIN_TEAMS_READONLY: AdminTeamRecord[] = [
  {
    _id: 'adm-team-1',
    name: 'Core Mobile Squad',
    department: 'Technical',
    leadName: 'Aarav Mehta',
    leadRole: 'Team Lead',
    members: [
      { _id: 'emp-101', name: 'Om Ganesh Bite', position: 'React Native Developer' },
      { _id: 'u-techlead-01', name: 'Kunal Joshi', position: 'Tech Lead' },
    ],
    projects: ['Qirotec HRMS Mobile App', 'Employee Self-Service Portal'],
    description: 'React Native CLI app parity, design system & automated testing.',
  },
  {
    _id: 'adm-team-2',
    name: 'Platform Backend & QA',
    department: 'Technical',
    leadName: 'Kunal Joshi',
    leadRole: 'Tech Lead',
    members: [
      { _id: 'emp-101', name: 'Om Ganesh Bite', position: 'React Native Developer' },
    ],
    projects: ['Payroll Compliance Engine', 'API Auth Refactor'],
    description: 'Node.js API stability, security hardening & payroll compliance.',
  },
  {
    _id: 'adm-team-3',
    name: 'Growth & Sales Pod',
    department: 'Sales',
    leadName: 'Sanjay Kapoor',
    leadRole: 'Manager',
    members: [
      { _id: 'emp-102', name: 'Meera Iyer', position: 'BA' },
      { _id: 'emp-103', name: 'Karan Joshi', position: 'Sales Executive' },
    ],
    projects: ['Enterprise CRM Rollout'],
    description: 'Client onboarding, business analysis & revenue growth.',
  },
];

export const getAdminTeamsMock = async (): Promise<AdminTeamRecord[]> => {
  await delay();
  return ADMIN_TEAMS_READONLY.map(t => ({
    ...t,
    members: t.members.map(m => ({ ...m })),
    projects: [...t.projects],
  }));
};

// ---------------- Admin Batch 2: Projects (STRICTLY READ-ONLY) ----------------
export const ADMIN_PROJECT_STATUSES = [
  'All',
  'Completed',
  'In Progress',
  'Planning',
  'To Do',
  'On Hold',
  'Cancelled',
] as const;

export interface AdminProjectRecord {
  _id: string;
  name: string;
  description: string;
  status: Exclude<(typeof ADMIN_PROJECT_STATUSES)[number], 'All'>;
  progress: number;
  startDate: string;
  endDate: string;
  teamName: string;
  leadName: string;
}

const ADMIN_PROJECTS_READONLY: AdminProjectRecord[] = [
  {
    _id: 'adm-proj-1',
    name: 'Qirotec HRMS Mobile App',
    description: 'Complete React Native CLI mobile app mirroring all HRMS roles.',
    status: 'In Progress',
    progress: 72,
    startDate: '2026-10-01',
    endDate: '2026-12-30',
    teamName: 'Core Mobile Squad',
    leadName: 'Aarav Mehta',
  },
  {
    _id: 'adm-proj-2',
    name: 'Payroll Compliance Engine',
    description: 'PF, PT, TDS slab automation and payslip generation.',
    status: 'In Progress',
    progress: 54,
    startDate: '2026-11-05',
    endDate: '2026-12-28',
    teamName: 'Platform Backend & QA',
    leadName: 'Kunal Joshi',
  },
  {
    _id: 'adm-proj-3',
    name: 'Employee Self-Service Portal',
    description: 'Document repository, leave calculator & directory.',
    status: 'Completed',
    progress: 100,
    startDate: '2026-08-12',
    endDate: '2026-11-18',
    teamName: 'Core Mobile Squad',
    leadName: 'Aarav Mehta',
  },
  {
    _id: 'adm-proj-4',
    name: 'Enterprise CRM Rollout',
    description: 'Pipeline analytics & sales automation workflows.',
    status: 'Planning',
    progress: 20,
    startDate: '2027-01-05',
    endDate: '2027-03-31',
    teamName: 'Growth & Sales Pod',
    leadName: 'Sanjay Kapoor',
  },
  {
    _id: 'adm-proj-5',
    name: 'API Auth Refactor',
    description: 'JWT rotation & role permission middleware unification.',
    status: 'To Do',
    progress: 10,
    startDate: '2027-01-12',
    endDate: '2027-02-20',
    teamName: 'Platform Backend & QA',
    leadName: 'Kunal Joshi',
  },
];

export const getAdminProjectsMock = async (): Promise<AdminProjectRecord[]> => {
  await delay();
  return ADMIN_PROJECTS_READONLY.map(p => ({ ...p }));
};

// ---------------- Admin Batch 2: Tasks (STRICTLY READ-ONLY) ----------------
export const ADMIN_TASK_STATUSES = [
  'All',
  'Pending',
  'In Progress',
  'R&D',
  'Development',
  'Under Testing',
  'Completed',
  'Delayed',
] as const;

export interface AdminTaskRecord {
  _id: string;
  title: string;
  description: string;
  projectName: string;
  assigneeName: string;
  assignedBy: string;
  status: Exclude<(typeof ADMIN_TASK_STATUSES)[number], 'All'>;
  priority: 'High' | 'Medium' | 'Low';
  dueDate: string;
  isDelayed: boolean;
}

const ADMIN_TASKS_READONLY: AdminTaskRecord[] = [
  {
    _id: 'adm-task-1',
    title: 'Admin Dashboard KPI Integration',
    description: 'Implement 9 KPI cards with drill-down navigation filters.',
    projectName: 'Qirotec HRMS Mobile App',
    assigneeName: 'Om Ganesh Bite',
    assignedBy: 'Aarav Mehta',
    status: 'Completed',
    priority: 'High',
    dueDate: '2026-12-20',
    isDelayed: false,
  },
  {
    _id: 'adm-task-2',
    title: 'API Auth Refactor',
    description: 'Unify protectAdmin, protectHR & leader middleware checks.',
    projectName: 'API Auth Refactor',
    assigneeName: 'Kunal Joshi',
    assignedBy: 'Sanjay Kapoor',
    status: 'Delayed',
    priority: 'High',
    dueDate: '2026-12-15',
    isDelayed: true,
  },
  {
    _id: 'adm-task-3',
    title: 'TDS & LOP Rounding Audit',
    description: 'Verify payslip rounding parity with HRSalaryPage.jsx.',
    projectName: 'Payroll Compliance Engine',
    assigneeName: 'Om Ganesh Bite',
    assignedBy: 'Kunal Joshi',
    status: 'Under Testing',
    priority: 'Medium',
    dueDate: '2026-12-24',
    isDelayed: false,
  },
  {
    _id: 'adm-task-4',
    title: 'CRM Lead Scoring Spec',
    description: 'Define scoring fields for enterprise leads pipeline.',
    projectName: 'Enterprise CRM Rollout',
    assigneeName: 'Meera Iyer',
    assignedBy: 'Sanjay Kapoor',
    status: 'R&D',
    priority: 'Medium',
    dueDate: '2026-12-29',
    isDelayed: false,
  },
  {
    _id: 'adm-task-5',
    title: 'Q4 Outreach Deck',
    description: 'Prepare final executive pitch deck for prospects.',
    projectName: 'Enterprise CRM Rollout',
    assigneeName: 'Karan Joshi',
    assignedBy: 'Sanjay Kapoor',
    status: 'Delayed',
    priority: 'Low',
    dueDate: '2026-12-18',
    isDelayed: true,
  },
];

export const getAdminTasksMock = async (): Promise<AdminTaskRecord[]> => {
  await delay();
  return ADMIN_TASKS_READONLY.map(t => ({ ...t }));
};

// ---------------- Admin Batch 3: Hiring & Vacancies (STRICTLY READ-ONLY) ----------------
export interface AdminVacancyRecord {
  _id: string;
  jobRole: string;
  positionTitle: string;
  department: string;
  requiredSkills: string;
  experienceRequired: string;
  employmentType: 'Full-Time' | 'Intern' | 'Contract';
  numberOfEmployeesRequired: number;
  priorityLevel: 'High' | 'Medium' | 'Low';
  salaryRange: string;
  jobDescription: string;
  lastDateToApply: string;
  status: 'Active' | 'Closed';
}

const ADMIN_VACANCIES_READONLY: AdminVacancyRecord[] = [
  {
    _id: 'adm-vac-1',
    jobRole: 'Front-End Developer',
    positionTitle: 'React / React Native Engineer',
    department: 'Technical',
    requiredSkills: 'React Native, TypeScript, REST APIs, Jest',
    experienceRequired: '2-4 years',
    employmentType: 'Full-Time',
    numberOfEmployeesRequired: 2,
    priorityLevel: 'High',
    salaryRange: '₹6L - ₹9L PA',
    jobDescription: 'Build and maintain cross-platform HRMS mobile modules.',
    lastDateToApply: '2027-01-15',
    status: 'Active',
  },
  {
    _id: 'adm-vac-2',
    jobRole: 'Backend Developer',
    positionTitle: 'Node.js & MongoDB Developer',
    department: 'Technical',
    requiredSkills: 'Node.js, Express, Mongoose, JWT, Socket.IO',
    experienceRequired: '2-3 years',
    employmentType: 'Full-Time',
    numberOfEmployeesRequired: 1,
    priorityLevel: 'Medium',
    salaryRange: '₹5.5L - ₹8L PA',
    jobDescription: 'Maintain HRMS REST APIs, auth middleware and payroll services.',
    lastDateToApply: '2027-01-25',
    status: 'Active',
  },
  {
    _id: 'adm-vac-3',
    jobRole: 'Sales Executive',
    positionTitle: 'B2B Enterprise Sales Executive',
    department: 'Sales',
    requiredSkills: 'Lead Generation, CRM, Enterprise Demos',
    experienceRequired: '1-3 years',
    employmentType: 'Full-Time',
    numberOfEmployeesRequired: 2,
    priorityLevel: 'Low',
    salaryRange: '₹4L - ₹6L PA',
    jobDescription: 'Drive B2B SaaS pipeline and client onboarding.',
    lastDateToApply: '2026-12-30',
    status: 'Active',
  },
  {
    _id: 'adm-vac-4',
    jobRole: 'UI-UX Developer Intern',
    positionTitle: 'Product Design Intern',
    department: 'Technical',
    requiredSkills: 'Figma, Wireframing, Design Systems',
    experienceRequired: '0-1 year',
    employmentType: 'Intern',
    numberOfEmployeesRequired: 1,
    priorityLevel: 'Low',
    salaryRange: '₹15,000 / month',
    jobDescription: 'Support mobile and web UI polish with design tokens.',
    lastDateToApply: '2026-11-30',
    status: 'Closed',
  },
];

export const getAdminVacanciesMock = async (): Promise<AdminVacancyRecord[]> => {
  await delay();
  return ADMIN_VACANCIES_READONLY.map(v => ({ ...v }));
};

// ---------------- Admin Batch 3: Reports ----------------
export type AdminReportKind = 'attendance' | 'tasks' | 'delays' | 'user-data';

export interface AdminReportPayload {
  kind: AdminReportKind;
  generatedAt: string;
  summaryMetrics: { label: string; value: string }[];
  rows: {
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    metrics: string[];
  }[];
}

export const getAdminReportMock = async (params: {
  kind: AdminReportKind;
  roleCategory?: string;
  userId?: string;
  startDate?: string;
  endDate?: string;
}): Promise<AdminReportPayload> => {
  await delay();
  const { kind, roleCategory = 'All', userId = 'All' } = params;

  const matchingUsers = adminUsersStore.filter(u => {
    if (u.role === 'admin') return false;
    if (userId !== 'All' && u._id !== userId) return false;
    if (roleCategory === 'employee' && u.role !== 'employee') return false;
    if (roleCategory === 'team_lead' && u.role !== 'team_lead') return false;
    if (roleCategory === 'tech_lead' && u.role !== 'tech_lead') return false;
    if (roleCategory === 'hr' && u.role !== 'hr') return false;
    return true;
  });

  if (kind === 'attendance') {
    const rows = matchingUsers.map((u, idx) => {
      const present = idx % 3 === 0 ? 20 : 21;
      const late = idx % 2 === 0 ? 1 : 0;
      const absent = 22 - present;
      return {
        id: u._id,
        title: u.name,
        subtitle: `${u.position} • ${u.department}`,
        badge: `${Math.round((present / 22) * 100)}%`,
        metrics: [`Present: ${present}d`, `Late: ${late}d`, `Absent: ${absent}d`],
      };
    });
    return {
      kind,
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Employees', value: String(rows.length) },
        { label: 'Working Days', value: '22' },
        { label: 'Avg Attendance', value: '93%' },
      ],
      rows,
    };
  }

  if (kind === 'tasks') {
    const matchingTasks = ADMIN_TASKS_READONLY.filter(t => {
      if (userId === 'All') return true;
      const user = adminUsersStore.find(u => u._id === userId);
      return user ? t.assigneeName === user.name : true;
    });
    return {
      kind,
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Total Tasks', value: String(matchingTasks.length) },
        {
          label: 'Completed',
          value: String(matchingTasks.filter(t => t.status === 'Completed').length),
        },
        {
          label: 'In Review',
          value: String(matchingTasks.filter(t => t.status === 'Under Testing').length),
        },
      ],
      rows: matchingTasks.map(t => ({
        id: t._id,
        title: t.title,
        subtitle: `${t.projectName} • ${t.assigneeName}`,
        badge: t.status,
        metrics: [`Priority: ${t.priority}`, `Due: ${t.dueDate}`],
      })),
    };
  }

  if (kind === 'delays') {
    const delayed = ADMIN_TASKS_READONLY.filter(t => t.isDelayed);
    return {
      kind,
      generatedAt: new Date().toISOString(),
      summaryMetrics: [
        { label: 'Delayed Tasks', value: String(delayed.length) },
        {
          label: 'High Priority',
          value: String(delayed.filter(t => t.priority === 'High').length),
        },
        { label: 'On-Time Rate', value: '60%' },
      ],
      rows: delayed.map(t => ({
        id: t._id,
        title: t.title,
        subtitle: `${t.assigneeName} • ${t.projectName}`,
        badge: 'Delayed',
        metrics: [`Due: ${t.dueDate}`, `Assigned by: ${t.assignedBy}`],
      })),
    };
  }

  return {
    kind: 'user-data',
    generatedAt: new Date().toISOString(),
    summaryMetrics: [
      { label: 'Records', value: String(matchingUsers.length) },
      {
        label: 'Active',
        value: String(matchingUsers.filter(u => u.isActive).length),
      },
      {
        label: 'PF Enrolled',
        value: String(matchingUsers.filter(u => u.pfEnabled).length),
      },
    ],
    rows: matchingUsers.map(u => ({
      id: u._id,
      title: u.name,
      subtitle: `${u.employeeId} • ${u.position} (${u.department})`,
      badge: u.isActive ? 'Active' : 'Inactive',
      metrics: [
        `CTC: ₹${u.salary.toLocaleString('en-IN')}`,
        `Joined: ${u.dateOfJoining}`,
      ],
    })),
  };
};

// ---------------- Admin Batch 3: Salary Management ----------------
const createInitialAdminSalaries = (users: AdminManagedUser[]): HRSalaryRecord[] => {
  const ist = getISTDate();
  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  const month = monthNames[ist.getMonth()];
  const year = ist.getFullYear();
  return users
    .filter(u => u.role !== 'admin')
    .map((u, idx) => {
      const absentDays = idx === 2 ? 1 : 0;
      const presentDays = 22 - absentDays;
      const bonusAmount = idx === 0 ? 5000 : 0;
      const calc = calculateHRPayslipData(
        u.salary,
        presentDays,
        absentDays,
        month,
        year,
        u.pfEnabled,
        bonusAmount,
      );
      const isCredited = idx === 0 || idx === 3;
      return {
        _id: `adm-sal-${u._id}`,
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

let adminSalariesStore: HRSalaryRecord[] = createInitialAdminSalaries(adminUsersStore);

export const getAdminSalariesMock = async (): Promise<HRSalaryRecord[]> => {
  await delay();
  return adminSalariesStore.map(s => ({ ...s, calc: { ...s.calc } }));
};

export const calculateAdminSalaryMock = async (
  salaryId: string,
  payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
): Promise<HRSalaryRecord> => {
  await delay();
  const idx = adminSalariesStore.findIndex(s => s._id === salaryId);
  if (idx === -1) throw new Error('Salary record not found');
  const current = adminSalariesStore[idx];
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
  adminSalariesStore[idx] = updated;
  return { ...updated, calc: { ...updated.calc } };
};

export const creditAdminSalaryMock = async (
  salaryId: string,
): Promise<HRSalaryRecord> => {
  await delay();
  const idx = adminSalariesStore.findIndex(s => s._id === salaryId);
  if (idx === -1) throw new Error('Salary record not found');
  const updated: HRSalaryRecord = {
    ...adminSalariesStore[idx],
    isCredited: true,
    creditedOn: new Date().toISOString(),
  };
  adminSalariesStore[idx] = updated;
  return { ...updated, calc: { ...updated.calc } };
};

// ---------------- Admin Batch 3: Work Activity Logs (STRICTLY READ-ONLY) ----------------
const createInitialAdminWorkLogs = (): HRWorkLogRecord[] => {
  const today = getTodayISTKey();
  return [
    {
      _id: 'adm-wl-1',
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
          _id: 'adm-wle-1',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Completed Admin Batch 2 read-only Teams, Projects & Tasks.',
          project: { _id: 'adm-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'adm-wl-2',
      date: today,
      user: {
        _id: 'u-techlead-01',
        name: 'Kunal Joshi',
        role: 'tech_lead',
        position: 'Tech Lead',
        department: 'Technical',
        employeeId: 'QT-TL002',
      },
      entries: [
        {
          _id: 'adm-wle-2',
          timeSlot: '11:30 AM - 12:30 PM',
          activity: 'Reviewed JWT middleware parity & API contracts.',
          project: { _id: 'adm-proj-5', name: 'API Auth Refactor' },
          status: 'In Progress',
          createdAt: new Date().toISOString(),
        },
      ],
    },
  ];
};

const ADMIN_WORK_LOGS_READONLY: HRWorkLogRecord[] = createInitialAdminWorkLogs();

export const getAdminWorkLogsMock = async (
  dateStr?: string,
  userId = 'All',
): Promise<HRWorkLogRecord[]> => {
  await delay();
  const target = dateStr || getTodayISTKey();
  return ADMIN_WORK_LOGS_READONLY.filter(
    l => l.date === target && (userId === 'All' || l.user._id === userId),
  ).map(l => ({
    ...l,
    user: { ...l.user },
    entries: l.entries.map(e => ({ ...e })),
  }));
};

// ---------------- Admin Batch 4: Profile Verification ----------------
const buildAdminDocs = (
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

const createInitialAdminVerificationUsers = (): HRVerificationUser[] => [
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
    documents: buildAdminDocs('partial'),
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
    documents: buildAdminDocs('pending'),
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
    documents: buildAdminDocs('verified'),
  },
];

let adminVerificationStore: HRVerificationUser[] = createInitialAdminVerificationUsers();

export const getAdminVerificationUsersMock = async (): Promise<HRVerificationUser[]> => {
  await delay();
  return adminVerificationStore.map(u => ({
    ...u,
    documents: Object.fromEntries(
      Object.entries(u.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  }));
};

export const verifyAdminUserDocumentMock = async (
  userId: string,
  docKey: HRDocumentKey,
  verified: boolean,
  rejectionReason = '',
): Promise<HRVerificationUser> => {
  await delay();
  const idx = adminVerificationStore.findIndex(u => u._id === userId);
  if (idx === -1) throw new Error('User not found');
  const user = adminVerificationStore[idx];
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
  adminVerificationStore[idx] = updated;
  return {
    ...updated,
    documents: Object.fromEntries(
      Object.entries(updated.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  };
};

// ---------------- Admin Batch 4: Generate Letter ----------------
let adminSentLettersStore: HRSentLetterLog[] = [];

export const getAdminSentLettersMock = async (): Promise<HRSentLetterLog[]> => {
  await delay(30);
  return adminSentLettersStore.map(l => ({ ...l }));
};

export const sendAdminLetterMock = async (payload: {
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
    _id: `adm-letter-${Date.now()}`,
    recipientName: payload.recipientName.trim(),
    recipientEmail: payload.recipientEmail.trim(),
    employeeType: payload.employeeType,
    category: payload.category,
    position: payload.position,
    sentAt: new Date().toISOString(),
  };
  adminSentLettersStore = [entry, ...adminSentLettersStore];
  return { ...entry };
};

// ---------------- Admin Batch 4: Hiring (Candidates) ----------------
const ADMIN_INTERVIEWERS: HRInterviewerOption[] = [
  { _id: 'u-admin-01', name: 'Vikram Rao', role: 'admin', position: 'Admin' },
  { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr', position: 'HR Manager' },
  { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead', position: 'Team Lead' },
  { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead', position: 'Tech Lead' },
];

const createInitialAdminHiringCandidates = (): HRHiringCandidate[] => [
  {
    _id: 'adm-cand-1',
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

let adminHiringCandidatesStore: HRHiringCandidate[] =
  createInitialAdminHiringCandidates();

export const getAdminHiringCandidatesMock = async (): Promise<HRHiringCandidate[]> => {
  await delay();
  return adminHiringCandidatesStore.map(c => ({
    ...c,
    assignedInterviewerIds: [...c.assignedInterviewerIds],
    decisions: c.decisions.map(d => ({ ...d })),
  }));
};

export const getAdminHiringVacanciesForPipelineMock = async (): Promise<
  HRHiringVacancy[]
> => {
  await delay(30);
  return ADMIN_VACANCIES_READONLY.map(v => ({
    _id: v._id,
    title: v.jobRole,
    department: v.department,
    openings: v.numberOfEmployeesRequired,
    priority: v.priorityLevel,
    status: v.status === 'Active' ? 'Open' : 'Closed',
  }));
};

export const getAdminEligibleInterviewersMock = async (): Promise<
  HRInterviewerOption[]
> => {
  await delay(25);
  return ADMIN_INTERVIEWERS.map(i => ({ ...i }));
};

export const parseAdminResumeMock = async (fileName: string) => {
  await delay(90);
  return {
    fileName,
    name: 'Kabir Sharma',
    email: 'kabir.sharma@example.com',
    phone: '+91 98229 44556',
    notes: `Parsed from ${fileName}: Full-stack Node.js & React Native experience.`,
  };
};

export const createAdminHiringCandidateMock = async (payload: {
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
    const auth = ADMIN_INTERVIEWERS.find(i => i._id === id);
    return {
      interviewerId: id,
      interviewerName: auth?.name || 'Interviewer',
      role: auth?.position || 'Interviewer',
      decision: 'Pending' as const,
    };
  });
  const created: HRHiringCandidate = {
    _id: `adm-cand-${Date.now()}`,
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
  adminHiringCandidatesStore = [created, ...adminHiringCandidatesStore];
  return { ...created, decisions: created.decisions.map(d => ({ ...d })) };
};

export const updateAdminHiringCandidateMock = async (
  candidateId: string,
  payload: Partial<
    Pick<
      HRHiringCandidate,
      'name' | 'email' | 'phone' | 'role' | 'source' | 'status' | 'interviewDate' | 'notes'
    >
  >,
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = adminHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const updated = { ...adminHiringCandidatesStore[idx], ...payload };
  adminHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const assignAdminInterviewersMock = async (
  candidateId: string,
  interviewerIds: string[],
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = adminHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const existing = adminHiringCandidatesStore[idx];
  const nextDecisions = interviewerIds.map(id => {
    const prev = existing.decisions.find(d => d.interviewerId === id);
    if (prev) return { ...prev };
    const auth = ADMIN_INTERVIEWERS.find(i => i._id === id);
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
  adminHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const sendAdminHiringEmailMock = async (
  candidateId: string,
  subject: string,
  _body: string,
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = adminHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const updated = {
    ...adminHiringCandidatesStore[idx],
    lastEmailSent: { subject: subject.trim(), sentAt: new Date().toISOString() },
  };
  adminHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};
