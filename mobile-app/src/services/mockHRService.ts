import {
  calcTotalDays,
  getISTDate,
  getTodayISTKey,
  pad2,
  toYMD,
} from '../utils/dateUtils';
import {
  AttendanceRecord,
  BreakSession,
  CelebrationsResponse,
  EmployeeNotification,
  HalfDayType,
  HolidayRecord,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
  WorkLogEntry,
} from './mockEmployeeService';

export interface HRDashboardSummary {
  userName: string;
  employeesCount: number;
  technicalEmployeesCount: number;
  salesEmployeesCount: number;
  teamLeadsCount: number;
  techLeadsCount: number;
  pendingLeaveRequestsCount: number;
  pendingProfileVerificationCount: number;
}

export interface HRManagedLeaveItem {
  _id: string;
  user: {
    _id: string;
    name: string;
    role: 'employee' | 'team_lead' | 'tech_lead' | 'hr';
    position: string;
    department: string;
    employeeId?: string;
  };
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  totalDays: number;
  halfDay: boolean;
  halfDayType: HalfDayType | null;
  reason: string;
  status: LeaveStatus;
  approvalRemarks?: string;
  appliedAt: string;
}

export interface HRMyLeavesResponse {
  leaves: LeaveRecord[];
  leaveAllowance: number;
  remainingPaidLeaves: number;
  approvedUsedDays: number;
  unpaidUsedDays: number;
}

export type HRAttendanceRoleCategory = 'employee' | 'team-lead' | 'tech-lead';

export interface HROrgAttendanceRow {
  _id: string;
  date: string;
  user: {
    _id: string;
    name: string;
    email: string;
    role: 'employee' | 'team_lead' | 'tech_lead';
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
  breaks: BreakSession[];
  total_break_minutes: number;
  total_working_minutes: number;
}

export interface HRPresenceReportSummary {
  date: string;
  totalHeadcount: number;
  presentCount: number;
  lateCount: number;
  leaveCount: number;
  absentCount: number;
  attendanceRatePct: number;
  byCategory: {
    category: HRAttendanceRoleCategory;
    label: string;
    total: number;
    present: number;
    leave: number;
    absent: number;
  }[];
  byDepartment: {
    department: string;
    total: number;
    present: number;
    leave: number;
    absent: number;
  }[];
}

const delay = (ms = 70) =>
  new Promise<void>(resolve => setTimeout(() => resolve(), ms));

const getDates = () => {
  const ist = getISTDate();
  const y = ist.getFullYear();
  const m = ist.getMonth();
  const today = ist.getDate();
  const todayKey = getTodayISTKey();
  const tomorrow = new Date(ist);
  tomorrow.setDate(ist.getDate() + 1);
  const lastWeek = new Date(ist);
  lastWeek.setDate(ist.getDate() - 5);
  return {
    y,
    m,
    today,
    todayKey,
    tomorrowKey: toYMD(tomorrow),
    lastWeekKey: toYMD(lastWeek),
  };
};

const createInitialHRAttendance = (): Record<string, AttendanceRecord> => {
  const { y, m, today } = getDates();
  const map: Record<string, AttendanceRecord> = {};
  for (let d = 1; d < today; d += 1) {
    const dt = new Date(y, m, d);
    if (dt.getDay() === 0 || dt.getDay() === 6) continue;
    const key = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    const isLate = d % 6 === 0;
    map[key] = {
      _id: `hr-att-${key}`,
      date: key,
      checkIn: new Date(y, m, d, isLate ? 10 : 9, isLate ? 14 : 45, 0).toISOString(),
      checkOut: new Date(y, m, d, 19, 5, 0).toISOString(),
      status: 'Present',
      attendance_status: isLate ? 'Late' : 'Present',
      is_late: isLate,
      late_minutes: isLate ? 14 : 0,
      is_early_checkout: false,
      early_checkout_minutes: 0,
      breaks: [
        {
          start: new Date(y, m, d, 13, 20, 0).toISOString(),
          end: new Date(y, m, d, 13, 55, 0).toISOString(),
        },
      ],
      total_break_minutes: 35,
      is_on_break: false,
    };
  }
  return map;
};

const createInitialHRMyLeaves = (): LeaveRecord[] => {
  const { y, tomorrowKey } = getDates();
  return [
    {
      _id: 'hr-my-leave-1',
      leaveType: 'Casual',
      reason: 'Personal bank paperwork.',
      fromDate: `${y}-03-10`,
      toDate: `${y}-03-10`,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      status: 'Approved',
      approvalRemarks: 'Approved by Admin',
      appliedAt: `${y}-03-07T08:00:00.000Z`,
    },
    {
      _id: 'hr-my-leave-2',
      leaveType: 'Earned',
      reason: 'Family function out of city.',
      fromDate: tomorrowKey,
      toDate: tomorrowKey,
      totalDays: 0.5,
      halfDay: true,
      halfDayType: 'second_half',
      status: 'Pending',
      appliedAt: new Date().toISOString(),
    },
  ];
};

const createInitialManagedLeaves = (): HRManagedLeaveItem[] => {
  const { todayKey, tomorrowKey, lastWeekKey } = getDates();
  return [
    {
      _id: 'hr-emp-lv-1',
      user: {
        _id: 'emp-102',
        name: 'Priya Nair',
        role: 'employee',
        position: 'UI/UX Designer',
        department: 'Technical',
        employeeId: 'EMP-1031',
      },
      leaveType: 'Sick',
      fromDate: todayKey,
      toDate: tomorrowKey,
      totalDays: 2,
      halfDay: false,
      halfDayType: null,
      reason: 'Viral fever and advised 2 days complete rest.',
      status: 'Pending',
      appliedAt: new Date().toISOString(),
    },
    {
      _id: 'hr-emp-lv-2',
      user: {
        _id: 'u-lead-01',
        name: 'Aarav Mehta',
        role: 'team_lead',
        position: 'Team Lead',
        department: 'Technical',
        employeeId: 'QT-LDR004',
      },
      leaveType: 'Casual',
      fromDate: tomorrowKey,
      toDate: tomorrowKey,
      totalDays: 0.5,
      halfDay: true,
      halfDayType: 'second_half',
      reason: 'Personal errand in the afternoon.',
      status: 'Pending',
      appliedAt: new Date().toISOString(),
    },
    {
      _id: 'hr-emp-lv-3',
      user: {
        _id: 'u-techlead-01',
        name: 'Kunal Joshi',
        role: 'tech_lead',
        position: 'Tech Lead',
        department: 'Technical',
        employeeId: 'QT-TL002',
      },
      leaveType: 'Earned',
      fromDate: todayKey,
      toDate: todayKey,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      reason: 'Planned family commitment.',
      status: 'Approved',
      approvalRemarks: 'Approved after sprint handover.',
      appliedAt: lastWeekKey,
    },
    {
      _id: 'hr-emp-lv-4',
      user: {
        _id: 'emp-105',
        name: 'Karan Joshi',
        role: 'employee',
        position: 'Business Analyst',
        department: 'Sales',
        employeeId: 'EMP-1050',
      },
      leaveType: 'Casual',
      fromDate: lastWeekKey,
      toDate: lastWeekKey,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      reason: 'Short travel request during client demo.',
      status: 'Rejected',
      approvalRemarks: 'Critical client demo scheduled.',
      appliedAt: lastWeekKey,
    },
  ];
};

const createInitialOrgAttendance = (): HROrgAttendanceRow[] => {
  const { y, m, today, todayKey } = getDates();
  return [
    {
      _id: 'org-att-1',
      date: todayKey,
      user: {
        _id: 'emp-101',
        name: 'Om Ganesh Bite',
        email: 'ombite121@gmail.com',
        role: 'employee',
        position: 'React Native Developer',
        department: 'Technical',
        employeeId: 'EMP-1024',
      },
      status: 'Present',
      checkIn: new Date(y, m, today, 9, 41, 0).toISOString(),
      checkOut: null,
      breaks: [
        {
          start: new Date(y, m, today, 13, 15, 0).toISOString(),
          end: new Date(y, m, today, 13, 45, 0).toISOString(),
        },
      ],
      total_break_minutes: 30,
      total_working_minutes: 315,
    },
    {
      _id: 'org-att-2',
      date: todayKey,
      user: {
        _id: 'emp-102',
        name: 'Priya Nair',
        email: 'priya.nair@qirotech.com',
        role: 'employee',
        position: 'UI/UX Designer',
        department: 'Technical',
        employeeId: 'EMP-1031',
      },
      status: 'Absent',
      checkIn: null,
      checkOut: null,
      breaks: [],
      total_break_minutes: 0,
      total_working_minutes: 0,
    },
    {
      _id: 'org-att-3',
      date: todayKey,
      user: {
        _id: 'emp-103',
        name: 'Rohan Kulkarni',
        email: 'rohan.k@qirotech.com',
        role: 'employee',
        position: 'Backend Developer',
        department: 'Technical',
        employeeId: 'EMP-1018',
      },
      status: 'Late',
      checkIn: new Date(y, m, today, 10, 19, 0).toISOString(),
      checkOut: null,
      breaks: [],
      total_break_minutes: 0,
      total_working_minutes: 277,
    },
    {
      _id: 'org-att-4',
      date: todayKey,
      user: {
        _id: 'emp-105',
        name: 'Karan Joshi',
        email: 'karan.j@qirotech.com',
        role: 'employee',
        position: 'Business Analyst',
        department: 'Sales',
        employeeId: 'EMP-1050',
      },
      status: 'Present',
      checkIn: new Date(y, m, today, 9, 50, 0).toISOString(),
      checkOut: null,
      breaks: [],
      total_break_minutes: 0,
      total_working_minutes: 306,
    },
    {
      _id: 'org-att-5',
      date: todayKey,
      user: {
        _id: 'u-lead-01',
        name: 'Aarav Mehta',
        email: 'leader@qirotech.com',
        role: 'team_lead',
        position: 'Team Lead',
        department: 'Technical',
        employeeId: 'QT-LDR004',
      },
      status: 'Present',
      checkIn: new Date(y, m, today, 9, 38, 0).toISOString(),
      checkOut: null,
      breaks: [
        {
          start: new Date(y, m, today, 13, 30, 0).toISOString(),
          end: new Date(y, m, today, 14, 0, 0).toISOString(),
        },
      ],
      total_break_minutes: 30,
      total_working_minutes: 322,
    },
    {
      _id: 'org-att-6',
      date: todayKey,
      user: {
        _id: 'u-techlead-01',
        name: 'Kunal Joshi',
        email: 'techlead@qirotech.com',
        role: 'tech_lead',
        position: 'Tech Lead',
        department: 'Technical',
        employeeId: 'QT-TL002',
      },
      status: 'Leave',
      checkIn: null,
      checkOut: null,
      breaks: [],
      total_break_minutes: 0,
      total_working_minutes: 0,
    },
    {
      _id: 'org-att-7',
      date: todayKey,
      user: {
        _id: 'emp-109',
        name: 'Nikhil Rao',
        email: 'nikhil.r@qirotech.com',
        role: 'employee',
        position: 'Sales Executive',
        department: 'Sales',
        employeeId: 'EMP-1068',
      },
      status: 'Present',
      checkIn: new Date(y, m, today, 9, 54, 0).toISOString(),
      checkOut: null,
      breaks: [],
      total_break_minutes: 0,
      total_working_minutes: 302,
    },
  ];
};

const createInitialHRNotifications = (): EmployeeNotification[] => [
  {
    _id: 'hr-notif-1',
    message: 'Priya Nair submitted a Sick leave request pending your approval.',
    readStatus: false,
    timestamp: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
  },
  {
    _id: 'hr-notif-2',
    message: 'Your leave application for tomorrow has been submitted.',
    readStatus: false,
    timestamp: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
  },
  {
    _id: 'hr-notif-3',
    message: 'Om Ganesh Bite uploaded Aadhaar Back for profile verification.',
    readStatus: false,
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
  },
  {
    _id: 'hr-notif-4',
    message: 'Rohan Kulkarni checked in late at 10:19 AM (attendance).',
    readStatus: true,
    timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
  },
];

export interface HRManagedUser {
  _id: string;
  name: string;
  email: string;
  employeeId: string;
  phone: string;
  address: string;
  role: 'employee' | 'team_lead' | 'tech_lead' | 'hr';
  position: string;
  department: string;
  salary: number;
  salaryPaymentStatus: 'Paid' | 'Unpaid';
  pfEnabled: boolean;
  isActive: boolean;
  dateOfJoining: string;
  reportingManager?: { _id: string; name: string; role?: string };
  technicalReporting?: { _id: string; name: string; role?: string };
  administrativeReporting?: { _id: string; name: string; role?: string };
}

export interface HRWorkLogRecord {
  _id: string;
  date: string;
  user: {
    _id: string;
    name: string;
    role: string;
    position: string;
    department: string;
    employeeId: string;
  };
  entries: WorkLogEntry[];
}

export interface HRSalarySlipCalc {
  basic: number;
  hra: number;
  lta: number;
  bonus: number;
  specialAllowance: number;
  bonusAmount: number;
  tds: number;
  pt: number;
  pf: number;
  lopDays: number;
  lopDeduction: number;
  totalEarnings: number;
  totalDeductions: number;
  netSalary: number;
  daysInMonth: number;
  effectiveWorkDays: number;
}

export interface HRSalaryRecord {
  _id: string;
  userId: string;
  name: string;
  email: string;
  employeeId: string;
  position: string;
  department: string;
  annualCtc: number;
  salaryPaymentStatus: 'Paid' | 'Unpaid';
  pfEnabled: boolean;
  presentDays: number;
  absentDays: number;
  bonusAmount: number;
  month: string;
  year: number;
  isCredited: boolean;
  creditedOn?: string;
  calc: HRSalarySlipCalc;
}

export const FULL_TIME_LETTER_CATEGORIES = [
  'Offer Letter',
  'Joining Letter',
  'Experience Letter',
  'Relieving Letter',
  'Termination Letter',
] as const;

export const INTERN_LETTER_CATEGORIES = [
  'Internship Offer Letter',
  'Internship Completion Certificate',
  'Termination Letter',
] as const;

export const FULL_TIME_LETTER_POSITIONS = [
  'Digital Marketing Executive',
  'Sales and Marketing Executive',
  'Front-End Developer',
  'Full-Stack Developer',
  'SEO Executive',
] as const;

export const INTERN_LETTER_POSITIONS = [
  'Digital Marketing Intern',
  'Sales and Marketing Intern',
  'Front-End Development Intern',
  'Full-Stack Development Intern',
  'SEO Executive Intern',
] as const;

export interface HRSentLetterLog {
  _id: string;
  recipientName: string;
  recipientEmail: string;
  employeeType: 'Full-Time' | 'Intern';
  category: string;
  position: string;
  sentAt: string;
}

export const calculateHRPayslipData = (
  totalSalary: number,
  presentDays: number,
  absentDays: number,
  month: string,
  year: number,
  pfEnabled: boolean,
  bonusAmount = 0,
): HRSalarySlipCalc => {
  const annualCtc = Number(totalSalary) || 0;
  const monthlySalary = annualCtc / 12;
  const safeAbsent = Math.max(0, Number(absentDays) || 0);
  const safeBonus = Math.max(0, Number(bonusAmount) || 0);

  const basic = Math.round(monthlySalary * 0.48);
  const hra = Math.round(monthlySalary * 0.2);
  const lta = Math.round(monthlySalary * 0.05);
  const bonus = Math.round(monthlySalary * 0.04);
  const specialAllowance = Math.round(monthlySalary - (basic + hra + lta + bonus));

  const tds = Math.round(monthlySalary * 0.01);
  const pt = 0;
  const pf = pfEnabled ? Math.round(basic * 0.12) : 0;

  const monthNames = [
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
  const monthIdx = monthNames.indexOf((month || '').toLowerCase());
  const daysInMonth =
    monthIdx >= 0 ? new Date(year, monthIdx + 1, 0).getDate() : 30;
  const perDaySalary = monthlySalary / daysInMonth;
  const lopDeduction = Math.round(perDaySalary * safeAbsent);

  const totalEarnings = Math.round(monthlySalary + safeBonus);
  const totalDeductions = tds + pt + pf + lopDeduction;
  const netSalary = Math.max(0, totalEarnings - totalDeductions);

  return {
    basic,
    hra,
    lta,
    bonus,
    specialAllowance,
    bonusAmount: safeBonus,
    tds,
    pt,
    pf,
    lopDays: safeAbsent,
    lopDeduction,
    totalEarnings,
    totalDeductions,
    netSalary,
    daysInMonth,
    effectiveWorkDays: Math.max(0, daysInMonth - safeAbsent),
  };
};

let hrAttendanceStore: Record<string, AttendanceRecord> = createInitialHRAttendance();
const createInitialHRManagedUsers = (): HRManagedUser[] => [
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
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
  },
  {
    _id: 'emp-102',
    name: 'Priya Nair',
    email: 'priya.nair@qirotech.com',
    employeeId: 'QT-EMP102',
    phone: '+91 98231 44556',
    address: 'Kothrud, Pune',
    role: 'employee',
    position: 'UI/UX Designer',
    department: 'Technical',
    salary: 540000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2023-07-15',
    reportingManager: { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead' },
    technicalReporting: { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead' },
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
  },
  {
    _id: 'emp-103',
    name: 'Rohan Kulkarni',
    email: 'rohan.k@qirotech.com',
    employeeId: 'QT-EMP103',
    phone: '+91 98232 77889',
    address: 'Wakad, Pune',
    role: 'employee',
    position: 'Backend Developer',
    department: 'Technical',
    salary: 720000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isActive: true,
    dateOfJoining: '2023-12-20',
    reportingManager: { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead' },
    technicalReporting: { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead' },
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
  },
  {
    _id: 'emp-105',
    name: 'Karan Joshi',
    email: 'karan.j@qirotech.com',
    employeeId: 'QT-EMP105',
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
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
  },
  {
    _id: 'emp-108',
    name: 'Meera Iyer',
    email: 'meera.i@qirotech.com',
    employeeId: 'QT-EMP108',
    phone: '+91 98237 33221',
    address: 'Shivajinagar, Pune',
    role: 'employee',
    position: 'Business Analyst',
    department: 'Sales',
    salary: 0,
    salaryPaymentStatus: 'Unpaid',
    pfEnabled: false,
    isActive: false,
    dateOfJoining: '2024-06-01',
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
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
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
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
    administrativeReporting: { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr' },
  },
];

const createInitialHRWorkLogs = (): HRWorkLogRecord[] => {
  const { todayKey } = getDates();
  return [
    {
      _id: 'hr-wl-1',
      date: todayKey,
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
          _id: 'hr-wle-1',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Completed HR Batch 1 navigation & drawer polish.',
          project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'hr-wle-2',
          timeSlot: '10:30 AM - 11:30 AM',
          activity: 'Testing break history modal & calendar badges.',
          project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'In Progress',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'hr-wl-2',
      date: todayKey,
      user: {
        _id: 'emp-103',
        name: 'Rohan Kulkarni',
        role: 'employee',
        position: 'Backend Developer',
        department: 'Technical',
        employeeId: 'QT-EMP103',
      },
      entries: [
        {
          _id: 'hr-wle-3',
          timeSlot: '10:30 AM - 11:30 AM',
          activity: 'Verified TDS & LOP rounding logic against payroll specs.',
          project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
          linkUrl: 'https://github.com/qirotech/hrms-api/pull/78',
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'hr-wl-3',
      date: todayKey,
      user: {
        _id: 'u-lead-01',
        name: 'Aarav Mehta',
        role: 'team_lead',
        position: 'Team Lead',
        department: 'Technical',
        employeeId: 'QT-LDR004',
      },
      entries: [
        {
          _id: 'hr-wle-4',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Daily standup & sprint allocation review.',
          project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
      ],
    },
  ];
};

const createInitialHRSalaries = (users: HRManagedUser[]): HRSalaryRecord[] => {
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

  return users.map((u, idx) => {
    const absentDays = idx === 1 ? 2 : idx === 3 ? 1 : 0;
    const presentDays = 22 - absentDays;
    const bonusAmount = idx === 0 ? 2500 : 0;
    const calc = calculateHRPayslipData(
      u.salary,
      presentDays,
      absentDays,
      month,
      year,
      u.pfEnabled,
      bonusAmount,
    );
    const isCredited = idx === 2 || idx === 5;
    return {
      _id: `hr-sal-${u._id}`,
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

let hrManagedUsersStore: HRManagedUser[] = createInitialHRManagedUsers();
let hrWorkLogsStore: HRWorkLogRecord[] = createInitialHRWorkLogs();
let hrSalariesStore: HRSalaryRecord[] = createInitialHRSalaries(hrManagedUsersStore);
let hrSentLettersStore: HRSentLetterLog[] = [];

let hrMyLeavesStore: LeaveRecord[] = createInitialHRMyLeaves();
let hrManagedLeavesStore: HRManagedLeaveItem[] = createInitialManagedLeaves();
let hrOrgAttendanceStore: HROrgAttendanceRow[] = createInitialOrgAttendance();
let hrNotificationsStore: EmployeeNotification[] = createInitialHRNotifications();

export const resetMockHRStore = (): void => {
  hrAttendanceStore = createInitialHRAttendance();
  hrMyLeavesStore = createInitialHRMyLeaves();
  hrManagedLeavesStore = createInitialManagedLeaves();
  hrOrgAttendanceStore = createInitialOrgAttendance();
  hrNotificationsStore = createInitialHRNotifications();
  hrManagedUsersStore = createInitialHRManagedUsers();
  hrWorkLogsStore = createInitialHRWorkLogs();
  hrSalariesStore = createInitialHRSalaries(hrManagedUsersStore);
  hrSentLettersStore = [];
  hrHiringCandidatesStore = createInitialHRHiringCandidates();
  hrVerificationUsersStore = createInitialHRVerificationUsers();
  hrProfileStore = createInitialHRProfile();
};

export const getHRDashboardSummaryMock = async (
  userName = 'Priya Shah',
): Promise<HRDashboardSummary> => {
  await delay();
  const pendingLeaves = hrManagedLeavesStore.filter(
    l => l.status === 'Pending',
  ).length;

  return {
    userName,
    employeesCount: 8,
    technicalEmployeesCount: 6,
    salesEmployeesCount: 2,
    teamLeadsCount: 1,
    techLeadsCount: 1,
    pendingLeaveRequestsCount: pendingLeaves,
    pendingProfileVerificationCount: 3,
  };
};

// Self Attendance
export const getHRAttendanceByDateMock = async (
  dateStr: string,
): Promise<AttendanceRecord | null> => {
  await delay(50);
  const rec = hrAttendanceStore[dateStr];
  return rec ? { ...rec, breaks: rec.breaks.map(b => ({ ...b })) } : null;
};

export const getHRAttendanceRangeMock = async (
  startDate: string,
  endDate: string,
): Promise<AttendanceRecord[]> => {
  await delay(50);
  return Object.values(hrAttendanceStore)
    .filter(r => r.date >= startDate && r.date <= endDate)
    .map(r => ({ ...r, breaks: r.breaks.map(b => ({ ...b })) }));
};

export const hrCheckInMock = async (): Promise<{
  attendance: AttendanceRecord;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  if (hrAttendanceStore[today]?.checkIn) {
    throw new Error('Already checked in today');
  }
  const nowIst = getISTDate();
  const mins = nowIst.getHours() * 60 + nowIst.getMinutes();
  const isLate = mins > 10 * 60;
  const rec: AttendanceRecord = {
    _id: `hr-att-${today}`,
    date: today,
    checkIn: new Date().toISOString(),
    checkOut: null,
    status: 'Present',
    attendance_status: isLate ? 'Late' : 'Present',
    is_late: isLate,
    late_minutes: isLate ? mins - 600 : 0,
    is_early_checkout: false,
    early_checkout_minutes: 0,
    breaks: [],
    total_break_minutes: 0,
    is_on_break: false,
  };
  hrAttendanceStore[today] = rec;
  return {
    attendance: { ...rec },
    message: isLate
      ? `Checked in (${mins - 600}m late)`
      : 'Checked in successfully',
  };
};

export const hrCheckOutMock = async (): Promise<{
  attendance: AttendanceRecord;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  const rec = hrAttendanceStore[today];
  if (!rec || !rec.checkIn) throw new Error('Check in before checking out');
  if (rec.checkOut) throw new Error('Already checked out today');

  const nowIso = new Date().toISOString();
  let extraMins = 0;
  const closedBreaks = rec.breaks.map(b => {
    if (!b.end) {
      extraMins += Math.max(
        1,
        Math.round((Date.now() - new Date(b.start).getTime()) / 60000),
      );
      return { ...b, end: nowIso };
    }
    return { ...b };
  });
  const updated: AttendanceRecord = {
    ...rec,
    checkOut: nowIso,
    breaks: closedBreaks,
    total_break_minutes: (rec.total_break_minutes || 0) + extraMins,
    is_on_break: false,
  };
  hrAttendanceStore[today] = updated;
  return {
    attendance: { ...updated, breaks: updated.breaks.map(b => ({ ...b })) },
    message: 'Checked out successfully!',
  };
};

export const hrStartBreakMock = async (): Promise<{
  attendance: AttendanceRecord;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  const rec = hrAttendanceStore[today];
  if (!rec || !rec.checkIn || rec.checkOut) {
    throw new Error('Check in first to start a break');
  }
  if (rec.is_on_break) throw new Error('Already on a break');

  const updated: AttendanceRecord = {
    ...rec,
    breaks: [...rec.breaks, { start: new Date().toISOString(), end: null }],
    is_on_break: true,
  };
  hrAttendanceStore[today] = updated;
  return {
    attendance: { ...updated, breaks: updated.breaks.map(b => ({ ...b })) },
    message: 'Break started',
  };
};

export const hrEndBreakMock = async (): Promise<{
  attendance: AttendanceRecord;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  const rec = hrAttendanceStore[today];
  if (!rec || !rec.is_on_break) throw new Error('Not currently on a break');

  const nowIso = new Date().toISOString();
  let added = 0;
  const updatedBreaks = rec.breaks.map((b, idx) => {
    if (idx === rec.breaks.length - 1 && !b.end) {
      added = Math.max(
        1,
        Math.round((Date.now() - new Date(b.start).getTime()) / 60000),
      );
      return { ...b, end: nowIso };
    }
    return { ...b };
  });
  const updated: AttendanceRecord = {
    ...rec,
    breaks: updatedBreaks,
    total_break_minutes: (rec.total_break_minutes || 0) + added,
    is_on_break: false,
  };
  hrAttendanceStore[today] = updated;
  return {
    attendance: { ...updated, breaks: updated.breaks.map(b => ({ ...b })) },
    message: 'Break ended — welcome back!',
  };
};

export const getHRHolidaysRangeMock = async (
  startDate: string,
  endDate: string,
): Promise<HolidayRecord[]> => {
  await delay(40);
  const holidays: HolidayRecord[] = [];
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return holidays;
  const cursor = new Date(start);
  while (cursor <= end) {
    const key = toYMD(cursor);
    if (key.endsWith('-12-25')) {
      holidays.push({ date: key, description: 'Christmas', type: 'CUSTOM' });
    } else if (cursor.getDay() === 0) {
      holidays.push({ date: key, description: 'Sunday Weekend', type: 'WEEKEND' });
    } else if (cursor.getDay() === 6) {
      holidays.push({ date: key, description: 'Saturday Weekend', type: 'WEEKEND' });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return holidays;
};

export const getHRCelebrationsMock = async (): Promise<CelebrationsResponse> => {
  await delay(40);
  return {
    birthdays: [
      {
        id: 'hr-cel-1',
        name: 'Priya Nair',
        email: 'priya.nair@qirotech.com',
        role: 'UI/UX Designer',
      },
    ],
    workAnniversaries: [
      {
        id: 'hr-cel-2',
        name: 'Rohan Kulkarni',
        email: 'rohan.k@qirotech.com',
        role: 'Backend Developer',
      },
    ],
    marriageAnniversaries: [],
  };
};

// Personal Leaves
export const getHRMyLeavesMock = async (): Promise<HRMyLeavesResponse> => {
  await delay();
  const allowance = 12;
  const approvedUsedDays = hrMyLeavesStore
    .filter(l => l.status === 'Approved')
    .reduce((sum, l) => sum + (l.totalDays || 0), 0);
  return {
    leaves: hrMyLeavesStore.map(l => ({ ...l })),
    leaveAllowance: allowance,
    approvedUsedDays: Math.min(approvedUsedDays, allowance),
    remainingPaidLeaves: Math.max(0, allowance - approvedUsedDays),
    unpaidUsedDays: Math.max(0, approvedUsedDays - allowance),
  };
};

export const applyHRLeaveMock = async (payload: {
  fromDate: string;
  toDate: string;
  leaveType: LeaveType;
  reason: string;
  halfDay: boolean;
  halfDayType: HalfDayType | null;
}): Promise<LeaveRecord> => {
  await delay();
  if (!payload.fromDate || !payload.toDate) {
    throw new Error('Select both start and end dates');
  }
  if (payload.toDate < payload.fromDate) {
    throw new Error('End date cannot be earlier than start date');
  }
  if (!payload.reason.trim()) {
    throw new Error('Provide a brief purpose');
  }
  const totalDays = payload.halfDay
    ? 0.5
    : calcTotalDays(payload.fromDate, payload.toDate);
  const created: LeaveRecord = {
    _id: `hr-my-lv-${Date.now()}`,
    leaveType: payload.leaveType || 'Other',
    reason: payload.reason.trim(),
    fromDate: payload.fromDate,
    toDate: payload.halfDay ? payload.fromDate : payload.toDate,
    totalDays,
    halfDay: payload.halfDay,
    halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    status: 'Pending',
    appliedAt: new Date().toISOString(),
  };
  hrMyLeavesStore = [created, ...hrMyLeavesStore];
  return { ...created };
};

export const updateHRMyLeaveMock = async (
  id: string,
  payload: {
    fromDate: string;
    toDate: string;
    leaveType: LeaveType;
    reason: string;
    halfDay: boolean;
    halfDayType: HalfDayType | null;
  },
): Promise<LeaveRecord> => {
  await delay();
  const idx = hrMyLeavesStore.findIndex(l => l._id === id);
  if (idx === -1) throw new Error('Leave request not found');
  if (hrMyLeavesStore[idx].status !== 'Pending') {
    throw new Error('Only pending leave requests can be edited');
  }
  if (!payload.fromDate || !payload.toDate || !payload.reason.trim()) {
    throw new Error('Please fill in all fields');
  }
  const totalDays = payload.halfDay
    ? 0.5
    : calcTotalDays(payload.fromDate, payload.toDate);
  const updated: LeaveRecord = {
    ...hrMyLeavesStore[idx],
    leaveType: payload.leaveType || hrMyLeavesStore[idx].leaveType,
    fromDate: payload.fromDate,
    toDate: payload.halfDay ? payload.fromDate : payload.toDate,
    totalDays,
    halfDay: payload.halfDay,
    halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    reason: payload.reason.trim(),
  };
  hrMyLeavesStore[idx] = updated;
  return { ...updated };
};

// Manage Employee Leaves (HR Approve / Reject)
export const getHRManagedLeavesMock = async (): Promise<
  HRManagedLeaveItem[]
> => {
  await delay();
  return hrManagedLeavesStore.map(l => ({ ...l, user: { ...l.user } }));
};

export const updateHRManagedLeaveStatusMock = async (
  leaveId: string,
  status: 'Approved' | 'Rejected',
  remarks = '',
): Promise<HRManagedLeaveItem> => {
  await delay();
  if (status !== 'Approved' && status !== 'Rejected') {
    throw new Error('Invalid leave status decision');
  }
  const idx = hrManagedLeavesStore.findIndex(l => l._id === leaveId);
  if (idx === -1) throw new Error('Leave application not found');
  const updated: HRManagedLeaveItem = {
    ...hrManagedLeavesStore[idx],
    status,
    approvalRemarks: remarks.trim() || `${status} by HR`,
  };
  hrManagedLeavesStore[idx] = updated;
  return { ...updated, user: { ...updated.user } };
};

// Manage Organization Attendance & Presence Report
export const getHROrgAttendanceMock = async (
  dateStr?: string,
): Promise<HROrgAttendanceRow[]> => {
  await delay();
  const targetDate = dateStr || getTodayISTKey();
  return hrOrgAttendanceStore.map(row => ({
    ...row,
    date: targetDate,
    user: { ...row.user },
    breaks: row.breaks.map(b => ({ ...b })),
  }));
};

export const getHRPresenceReportMock = async (
  dateStr?: string,
): Promise<HRPresenceReportSummary> => {
  await delay(50);
  const targetDate = dateStr || getTodayISTKey();
  const rows = hrOrgAttendanceStore;
  const isPresent = (r: HROrgAttendanceRow) =>
    r.status === 'Present' ||
    r.status === 'Late' ||
    r.status === 'Early Checkout' ||
    r.status === 'Half Day';

  const presentCount = rows.filter(isPresent).length;
  const lateCount = rows.filter(r => r.status === 'Late').length;
  const leaveCount = rows.filter(r => r.status === 'Leave').length;
  const absentCount = rows.filter(r => r.status === 'Absent').length;
  const totalHeadcount = rows.length;
  const attendanceRatePct =
    totalHeadcount > 0 ? Math.round((presentCount / totalHeadcount) * 100) : 0;

  const categories: { key: HRAttendanceRoleCategory; label: string }[] = [
    { key: 'employee', label: 'Employee' },
    { key: 'team-lead', label: 'Team Lead' },
    { key: 'tech-lead', label: 'Tech Lead' },
  ];

  const byCategory = categories.map(({ key, label }) => {
    const bucket = rows.filter(r => {
      if (r.user.role === 'team_lead') return key === 'team-lead';
      if (r.user.role === 'tech_lead') return key === 'tech-lead';
      return key === 'employee';
    });
    return {
      category: key,
      label,
      total: bucket.length,
      present: bucket.filter(isPresent).length,
      leave: bucket.filter(r => r.status === 'Leave').length,
      absent: bucket.filter(r => r.status === 'Absent').length,
    };
  });

  const deptNames = Array.from(new Set(rows.map(r => r.user.department))).sort();
  const byDepartment = deptNames.map(dept => {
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
    date: targetDate,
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

// Notifications
export const getHRNotificationsMock = async (): Promise<
  EmployeeNotification[]
> => {
  await delay(40);
  return hrNotificationsStore.map(n => ({ ...n }));
};

export const markHRNotificationReadMock = async (id: string): Promise<void> => {
  await delay(20);
  hrNotificationsStore = hrNotificationsStore.map(n =>
    n._id === id ? { ...n, readStatus: true } : n,
  );
};

export const markAllHRNotificationsReadMock = async (): Promise<void> => {
  await delay(20);
  hrNotificationsStore = hrNotificationsStore.map(n => ({
    ...n,
    readStatus: true,
  }));
};

// ---------------- HR Batch 2: Employee Management ----------------
export const getHRManagedUsersMock = async (): Promise<HRManagedUser[]> => {
  await delay();
  return hrManagedUsersStore.map(u => ({ ...u }));
};

export const getHRReportingAuthoritiesMock = async (): Promise<
  { _id: string; name: string; role: string; position: string }[]
> => {
  await delay(40);
  return hrManagedUsersStore
    .filter(u => ['team_lead', 'tech_lead', 'hr'].includes(u.role))
    .map(u => ({
      _id: u._id,
      name: u.name,
      role: u.role,
      position: u.position,
    }));
};

export const createHRManagedUserMock = async (payload: {
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role: HRManagedUser['role'];
  position: string;
  department: string;
  salary?: number;
  pfEnabled?: boolean;
  isActive?: boolean;
  reportingManagerId?: string;
  technicalReportingId?: string;
}): Promise<HRManagedUser> => {
  await delay();
  if (!payload.name.trim() || !payload.email.trim()) {
    throw new Error('Name and email are required');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email.trim())) {
    throw new Error('Enter a valid email address');
  }
  const findAuth = (id?: string) => {
    if (!id) return undefined;
    const match = hrManagedUsersStore.find(u => u._id === id);
    return match ? { _id: match._id, name: match.name, role: match.role } : undefined;
  };
  const salaryVal = Math.max(0, Number(payload.salary) || 0);
  const created: HRManagedUser = {
    _id: `emp-${Date.now()}`,
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    employeeId: `QT-EMP${String(hrManagedUsersStore.length + 101)}`,
    phone: (payload.phone || '').trim(),
    address: (payload.address || '').trim(),
    role: payload.role || 'employee',
    position: payload.position.trim() || 'Employee',
    department: payload.department.trim() || 'Technical',
    salary: salaryVal,
    salaryPaymentStatus: salaryVal > 0 ? 'Paid' : 'Unpaid',
    pfEnabled: Boolean(payload.pfEnabled),
    isActive: payload.isActive !== false,
    dateOfJoining: getTodayISTKey(),
    reportingManager: findAuth(payload.reportingManagerId),
    technicalReporting: findAuth(payload.technicalReportingId),
  };
  hrManagedUsersStore = [created, ...hrManagedUsersStore];
  return { ...created };
};

export const updateHRManagedUserMock = async (
  userId: string,
  payload: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    role?: HRManagedUser['role'];
    position?: string;
    department?: string;
    salary?: number;
    pfEnabled?: boolean;
    isActive?: boolean;
    reportingManagerId?: string;
    technicalReportingId?: string;
  },
): Promise<HRManagedUser> => {
  await delay();
  const idx = hrManagedUsersStore.findIndex(u => u._id === userId);
  if (idx === -1) throw new Error('User not found');
  const findAuth = (id?: string) => {
    if (!id) return undefined;
    const match = hrManagedUsersStore.find(u => u._id === id);
    return match ? { _id: match._id, name: match.name, role: match.role } : undefined;
  };
  const current = hrManagedUsersStore[idx];
  const nextSalary =
    payload.salary !== undefined
      ? Math.max(0, Number(payload.salary) || 0)
      : current.salary;
  const updated: HRManagedUser = {
    ...current,
    name: payload.name !== undefined ? payload.name.trim() : current.name,
    email: payload.email !== undefined ? payload.email.trim() : current.email,
    phone: payload.phone !== undefined ? payload.phone.trim() : current.phone,
    address: payload.address !== undefined ? payload.address.trim() : current.address,
    role: payload.role || current.role,
    position: payload.position !== undefined ? payload.position.trim() : current.position,
    department:
      payload.department !== undefined ? payload.department.trim() : current.department,
    salary: nextSalary,
    salaryPaymentStatus: nextSalary > 0 ? 'Paid' : 'Unpaid',
    pfEnabled: payload.pfEnabled !== undefined ? payload.pfEnabled : current.pfEnabled,
    isActive: payload.isActive !== undefined ? payload.isActive : current.isActive,
    reportingManager:
      payload.reportingManagerId !== undefined
        ? findAuth(payload.reportingManagerId)
        : current.reportingManager,
    technicalReporting:
      payload.technicalReportingId !== undefined
        ? findAuth(payload.technicalReportingId)
        : current.technicalReporting,
  };
  hrManagedUsersStore[idx] = updated;
  return { ...updated };
};

export const deleteHRManagedUserMock = async (userId: string): Promise<void> => {
  await delay();
  hrManagedUsersStore = hrManagedUsersStore.filter(u => u._id !== userId);
};

// ---------------- HR Batch 2: Read-Only Work Activity Logs ----------------
export const getHRWorkLogsMock = async (
  dateStr?: string,
  userId = 'All',
): Promise<HRWorkLogRecord[]> => {
  await delay();
  const targetDate = dateStr || getTodayISTKey();
  return hrWorkLogsStore
    .filter(
      log =>
        log.date === targetDate &&
        (userId === 'All' || log.user._id === userId),
    )
    .map(log => ({
      ...log,
      user: { ...log.user },
      entries: log.entries.map(e => ({ ...e })),
    }));
};

// ---------------- HR Batch 2: Salary Management ----------------
export const getHRSalariesMock = async (): Promise<HRSalaryRecord[]> => {
  await delay();
  return hrSalariesStore.map(s => ({ ...s, calc: { ...s.calc } }));
};

export const calculateHRSalaryMock = async (
  salaryId: string,
  payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
): Promise<HRSalaryRecord> => {
  await delay();
  const idx = hrSalariesStore.findIndex(s => s._id === salaryId);
  if (idx === -1) throw new Error('Salary record not found');
  const current = hrSalariesStore[idx];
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
  hrSalariesStore[idx] = updated;
  return { ...updated, calc: { ...updated.calc } };
};

export const creditHRSalaryMock = async (
  salaryId: string,
): Promise<HRSalaryRecord> => {
  await delay();
  const idx = hrSalariesStore.findIndex(s => s._id === salaryId);
  if (idx === -1) throw new Error('Salary record not found');
  const updated: HRSalaryRecord = {
    ...hrSalariesStore[idx],
    isCredited: true,
    creditedOn: new Date().toISOString(),
  };
  hrSalariesStore[idx] = updated;
  return { ...updated, calc: { ...updated.calc } };
};

// ---------------- HR Batch 2: Generate Letter ----------------
export const sendHRLetterMock = async (payload: {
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
    _id: `letter-${Date.now()}`,
    recipientName: payload.recipientName.trim(),
    recipientEmail: payload.recipientEmail.trim(),
    employeeType: payload.employeeType,
    category: payload.category,
    position: payload.position,
    sentAt: new Date().toISOString(),
  };
  hrSentLettersStore = [entry, ...hrSentLettersStore];
  return { ...entry };
};

export const getHRSentLettersMock = async (): Promise<HRSentLetterLog[]> => {
  await delay(30);
  return hrSentLettersStore.map(l => ({ ...l }));
};

// ---------------- HR Batch 3: Hiring ----------------
export const DEFAULT_HIRING_POSITIONS = [
  'AI-Developer Intern',
  'BA',
  'Backend Developer',
  'Digital Marketing Executive',
  'Digital Marketing Intern',
  'Front-End Developer',
  'Front-End Development Intern',
  'Full-Stack Developer',
  'Full-Stack Development Intern',
  'HR',
  'Sales and Marketing Executive',
  'Sales Executive',
  'SDE1',
  'SDE2',
  'SEO Executive',
  'Team Lead',
  'Tech Lead',
  'UI-UX Developer',
] as const;

export const HR_HIRING_STATUSES = [
  'New',
  'Shortlisted',
  'Interview Scheduled',
  'Selected',
  'On Hold',
  'Rejected',
  'Offer Sent',
] as const;

export type HRHiringStatus = (typeof HR_HIRING_STATUSES)[number];

export interface HRInterviewerOption {
  _id: string;
  name: string;
  role: 'admin' | 'hr' | 'team_lead' | 'tech_lead';
  position: string;
}

export interface HRInterviewerDecision {
  interviewerId: string;
  interviewerName: string;
  role: string;
  decision: 'Selected' | 'Rejected' | 'On Hold' | 'Pending';
  remarks?: string;
  decidedAt?: string;
}

export interface HRHiringCandidate {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  source: 'LinkedIn' | 'Naukri' | 'Referral' | 'Career Portal' | 'Other';
  status: HRHiringStatus;
  interviewDate?: string;
  resumeName?: string;
  notes?: string;
  assignedInterviewerIds: string[];
  decisions: HRInterviewerDecision[];
  lastEmailSent?: { subject: string; sentAt: string };
  createdAt: string;
}

export interface HRHiringVacancy {
  _id: string;
  title: string;
  department: string;
  openings: number;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'Closed';
}

const createInitialHRHiringCandidates = (): HRHiringCandidate[] => [
  {
    _id: 'cand-101',
    name: 'Ritika Deshmukh',
    email: 'ritika.d@example.com',
    phone: '+91 98221 33445',
    role: 'Front-End Developer',
    source: 'LinkedIn',
    status: 'Interview Scheduled',
    interviewDate: getTodayISTKey(),
    resumeName: 'Ritika_Deshmukh_Frontend_CV.pdf',
    notes: '3.5 years React & TypeScript experience.',
    assignedInterviewerIds: ['u-lead-01', 'u-techlead-01'],
    decisions: [
      {
        interviewerId: 'u-lead-01',
        interviewerName: 'Aarav Mehta',
        role: 'Team Lead',
        decision: 'Selected',
        remarks: 'Strong UI fundamentals and communication.',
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
  {
    _id: 'cand-102',
    name: 'Siddharth Verma',
    email: 'siddharth.v@example.com',
    phone: '+91 98222 55667',
    role: 'Backend Developer',
    source: 'Naukri',
    status: 'Shortlisted',
    resumeName: 'Siddharth_Verma_NodeJS.pdf',
    notes: 'Node.js, Express, MongoDB & Redis experience.',
    assignedInterviewerIds: ['u-techlead-01'],
    decisions: [
      {
        interviewerId: 'u-techlead-01',
        interviewerName: 'Kunal Joshi',
        role: 'Tech Lead',
        decision: 'On Hold',
        remarks: 'Good API design; awaiting system design round.',
        decidedAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  },
  {
    _id: 'cand-103',
    name: 'Ananya Kulkarni',
    email: 'ananya.k@example.com',
    phone: '+91 98223 77889',
    role: 'UI-UX Developer',
    source: 'Referral',
    status: 'Selected',
    interviewDate: getTodayISTKey(),
    resumeName: 'Ananya_Kulkarni_UIUX.pdf',
    notes: 'Referred by Priya Nair; strong Figma portfolio.',
    assignedInterviewerIds: ['u-lead-01', 'u-hr-01'],
    decisions: [
      {
        interviewerId: 'u-lead-01',
        interviewerName: 'Aarav Mehta',
        role: 'Team Lead',
        decision: 'Selected',
        remarks: 'Excellent portfolio & prototyping skills.',
        decidedAt: new Date().toISOString(),
      },
      {
        interviewerId: 'u-hr-01',
        interviewerName: 'Priya Shah',
        role: 'HR',
        decision: 'Selected',
        remarks: 'Good culture fit and salary expectation.',
        decidedAt: new Date().toISOString(),
      },
    ],
    createdAt: new Date().toISOString(),
  },
];

const HR_VACANCIES_MOCK: HRHiringVacancy[] = [
  {
    _id: 'vac-1',
    title: 'Front-End Developer',
    department: 'Technical',
    openings: 2,
    priority: 'High',
    status: 'Open',
  },
  {
    _id: 'vac-2',
    title: 'Backend Developer',
    department: 'Technical',
    openings: 1,
    priority: 'Medium',
    status: 'Open',
  },
  {
    _id: 'vac-3',
    title: 'Sales Executive',
    department: 'Sales',
    openings: 2,
    priority: 'Low',
    status: 'Open',
  },
];

const HR_ELIGIBLE_INTERVIEWERS: HRInterviewerOption[] = [
  { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr', position: 'HR Manager' },
  { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead', position: 'Team Lead' },
  { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead', position: 'Tech Lead' },
  { _id: 'u-admin-01', name: 'Vikram Rao', role: 'admin', position: 'Admin' },
];

export const summarizeHRDecisions = (decisions: HRInterviewerDecision[]) => {
  const counts = { Selected: 0, Rejected: 0, 'On Hold': 0, Pending: 0 };
  decisions.forEach(d => {
    counts[d.decision] = (counts[d.decision] || 0) + 1;
  });
  let overall = 'Pending';
  if (counts.Rejected > 0 && counts.Selected === 0) overall = 'Rejected';
  else if (counts.Selected > 0 && counts.Rejected === 0 && counts.Pending === 0 && counts['On Hold'] === 0) overall = 'Selected';
  else if (counts['On Hold'] > 0) overall = 'On Hold';
  else if (counts.Selected > 0) overall = 'Mixed / In Review';
  return { counts, overall };
};

// ---------------- HR Batch 3: Profile Verification ----------------
export const HR_DOCUMENT_LABELS = {
  passportPhoto: 'Passport Size Photograph',
  tenthMarksheet: '10th Marksheet',
  twelthDiplomaMarksheet: '12th/Diploma Marksheet',
  graduationMarksheet: 'Graduation Marksheet',
  bankPassbookPhoto: 'Bank Passbook Photo',
  aadharFront: 'Aadhar Card (Front)',
  aadharBack: 'Aadhar Card (Back)',
  panCard: 'Pan Card',
  cv: 'Updated CV',
} as const;

export type HRDocumentKey = keyof typeof HR_DOCUMENT_LABELS;

export interface HRVerificationDoc {
  path?: string;
  verified: boolean;
  rejectionReason?: string;
}

export interface HRVerificationUser {
  _id: string;
  name: string;
  email: string;
  role: 'employee' | 'team_lead' | 'tech_lead' | 'hr';
  position: string;
  department: string;
  employeeId: string;
  joinedDate: string;
  profileVerified: boolean;
  documents: Record<HRDocumentKey, HRVerificationDoc>;
}

const buildDocs = (
  preset: 'verified' | 'partial' | 'pending',
): Record<HRDocumentKey, HRVerificationDoc> => {
  const keys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
  const out = {} as Record<HRDocumentKey, HRVerificationDoc>;
  keys.forEach((key, idx) => {
    if (preset === 'verified') {
      out[key] = { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: true };
    } else if (preset === 'partial') {
      out[key] =
        idx < 5
          ? { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: true }
          : idx === 5
          ? {
              path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`,
              verified: false,
              rejectionReason: 'Image is blurry — please re-upload clearly.',
            }
          : { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: false };
    } else {
      out[key] =
        idx < 6
          ? { path: `https://ik.imagekit.io/qirotech/docs/${key}.jpg`, verified: false }
          : { verified: false };
    }
  });
  return out;
};

const createInitialHRVerificationUsers = (): HRVerificationUser[] => [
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
    documents: buildDocs('partial'),
  },
  {
    _id: 'emp-102',
    name: 'Priya Nair',
    email: 'priya.nair@qirotech.com',
    role: 'employee',
    position: 'UI/UX Designer',
    department: 'Technical',
    employeeId: 'QT-EMP102',
    joinedDate: '2023-07-15',
    profileVerified: true,
    documents: buildDocs('verified'),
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
    documents: buildDocs('pending'),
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
    documents: buildDocs('verified'),
  },
];

// ---------------- HR Batch 3: HR Profile ----------------
export interface HRProfileData {
  _id: string;
  name: string;
  email: string;
  employeeId: string;
  department: string;
  position: string;
  role: string;
  phone: string;
  address: string;
  bankName: string;
  bankIFSC: string;
  bankAccountNumber: string;
  panNumber: string;
  pfNumber: string;
  uanNumber: string;
  isMarried: boolean;
  marriageAnniversary: string;
  profileVerified: boolean;
  reportingManager?: { name: string; position: string };
  administrativeReporting?: { name: string; position: string };
  documents: Record<HRDocumentKey, HRVerificationDoc>;
}

const createInitialHRProfile = (): HRProfileData => ({
  _id: 'u-hr-01',
  name: 'Priya Shah',
  email: 'hr@qirotech.com',
  employeeId: 'QT-HR001',
  department: 'HR',
  position: 'HR Manager',
  role: 'hr',
  phone: '+91 98230 99001',
  address: 'Baner, Pune, Maharashtra',
  bankName: 'HDFC Bank',
  bankIFSC: 'HDFC0001234',
  bankAccountNumber: '50100456789123',
  panNumber: 'ABCPS1234F',
  pfNumber: 'MH/PUN/0012345/000/0000101',
  uanNumber: '101234567890',
  isMarried: false,
  marriageAnniversary: '',
  profileVerified: true,
  reportingManager: { name: 'Vikram Rao', position: 'Admin / Director' },
  administrativeReporting: { name: 'Vikram Rao', position: 'Admin / Director' },
  documents: buildDocs('verified'),
});

let hrHiringCandidatesStore: HRHiringCandidate[] = createInitialHRHiringCandidates();
let hrVerificationUsersStore: HRVerificationUser[] = createInitialHRVerificationUsers();
let hrProfileStore: HRProfileData = createInitialHRProfile();

export const getHRHiringCandidatesMock = async (): Promise<HRHiringCandidate[]> => {
  await delay();
  return hrHiringCandidatesStore.map(c => ({
    ...c,
    assignedInterviewerIds: [...c.assignedInterviewerIds],
    decisions: c.decisions.map(d => ({ ...d })),
  }));
};

export const getHRHiringVacanciesMock = async (): Promise<HRHiringVacancy[]> => {
  await delay(40);
  return HR_VACANCIES_MOCK.map(v => ({ ...v }));
};

export const getHREligibleInterviewersMock = async (): Promise<HRInterviewerOption[]> => {
  await delay(30);
  return HR_ELIGIBLE_INTERVIEWERS.map(i => ({ ...i }));
};

export const parseHRResumeMock = async (fileName: string) => {
  await delay(120);
  return {
    fileName,
    name: 'Devika Joshi',
    email: 'devika.joshi@example.com',
    phone: '+91 98235 11229',
    notes: `Auto-parsed from ${fileName}: 2.5 years React Native & REST API experience.`,
  };
};

export const createHRHiringCandidateMock = async (payload: {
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
  if (!payload.name.trim() || !payload.email.trim()) {
    throw new Error('Candidate name and email are required');
  }
  const decisions: HRInterviewerDecision[] = payload.assignedInterviewerIds.map(id => {
    const auth = HR_ELIGIBLE_INTERVIEWERS.find(i => i._id === id);
    return {
      interviewerId: id,
      interviewerName: auth?.name || 'Interviewer',
      role: auth?.position || 'Interviewer',
      decision: 'Pending',
    };
  });
  const created: HRHiringCandidate = {
    _id: `cand-${Date.now()}`,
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
  hrHiringCandidatesStore = [created, ...hrHiringCandidatesStore];
  return { ...created, decisions: created.decisions.map(d => ({ ...d })) };
};

export const updateHRHiringCandidateMock = async (
  candidateId: string,
  payload: Partial<
    Pick<
      HRHiringCandidate,
      'name' | 'email' | 'phone' | 'role' | 'source' | 'status' | 'interviewDate' | 'notes' | 'assignedInterviewerIds'
    >
  >,
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = hrHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const updated: HRHiringCandidate = {
    ...hrHiringCandidatesStore[idx],
    ...payload,
  };
  hrHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const assignHRInterviewersMock = async (
  candidateId: string,
  interviewerIds: string[],
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = hrHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  const existing = hrHiringCandidatesStore[idx];
  const nextDecisions: HRInterviewerDecision[] = interviewerIds.map(id => {
    const prev = existing.decisions.find(d => d.interviewerId === id);
    if (prev) return { ...prev };
    const auth = HR_ELIGIBLE_INTERVIEWERS.find(i => i._id === id);
    return {
      interviewerId: id,
      interviewerName: auth?.name || 'Interviewer',
      role: auth?.position || 'Interviewer',
      decision: 'Pending',
    };
  });
  const updated: HRHiringCandidate = {
    ...existing,
    assignedInterviewerIds: [...interviewerIds],
    decisions: nextDecisions,
  };
  hrHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const sendHRHiringEmailMock = async (
  candidateId: string,
  subject: string,
  _body: string,
): Promise<HRHiringCandidate> => {
  await delay();
  const idx = hrHiringCandidatesStore.findIndex(c => c._id === candidateId);
  if (idx === -1) throw new Error('Candidate not found');
  if (!subject.trim()) throw new Error('Email subject is required');
  const updated: HRHiringCandidate = {
    ...hrHiringCandidatesStore[idx],
    lastEmailSent: { subject: subject.trim(), sentAt: new Date().toISOString() },
  };
  hrHiringCandidatesStore[idx] = updated;
  return { ...updated, decisions: updated.decisions.map(d => ({ ...d })) };
};

export const getHRVerificationUsersMock = async (): Promise<HRVerificationUser[]> => {
  await delay();
  return hrVerificationUsersStore.map(u => ({
    ...u,
    documents: Object.fromEntries(
      Object.entries(u.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  }));
};

export const verifyHRUserDocumentMock = async (
  userId: string,
  docKey: HRDocumentKey,
  verified: boolean,
  rejectionReason = '',
): Promise<HRVerificationUser> => {
  await delay();
  const idx = hrVerificationUsersStore.findIndex(u => u._id === userId);
  if (idx === -1) throw new Error('User not found');
  if (!verified && rejectionReason && !rejectionReason.trim()) {
    throw new Error('Rejection reason cannot be empty');
  }
  const user = hrVerificationUsersStore[idx];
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
  const updated: HRVerificationUser = {
    ...user,
    documents: nextDocs,
    profileVerified,
  };
  hrVerificationUsersStore[idx] = updated;
  return {
    ...updated,
    documents: Object.fromEntries(
      Object.entries(updated.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  };
};

export const getHRProfileMock = async (): Promise<HRProfileData> => {
  await delay();
  return {
    ...hrProfileStore,
    documents: Object.fromEntries(
      Object.entries(hrProfileStore.documents).map(([k, v]) => [k, { ...v }]),
    ) as Record<HRDocumentKey, HRVerificationDoc>,
  };
};

export const updateHRProfileMock = async (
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
  const nextDocs = { ...hrProfileStore.documents };
  uploadedDocKeys.forEach(key => {
    nextDocs[key] = {
      path: `https://ik.imagekit.io/qirotech/hr/${key}_${Date.now()}.jpg`,
      verified: false,
      rejectionReason: '',
    };
  });
  hrProfileStore = {
    ...hrProfileStore,
    ...payload,
    documents: nextDocs,
  };
  return getHRProfileMock();
};
