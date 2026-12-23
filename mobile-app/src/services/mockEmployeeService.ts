import {
  calcTotalDays,
  getISTDate,
  getTodayISTKey,
  pad2,
  toYMD,
} from '../utils/dateUtils';

export const LEAVE_TYPES = ['Casual', 'Sick', 'Earned', 'Other'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];
export type HalfDayType = 'first_half' | 'second_half';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export interface BreakSession {
  start: string;
  end: string | null;
}

export interface AttendanceRecord {
  _id: string;
  date: string;
  checkIn: string | null;
  checkOut: string | null;
  status: string;
  attendance_status?: string;
  is_late?: boolean;
  late_minutes?: number;
  is_early_checkout?: boolean;
  early_checkout_minutes?: number;
  breaks: BreakSession[];
  total_break_minutes: number;
  is_on_break: boolean;
}

export interface LeaveRecord {
  _id: string;
  leaveType: LeaveType;
  reason: string;
  fromDate: string;
  toDate: string;
  totalDays: number;
  halfDay: boolean;
  halfDayType: HalfDayType | null;
  status: LeaveStatus;
  approvalRemarks?: string;
  appliedAt: string;
}

export interface HolidayRecord {
  _id?: string;
  date: string;
  description: string;
  type: 'CUSTOM' | 'WEEKEND';
}

export const TASK_STAGES = [
  'Pending',
  'R&D',
  'Development',
  'Under Testing',
  'In Progress',
  'Completed',
] as const;
export type TaskStatus = (typeof TASK_STAGES)[number];

export interface TaskAttachment {
  url: string;
  name: string;
}

export interface EmployeeTaskSummary {
  _id: string;
  description: string;
  project?: { _id: string; name: string };
  assignedBy?: { _id: string; name: string; email?: string };
  status: TaskStatus;
  assignedAt?: string;
  deadline?: string;
  completedAt?: string;
  completionDescription?: string;
  deployedLink?: string;
  referenceUrl?: string;
  attachments?: TaskAttachment[];
  attachmentUrl?: string;
  attachmentName?: string;
}

export interface ProjectMember {
  _id: string;
  name: string;
  position?: string;
  email?: string;
}

export interface EmployeeProjectSummary {
  _id: string;
  name: string;
  description?: string;
  status: 'Planning' | 'To Do' | 'In Progress' | 'Completed' | 'On Hold' | 'Cancelled';
  completion: number;
  completedTasks?: number;
  totalTasks?: number;
  members?: ProjectMember[];
}

export const WORK_LOG_TIME_SLOTS = [
  '09:30 AM - 10:30 AM',
  '10:30 AM - 11:30 AM',
  '11:30 AM - 12:30 PM',
  '12:30 PM - 01:30 PM',
  '01:30 PM - 02:30 PM',
  '02:30 PM - 03:30 PM',
  '03:30 PM - 04:30 PM',
  '04:30 PM - 05:30 PM',
  '05:30 PM - 06:30 PM',
  '06:30 PM - 07:30 PM',
  '07:30 PM - 08:30 PM',
] as const;

export const WORK_LOG_STATUSES = [
  'In Progress',
  'Completed',
  'On Hold',
  'Error',
] as const;
export type WorkLogStatus = (typeof WORK_LOG_STATUSES)[number];

export interface WorkLogEntry {
  _id: string;
  timeSlot: string;
  activity: string;
  project?: { _id: string; name: string };
  task?: {
    _id: string;
    description: string;
    status?: string;
    project?: { _id: string; name: string } | string;
  };
  linkUrl?: string;
  attachmentUrl?: string;
  attachments?: string[];
  status: WorkLogStatus;
  createdAt: string;
}

export interface DailyWorkLogRecord {
  _id: string;
  user: {
    _id: string;
    name: string;
    role: string;
    position?: string;
    employeeId?: string;
  };
  date: string;
  entries: WorkLogEntry[];
}

export interface EmployeeTeamPerson {
  _id: string;
  name: string;
  email?: string;
}

export interface EmployeeTeam {
  _id: string;
  name: string;
  leader?: EmployeeTeamPerson;
  members: EmployeeTeamPerson[];
}

export interface DirectoryEmployee {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  address?: string;
  position?: string;
  department?: string;
  dateOfBirth?: string;
  dateOfJoining?: string;
  role?: string;
  isActive?: boolean;
}

export const DOCUMENT_LABELS = {
  passportPhoto: 'Profile Photograph',
  tenthMarksheet: '10th Marksheet',
  twelthDiplomaMarksheet: '12th/Diploma',
  graduationMarksheet: 'Graduation Cert',
  bankPassbookPhoto: 'Bank Passbook',
  aadharFront: 'Aadhar Front',
  aadharBack: 'Aadhar Back',
  panCard: 'PAN Card',
  cv: 'Professional CV',
} as const;

export type EmployeeDocumentKey = keyof typeof DOCUMENT_LABELS;

export interface EmployeeDocumentRecord {
  path?: string;
  verified?: boolean;
  uploadedAt?: string;
  rejectionReason?: string;
}

export interface ReportingPerson {
  _id: string;
  name: string;
  email?: string;
  role?: string;
}

export interface EmployeeProfileDocuments {
  passportPhoto?: EmployeeDocumentRecord;
  tenthMarksheet?: EmployeeDocumentRecord;
  twelthDiplomaMarksheet?: EmployeeDocumentRecord;
  graduationMarksheet?: EmployeeDocumentRecord;
  bankPassbookPhoto?: EmployeeDocumentRecord;
  aadharFront?: EmployeeDocumentRecord;
  aadharBack?: EmployeeDocumentRecord;
  panCard?: EmployeeDocumentRecord;
  cv?: EmployeeDocumentRecord;
  bankName?: string;
  bankIFSC?: string;
  bankAccountNumber?: string;
  panNumber?: string;
}

export interface EmployeeProfile {
  _id: string;
  name: string;
  email: string;
  employeeId?: string;
  phone?: string;
  address?: string;
  position?: string;
  department?: string;
  location?: string;
  role: string;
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
  reportingManager?: ReportingPerson;
  technicalReporting?: ReportingPerson;
  administrativeReporting?: ReportingPerson;
  documents?: EmployeeProfileDocuments;
}

export interface EmployeePayslipBreakdown {
  basic: number;
  hra: number;
  lta: number;
  statutoryBonus: number;
  specialAllowance: number;
  bonusAllocation: number;
  tds: number;
  pf: number;
  pt: number;
  lopDeduction: number;
  totalEarnings: number;
  totalDeductions: number;
  netSalary: number;
  netSalaryWords: string;
  effectiveWorkDays: number;
  daysInMonth: number;
  lopDays: number;
  grossSalary: number;
}

export interface EmployeeSalaryRecord {
  _id: string;
  baseSalary: number;
  bonus: number;
  totalCredited: number;
  presentDays: number;
  absentDays: number;
  dailyRate: number;
  daysInMonth: number;
  month: string;
  year: number;
  creditedOn: string;
  paymentDate: string;
  isCredited: boolean;
  payslip: EmployeePayslipBreakdown;
}

export type IssueStatus = 'Open' | 'In Progress' | 'Resolved';

export const ISSUE_CATEGORIES = [
  'Bug / Error',
  'Blocker',
  'Access Issue',
  'Need Help',
  'Other',
] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const ISSUE_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type IssuePriority = (typeof ISSUE_PRIORITIES)[number];

export interface IssueRecipient {
  _id: string;
  name: string;
  role: string;
  position: string;
}

export interface IssueComment {
  _id: string;
  author: { _id: string; name: string; role?: string };
  message: string;
  createdAt: string;
}

export interface IssueAttachment {
  url: string;
  name: string;
  type?: string;
}

export interface EmployeeIssueRecord {
  _id: string;
  title: string;
  description: string;
  category?: IssueCategory;
  priority?: IssuePriority;
  status: IssueStatus;
  raisedBy?: { _id: string; name: string; role?: string };
  assignedTo?: IssueRecipient;
  project?: { _id: string; name: string };
  task?: { _id: string; description: string };
  attachments?: IssueAttachment[];
  comments?: IssueComment[];
  createdAt: string;
  resolutionNote?: string;
}

export interface CelebrationPerson {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface CelebrationsResponse {
  birthdays: CelebrationPerson[];
  workAnniversaries: CelebrationPerson[];
  marriageAnniversaries: CelebrationPerson[];
}

export interface EmployeeNotification {
  _id: string;
  message: string;
  timestamp: string;
  readStatus: boolean;
}

const delay = (ms = 260) => new Promise<void>(resolve => setTimeout(resolve, ms));

const makeISTTimestamp = (ymd: string, hour: number, minute: number): string => {
  const [y, m, d] = ymd.split('-').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hour, minute) - 5.5 * 60 * 60 * 1000;
  return new Date(utcMs).toISOString();
};

const createInitialState = () => {
  const todayIST = getISTDate();
  const year = todayIST.getFullYear();
  const month = todayIST.getMonth();
  const todayKey = getTodayISTKey();

  const attendanceMap: Record<string, AttendanceRecord> = {};
  for (let d = 1; d < todayIST.getDate(); d++) {
    const dt = new Date(year, month, d);
    if (dt.getDay() === 0) continue;
    const key = toYMD(dt);
    if (d === 12 || d === 25) continue;
    const checkIn = makeISTTimestamp(key, d % 5 === 0 ? 10 : 9, d % 5 === 0 ? 12 : 42);
    const checkOut = makeISTTimestamp(key, 18, 35);
    attendanceMap[key] = {
      _id: `att-${key}`,
      date: key,
      checkIn,
      checkOut,
      status: d % 5 === 0 ? 'Late' : 'Present',
      attendance_status: d % 5 === 0 ? 'Late' : 'On Time',
      is_late: d % 5 === 0,
      late_minutes: d % 5 === 0 ? 12 : 0,
      breaks: [
        {
          start: makeISTTimestamp(key, 13, 15),
          end: makeISTTimestamp(key, 13, 45),
        },
      ],
      total_break_minutes: 30,
      is_on_break: false,
    };
  }

  const leaves: LeaveRecord[] = [
    {
      _id: 'lv-101',
      leaveType: 'Casual',
      reason: 'Personal family errand in hometown',
      fromDate: `${year}-${pad2(month + 1)}-28`,
      toDate: `${year}-${pad2(month + 1)}-28`,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      status: 'Pending',
      appliedAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      _id: 'lv-102',
      leaveType: 'Sick',
      reason: 'Doctor consultation and rest',
      fromDate: `${year}-${pad2(month + 1)}-12`,
      toDate: `${year}-${pad2(month + 1)}-12`,
      totalDays: 0.5,
      halfDay: true,
      halfDayType: 'first_half',
      status: 'Approved',
      approvalRemarks: 'Approved by HR. Take care.',
      appliedAt: new Date(Date.now() - 86400000 * 9).toISOString(),
    },
    {
      _id: 'lv-103',
      leaveType: 'Earned',
      reason: 'Annual family travel',
      fromDate: `${year}-${pad2(Math.max(1, month))}-04`,
      toDate: `${year}-${pad2(Math.max(1, month))}-05`,
      totalDays: 2,
      halfDay: false,
      halfDayType: null,
      status: 'Approved',
      appliedAt: new Date(Date.now() - 86400000 * 34).toISOString(),
    },
  ];

  const customHolidays: HolidayRecord[] = [
    {
      _id: 'hol-1',
      date: `${year}-01-26`,
      description: 'Republic Day',
      type: 'CUSTOM',
    },
    {
      _id: 'hol-2',
      date: `${year}-05-01`,
      description: 'Maharashtra Day',
      type: 'CUSTOM',
    },
    {
      _id: 'hol-3',
      date: `${year}-08-15`,
      description: 'Independence Day',
      type: 'CUSTOM',
    },
    {
      _id: 'hol-4',
      date: `${year}-10-02`,
      description: 'Gandhi Jayanti',
      type: 'CUSTOM',
    },
    {
      _id: 'hol-5',
      date: `${year}-12-25`,
      description: 'Christmas Day',
      type: 'CUSTOM',
    },
    {
      _id: 'hol-6',
      date: `${year + 1}-01-01`,
      description: 'New Year Day',
      type: 'CUSTOM',
    },
  ];

  const nowMs = Date.now();
  const tasks: EmployeeTaskSummary[] = [
    {
      _id: 't-1',
      description: 'Build Login & Authentication Mobile Screens with parity to web validation and role routing',
      project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
      assignedBy: { _id: 'u-lead-01', name: 'Aarav Mehta', email: 'leader@qirotech.com' },
      status: 'Completed',
      assignedAt: new Date(nowMs - 86400000 * 6).toISOString(),
      deadline: new Date(nowMs - 86400000 * 2).toISOString(),
      completedAt: new Date(nowMs - 86400000 * 3).toISOString(),
      completionDescription: 'Implemented Login, Forgot Password OTP, Reset Password, and Success modal with mock auth workflows.',
      deployedLink: 'https://hrms-mobile-preview.qirotec.com/auth',
      referenceUrl: 'https://hrms.qirotec.com/login',
      attachments: [
        { url: 'https://cdn.qirotec.com/specs/auth-flow-spec.pdf', name: 'auth-flow-spec.pdf' },
      ],
    },
    {
      _id: 't-2',
      description: 'Implement Employee Dashboard, Attendance Calendar, and IST Break Tracking',
      project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
      assignedBy: { _id: 'u-lead-01', name: 'Aarav Mehta', email: 'leader@qirotech.com' },
      status: 'In Progress',
      assignedAt: new Date(nowMs - 86400000 * 3).toISOString(),
      deadline: new Date(nowMs + 86400000 * 2).toISOString(),
      referenceUrl: 'https://hrms.qirotec.com/',
      attachments: [
        { url: 'https://cdn.qirotec.com/specs/employee-batch-ui.png', name: 'employee-batch-ui.png' },
        { url: 'https://cdn.qirotec.com/specs/ist-rules.md', name: 'ist-rules.md' },
      ],
    },
    {
      _id: 't-3',
      description: 'Build Task Stages, Completion Modal, and Hourly Work Activity Log Timeline',
      project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
      assignedBy: { _id: 'u-lead-01', name: 'Aarav Mehta', email: 'leader@qirotech.com' },
      status: 'Development',
      assignedAt: new Date(nowMs - 86400000 * 2).toISOString(),
      deadline: new Date(nowMs + 86400000 * 3).toISOString(),
      referenceUrl: 'https://hrms.qirotec.com/work-logs',
    },
    {
      _id: 't-4',
      description: 'Audit Payslip Calculation Breakdown & Salary Attendance Inputs',
      project: { _id: 'p-2', name: 'HRMS Web Improvements' },
      assignedBy: { _id: 'u-hr-01', name: 'Priya Shah', email: 'hr@qirotech.com' },
      status: 'Completed',
      assignedAt: new Date(nowMs - 86400000 * 8).toISOString(),
      deadline: new Date(nowMs - 86400000 * 5).toISOString(),
      completedAt: new Date(nowMs - 86400000 * 4).toISOString(),
      completionDescription: 'Audited deduction buckets and verified paid vs unpaid leave adjustments.',
      deployedLink: 'https://hrms.qirotec.com/reports',
    },
    {
      _id: 't-5',
      description: 'Research Offline Caching Strategy for Field Check-In Sync',
      assignedBy: { _id: 'u-mgr-01', name: 'Rohan Kulkarni', email: 'manager@qirotech.com' },
      status: 'R&D',
      assignedAt: new Date(nowMs - 86400000).toISOString(),
      deadline: new Date(nowMs + 86400000 * 4).toISOString(),
    },
    {
      _id: 't-6',
      description: 'Verify Half-Day Threshold Regression Cases on Staging',
      project: { _id: 'p-2', name: 'HRMS Web Improvements' },
      assignedBy: { _id: 'u-lead-01', name: 'Aarav Mehta', email: 'leader@qirotech.com' },
      status: 'Under Testing',
      assignedAt: new Date(nowMs - 86400000 * 2).toISOString(),
      deadline: new Date(nowMs + 86400000).toISOString(),
    },
    {
      _id: 't-7',
      description: 'Prepare Mobile Holiday Calendar Accessibility Labels',
      project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
      assignedBy: { _id: 'u-lead-01', name: 'Aarav Mehta', email: 'leader@qirotech.com' },
      status: 'Pending',
      assignedAt: new Date(nowMs - 86400000).toISOString(),
      deadline: new Date(nowMs + 86400000 * 5).toISOString(),
    },
  ];

  const teamMobile: ProjectMember[] = [
    { _id: 'u-lead-01', name: 'Aarav Mehta', position: 'Team Lead', email: 'leader@qirotech.com' },
    { _id: 'u-emp-01', name: 'Sneha Nair', position: 'Software Engineer', email: 'employee@qirotech.com' },
    { _id: 'u-emp-02', name: 'Karan Verma', position: 'QA Engineer', email: 'karan@qirotech.com' },
    { _id: 'u-emp-03', name: 'Neha Joshi', position: 'UI Designer', email: 'neha@qirotech.com' },
    { _id: 'u-emp-04', name: 'Vikram Patel', position: 'Backend Developer', email: 'vikram@qirotech.com' },
    { _id: 'u-emp-05', name: 'Divya Rao', position: 'Mobile Engineer', email: 'divya@qirotech.com' },
  ];

  const projects: EmployeeProjectSummary[] = [
    {
      _id: 'p-1',
      name: 'Qirotec HRMS Mobile',
      description: 'React Native CLI mobile application replicating Qirotec HRMS workflows, attendance, leaves, tasks, projects, and hourly work logs.',
      status: 'In Progress',
      completion: 52,
      completedTasks: 1,
      totalTasks: 4,
      members: teamMobile,
    },
    {
      _id: 'p-2',
      name: 'HRMS Web Improvements',
      description: 'Frontend usability updates, leave allocation safeguards, and salary report accuracy improvements across HR and Employee portals.',
      status: 'In Progress',
      completion: 75,
      completedTasks: 1,
      totalTasks: 2,
      members: teamMobile.slice(0, 3),
    },
    {
      _id: 'p-3',
      name: 'Internal QA Portal',
      description: 'Automated smoke regression checklists and verification portal for release candidates.',
      status: 'Completed',
      completion: 100,
      completedTasks: 3,
      totalTasks: 3,
      members: teamMobile.slice(1, 4),
    },
  ];

  const previousDayKey = toYMD(new Date(year, month, Math.max(1, todayIST.getDate() - 1)));
  const workLogs: DailyWorkLogRecord[] = [
    {
      _id: `wl-${todayKey}`,
      user: {
        _id: 'u-emp-01',
        name: 'Sneha Nair',
        role: 'employee',
        position: 'Software Engineer',
        employeeId: 'QT-EMP01',
      },
      date: todayKey,
      entries: [
        {
          _id: 'wle-101',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Completed Task list stage pills, fulfillment status badges, and Task Details modal layout.',
          project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
          task: {
            _id: 't-3',
            description: 'Build Task Stages, Completion Modal, and Hourly Work Activity Log Timeline',
            status: 'Development',
            project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
          },
          linkUrl: 'https://hrms-mobile-preview.qirotec.com/tasks',
          attachments: ['https://cdn.qirotec.com/logs/tasks-screen-preview.png'],
          attachmentUrl: 'https://cdn.qirotec.com/logs/tasks-screen-preview.png',
          status: 'Completed',
          createdAt: makeISTTimestamp(todayKey, 10, 0),
        },
        {
          _id: 'wle-102',
          timeSlot: '10:30 AM - 11:30 AM',
          activity: 'Integrated EmployeeProjectActivityModal status and date-range filters for project work logs.',
          project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
          task: {
            _id: 't-2',
            description: 'Implement Employee Dashboard, Attendance Calendar, and IST Break Tracking',
            status: 'In Progress',
            project: { _id: 'p-1', name: 'Qirotec HRMS Mobile' },
          },
          linkUrl: 'https://hrms.qirotec.com/',
          status: 'In Progress',
          createdAt: makeISTTimestamp(todayKey, 11, 0),
        },
      ],
    },
    {
      _id: `wl-${previousDayKey}`,
      user: {
        _id: 'u-emp-01',
        name: 'Sneha Nair',
        role: 'employee',
        position: 'Software Engineer',
        employeeId: 'QT-EMP01',
      },
      date: previousDayKey,
      entries: [
        {
          _id: 'wle-99',
          timeSlot: '02:00 PM - 03:00 PM',
          activity: 'Verified half-day threshold transitions on staging environment and documented edge cases.',
          project: { _id: 'p-2', name: 'HRMS Web Improvements' },
          task: {
            _id: 't-6',
            description: 'Verify Half-Day Threshold Regression Cases on Staging',
            status: 'Under Testing',
            project: { _id: 'p-2', name: 'HRMS Web Improvements' },
          },
          status: 'On Hold',
          createdAt: makeISTTimestamp(previousDayKey, 15, 0),
        },
      ],
    },
  ];

  const teams: EmployeeTeam[] = [
    {
      _id: 'tm-1',
      name: 'Mobile Engineering',
      leader: { _id: 'u-lead-01', name: 'Aarav Mehta', email: 'leader@qirotech.com' },
      members: [
        { _id: 'u-emp-01', name: 'Sneha Nair', email: 'employee@qirotech.com' },
        { _id: 'u-emp-02', name: 'Karan Verma', email: 'karan@qirotech.com' },
        { _id: 'u-emp-03', name: 'Neha Joshi', email: 'neha@qirotech.com' },
        { _id: 'u-emp-05', name: 'Divya Rao', email: 'divya@qirotech.com' },
      ],
    },
    {
      _id: 'tm-2',
      name: 'HRMS Core Quality Pod',
      leader: { _id: 'u-mgr-01', name: 'Rohan Kulkarni', email: 'manager@qirotech.com' },
      members: [
        { _id: 'u-emp-01', name: 'Sneha Nair', email: 'employee@qirotech.com' },
        { _id: 'u-emp-04', name: 'Vikram Patel', email: 'vikram@qirotech.com' },
      ],
    },
  ];

  const directoryEmployees: DirectoryEmployee[] = [
    {
      _id: 'u-emp-01',
      name: 'Sneha Nair',
      email: 'employee@qirotech.com',
      phone: '9876543210',
      address: 'Pune HQ',
      position: 'Software Engineer',
      department: 'Engineering',
      dateOfBirth: '1997-08-14',
      dateOfJoining: '2023-03-01',
      role: 'employee',
      isActive: true,
    },
    {
      _id: 'u-lead-01',
      name: 'Aarav Mehta',
      email: 'leader@qirotech.com',
      phone: '9822011223',
      address: 'Pune HQ',
      position: 'Team Lead',
      department: 'Engineering',
      dateOfBirth: '1993-05-19',
      dateOfJoining: '2021-01-15',
      role: 'leader',
      isActive: true,
    },
    {
      _id: 'u-emp-02',
      name: 'Karan Verma',
      email: 'karan@qirotech.com',
      phone: '9811223344',
      address: 'Pune HQ',
      position: 'QA Engineer',
      department: 'Quality Assurance',
      dateOfBirth: '1996-11-02',
      dateOfJoining: '2022-07-11',
      role: 'employee',
      isActive: true,
    },
    {
      _id: 'u-emp-03',
      name: 'Neha Joshi',
      email: 'neha@qirotech.com',
      phone: '9765432109',
      address: 'Bengaluru Remote',
      position: 'UI Designer',
      department: 'Design',
      dateOfBirth: '1998-02-23',
      dateOfJoining: '2024-02-05',
      role: 'employee',
      isActive: true,
    },
    {
      _id: 'u-emp-04',
      name: 'Vikram Patel',
      email: 'vikram@qirotech.com',
      phone: '9890112233',
      address: 'Pune HQ',
      position: 'Backend Developer',
      department: 'Engineering',
      dateOfBirth: '1995-04-10',
      dateOfJoining: '2022-10-18',
      role: 'employee',
      isActive: true,
    },
    {
      _id: 'u-emp-05',
      name: 'Divya Rao',
      email: 'divya@qirotech.com',
      phone: '9730123456',
      address: 'Hyderabad Hub',
      position: 'Mobile Engineer',
      department: 'Engineering',
      dateOfBirth: '1997-12-09',
      dateOfJoining: '2023-09-14',
      role: 'employee',
      isActive: true,
    },
  ];

  const notifications: EmployeeNotification[] = [
    {
      _id: 'n-1',
      message: 'Your leave request for 0.5 day has been approved by HR.',
      timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
      readStatus: false,
    },
    {
      _id: 'n-2',
      message: 'New task assigned: Build Task Stages, Completion Modal, and Hourly Work Activity Log Timeline.',
      timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
      readStatus: false,
    },
    {
      _id: 'n-3',
      message: 'Reminder: Submit pending work log activity before end of shift.',
      timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
      readStatus: false,
    },
    {
      _id: 'n-4',
      message: 'Your attendance check-in for today has been recorded.',
      timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
      readStatus: true,
    },
    {
      _id: 'n-5',
      message: 'Team Mobile Engineering updated project milestone for Qirotec HRMS Mobile.',
      timestamp: new Date(Date.now() - 3600000 * 48).toISOString(),
      readStatus: true,
    },
    {
      _id: 'n-6',
      message: 'Upcoming holiday reminder: Christmas Day.',
      timestamp: new Date(Date.now() - 3600000 * 72).toISOString(),
      readStatus: true,
    },
    {
      _id: 'n-7',
      message: 'Profile document verification: Bank Passbook requires re-upload.',
      timestamp: new Date(Date.now() - 3600000 * 96).toISOString(),
      readStatus: false,
    },
  ];

  const profile: EmployeeProfile = {
    _id: 'u-emp-01',
    name: 'Sneha Nair',
    email: 'employee@qirotech.com',
    employeeId: 'QT-EMP001',
    phone: '9876543210',
    address: 'Hinjewadi Phase 1, Pune, Maharashtra',
    position: 'Software Engineer',
    department: 'Engineering',
    location: 'Pune',
    role: 'employee',
    bankName: 'HDFC Bank',
    bankAccount: '50100234889123',
    bankIFSC: 'HDFC0001234',
    panNumber: 'ABCDE1234F',
    pfNumber: 'MH/PUN/0045123/000/0001089',
    uanNumber: '100987654321',
    salary: 600000,
    salaryPaymentStatus: 'Paid',
    pfEnabled: true,
    isMarried: false,
    marriageAnniversary: null,
    profileVerified: false,
    reportingManager: {
      _id: 'u-mgr-01',
      name: 'Rohan Kulkarni',
      email: 'manager@qirotech.com',
      role: 'manager',
    },
    technicalReporting: {
      _id: 'u-lead-01',
      name: 'Aarav Mehta',
      email: 'leader@qirotech.com',
      role: 'team_lead',
    },
    administrativeReporting: {
      _id: 'u-hr-01',
      name: 'Priya Shah',
      email: 'hr@qirotech.com',
      role: 'hr',
    },
    documents: {
      passportPhoto: {
        path: 'https://cdn.qirotec.com/docs/sneha-passport.jpg',
        verified: true,
        uploadedAt: new Date(nowMs - 86400000 * 30).toISOString(),
        rejectionReason: '',
      },
      tenthMarksheet: {
        path: 'https://cdn.qirotec.com/docs/sneha-10th.pdf',
        verified: true,
        uploadedAt: new Date(nowMs - 86400000 * 30).toISOString(),
        rejectionReason: '',
      },
      twelthDiplomaMarksheet: {
        path: 'https://cdn.qirotec.com/docs/sneha-12th.pdf',
        verified: false,
        uploadedAt: new Date(nowMs - 86400000 * 4).toISOString(),
        rejectionReason: '',
      },
      graduationMarksheet: undefined,
      bankPassbookPhoto: {
        path: 'https://cdn.qirotec.com/docs/sneha-passbook.jpg',
        verified: false,
        uploadedAt: new Date(nowMs - 86400000 * 7).toISOString(),
        rejectionReason: 'IFSC code unclear in uploaded image. Please re-upload a clear scan.',
      },
      aadharFront: {
        path: 'https://cdn.qirotec.com/docs/sneha-aadhar-front.jpg',
        verified: true,
        uploadedAt: new Date(nowMs - 86400000 * 30).toISOString(),
        rejectionReason: '',
      },
      aadharBack: {
        path: 'https://cdn.qirotec.com/docs/sneha-aadhar-back.jpg',
        verified: true,
        uploadedAt: new Date(nowMs - 86400000 * 30).toISOString(),
        rejectionReason: '',
      },
      panCard: {
        path: 'https://cdn.qirotec.com/docs/sneha-pan.jpg',
        verified: false,
        uploadedAt: new Date(nowMs - 86400000 * 2).toISOString(),
        rejectionReason: '',
      },
      cv: undefined,
      bankName: 'HDFC Bank',
      bankIFSC: 'HDFC0001234',
      bankAccountNumber: '50100234889123',
      panNumber: 'ABCDE1234F',
    },
  };

  const salaryHistory: EmployeeSalaryRecord[] = [
    {
      _id: 'sal-2026-11',
      baseSalary: 46620,
      bonus: 2000,
      totalCredited: 48620,
      presentDays: 30,
      absentDays: 0,
      dailyRate: 1666.67,
      daysInMonth: 30,
      month: 'november',
      year: 2026,
      creditedOn: '2026-12-01T10:00:00.000Z',
      paymentDate: '2026-12-01T00:00:00.000Z',
      isCredited: true,
      payslip: {
        basic: 24000,
        hra: 10000,
        lta: 2500,
        statutoryBonus: 2000,
        specialAllowance: 11500,
        bonusAllocation: 2000,
        tds: 500,
        pf: 2880,
        pt: 0,
        lopDeduction: 0,
        totalEarnings: 52000,
        totalDeductions: 3380,
        netSalary: 48620,
        netSalaryWords: 'Forty Eight Thousand Six Hundred Twenty Only',
        effectiveWorkDays: 30,
        daysInMonth: 30,
        lopDays: 0,
        grossSalary: 52000,
      },
    },
    {
      _id: 'sal-2026-10',
      baseSalary: 45007,
      bonus: 0,
      totalCredited: 45007,
      presentDays: 30,
      absentDays: 1,
      dailyRate: 1612.9,
      daysInMonth: 31,
      month: 'october',
      year: 2026,
      creditedOn: '2026-11-01T10:00:00.000Z',
      paymentDate: '2026-11-01T00:00:00.000Z',
      isCredited: true,
      payslip: {
        basic: 24000,
        hra: 10000,
        lta: 2500,
        statutoryBonus: 2000,
        specialAllowance: 11500,
        bonusAllocation: 0,
        tds: 500,
        pf: 2880,
        pt: 0,
        lopDeduction: 1613,
        totalEarnings: 50000,
        totalDeductions: 4993,
        netSalary: 45007,
        netSalaryWords: 'Forty Five Thousand Seven Only',
        effectiveWorkDays: 30,
        daysInMonth: 31,
        lopDays: 1,
        grossSalary: 50000,
      },
    },
    {
      _id: 'sal-2026-09',
      baseSalary: 46620,
      bonus: 0,
      totalCredited: 46620,
      presentDays: 30,
      absentDays: 0,
      dailyRate: 1666.67,
      daysInMonth: 30,
      month: 'september',
      year: 2026,
      creditedOn: '2026-10-01T10:00:00.000Z',
      paymentDate: '2026-10-01T00:00:00.000Z',
      isCredited: true,
      payslip: {
        basic: 24000,
        hra: 10000,
        lta: 2500,
        statutoryBonus: 2000,
        specialAllowance: 11500,
        bonusAllocation: 0,
        tds: 500,
        pf: 2880,
        pt: 0,
        lopDeduction: 0,
        totalEarnings: 50000,
        totalDeductions: 3380,
        netSalary: 46620,
        netSalaryWords: 'Forty Six Thousand Six Hundred Twenty Only',
        effectiveWorkDays: 30,
        daysInMonth: 30,
        lopDays: 0,
        grossSalary: 50000,
      },
    },
  ];

  const issues: EmployeeIssueRecord[] = [];

  // Ensure today starts fresh unless user checks in during session
  delete attendanceMap[todayKey];

  return {
    attendanceMap,
    leaves,
    leaveAllowance: 12,
    salaryPaymentStatus: 'Paid',
    customHolidays,
    tasks,
    projects,
    teams,
    directoryEmployees,
    profile,
    salaryHistory,
    issues,
    workLogs,
    notifications,
  };
};

let store = createInitialState();

export const resetMockEmployeeStore = () => {
  store = createInitialState();
};

export const getEmployeeDashboardMock = async (userName: string) => {
  await delay(220);
  const todayKey = getTodayISTKey();
  const todayRecord = store.attendanceMap[todayKey] || null;

  const year = getISTDate().getFullYear();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  let approvedUsedDays = 0;
  for (const lv of store.leaves) {
    if (lv.status !== 'Approved') continue;
    if (lv.fromDate > yearEnd || lv.toDate < yearStart) continue;
    approvedUsedDays += lv.halfDay ? 0.5 : calcTotalDays(lv.fromDate, lv.toDate);
  }

  return {
    summary: {
      employeeName: userName,
      tasksAssigned: store.tasks.length,
      teamsCount: store.teams.length,
      todayStatus: todayRecord?.checkIn ? 'Checked In' : 'Not Checked In',
    },
    tasks: [...store.tasks],
    projects: [...store.projects],
    leaves: [...store.leaves],
    leaveAllowance: store.leaveAllowance,
    approvedUsedDays,
  };
};

export const getEmployeeAttendanceByDateMock = async (
  dateKey: string,
): Promise<AttendanceRecord | null> => {
  await delay(120);
  return store.attendanceMap[dateKey] ? { ...store.attendanceMap[dateKey] } : null;
};

export const getEmployeeAttendanceRangeMock = async (
  startKey: string,
  endKey: string,
): Promise<Record<string, AttendanceRecord>> => {
  await delay(180);
  const result: Record<string, AttendanceRecord> = {};
  Object.entries(store.attendanceMap).forEach(([key, rec]) => {
    if (key >= startKey && key <= endKey) {
      result[key] = { ...rec, breaks: [...rec.breaks] };
    }
  });
  return result;
};

export const employeeCheckInMock = async (): Promise<AttendanceRecord> => {
  await delay(250);
  const todayKey = getTodayISTKey();
  const existing = store.attendanceMap[todayKey];
  if (existing?.checkIn) {
    throw new Error('Already checked in today');
  }

  const now = new Date();
  const nowIST = getISTDate(now);
  const totalMinutes = nowIST.getHours() * 60 + nowIST.getMinutes();

  const approvedHalfDay = store.leaves.find(
    lv =>
      lv.status === 'Approved' &&
      lv.halfDay &&
      lv.fromDate <= todayKey &&
      lv.toDate >= todayKey,
  );

  let status = 'Present';
  let attendance_status = 'On Time';
  let is_late = false;
  let late_minutes = 0;

  if (approvedHalfDay) {
    status = 'Half Day (Approved)';
    attendance_status = 'Half Day (Approved)';
    const threshold =
      approvedHalfDay.halfDayType === 'first_half' ? 14 * 60 + 30 : 10 * 60;
    if (totalMinutes > threshold) {
      is_late = true;
      late_minutes = totalMinutes - threshold;
    }
  } else {
    const threshold = 10 * 60;
    if (totalMinutes > threshold) {
      is_late = true;
      late_minutes = totalMinutes - threshold;
      status = 'Late';
      attendance_status = 'Late';
    }
  }

  const record: AttendanceRecord = {
    _id: `att-${todayKey}`,
    date: todayKey,
    checkIn: now.toISOString(),
    checkOut: null,
    status,
    attendance_status,
    is_late,
    late_minutes,
    is_early_checkout: false,
    early_checkout_minutes: 0,
    breaks: [],
    total_break_minutes: 0,
    is_on_break: false,
  };

  store.attendanceMap[todayKey] = record;
  return { ...record };
};

export const employeeCheckOutMock = async (): Promise<AttendanceRecord> => {
  await delay(250);
  const todayKey = getTodayISTKey();
  const record = store.attendanceMap[todayKey];
  if (!record || !record.checkIn) {
    throw new Error('Please check in first');
  }

  if (!record.checkOut) {
    const now = new Date();
    const nowIST = getISTDate(now);
    record.checkOut = now.toISOString();

    if (record.is_on_break) {
      record.is_on_break = false;
      const lastBreak = record.breaks[record.breaks.length - 1];
      if (lastBreak && !lastBreak.end) {
        lastBreak.end = now.toISOString();
        const diffMin = Math.round(
          (now.getTime() - new Date(lastBreak.start).getTime()) / 60000,
        );
        record.total_break_minutes = (record.total_break_minutes || 0) + diffMin;
      }
    }

    const isSunday = nowIST.getDay() === 0;
    const isCustomHoliday = store.customHolidays.some(h => h.date === todayKey);
    const isHoliday = isSunday || isCustomHoliday;

    if (isHoliday) {
      record.status = 'Over-time';
      record.attendance_status = 'Over-time';
    } else {
      const approvedHalfDay = store.leaves.find(
        lv =>
          lv.status === 'Approved' &&
          lv.halfDay &&
          lv.fromDate <= todayKey &&
          lv.toDate >= todayKey,
      );
      const totalMinutes = nowIST.getHours() * 60 + nowIST.getMinutes();

      if (approvedHalfDay) {
        record.status = 'Half Day (Approved)';
        record.attendance_status = 'Half Day (Approved)';
        const threshold =
          approvedHalfDay.halfDayType === 'second_half' ? 14 * 60 : 18 * 60 + 30;
        if (totalMinutes < threshold) {
          record.is_early_checkout = true;
          record.early_checkout_minutes = threshold - totalMinutes;
        }
      } else {
        const endOfDayMinutes = 18 * 60 + 30;
        if (totalMinutes < endOfDayMinutes) {
          record.is_early_checkout = true;
          record.early_checkout_minutes = endOfDayMinutes - totalMinutes;
          if (totalMinutes >= 14 * 60 && totalMinutes <= 14 * 60 + 30) {
            record.status = 'Half Day (Unapproved)';
            record.attendance_status = 'Half Day (Unapproved)';
          } else {
            record.status = 'Early Checkout';
            record.attendance_status = 'Early Checkout';
          }
        }
      }
    }
  }

  return { ...record, breaks: [...record.breaks] };
};

export const employeeStartBreakMock = async (): Promise<AttendanceRecord> => {
  await delay(200);
  const todayKey = getTodayISTKey();
  const record = store.attendanceMap[todayKey];
  if (!record || !record.checkIn) {
    throw new Error('Please check in first before taking a break');
  }
  if (record.checkOut) {
    throw new Error('You have already checked out for the day');
  }
  if (record.is_on_break) {
    throw new Error('You are already on break');
  }

  record.is_on_break = true;
  record.breaks.push({ start: new Date().toISOString(), end: null });
  return { ...record, breaks: [...record.breaks] };
};

export const employeeEndBreakMock = async (): Promise<AttendanceRecord> => {
  await delay(200);
  const todayKey = getTodayISTKey();
  const record = store.attendanceMap[todayKey];
  if (!record || !record.is_on_break) {
    throw new Error('You are not on an active break');
  }

  const now = new Date();
  record.is_on_break = false;
  const lastBreak = record.breaks[record.breaks.length - 1];
  if (lastBreak && !lastBreak.end) {
    lastBreak.end = now.toISOString();
    const diffMin = Math.round(
      (now.getTime() - new Date(lastBreak.start).getTime()) / 60000,
    );
    record.total_break_minutes = (record.total_break_minutes || 0) + Math.max(1, diffMin);
  }
  return { ...record, breaks: [...record.breaks] };
};

export const getTodayCelebrationsMock = async (): Promise<CelebrationsResponse> => {
  await delay(180);
  return {
    birthdays: [
      {
        id: 'cel-1',
        name: 'Aarav Mehta',
        email: 'leader@qirotech.com',
        role: 'team_lead',
      },
    ],
    workAnniversaries: [
      {
        id: 'cel-2',
        name: 'Priya Shah',
        email: 'hr@qirotech.com',
        role: 'hr',
      },
    ],
    marriageAnniversaries: [],
  };
};

export const getEmployeeLeavesMock = async () => {
  await delay(220);
  const year = getISTDate().getFullYear();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  let approvedUsedDays = 0;

  for (const lv of store.leaves) {
    if (lv.status !== 'Approved') continue;
    if (lv.fromDate > yearEnd || lv.toDate < yearStart) continue;
    approvedUsedDays += lv.halfDay ? 0.5 : calcTotalDays(lv.fromDate, lv.toDate);
  }

  const paidUsedDays = Math.min(approvedUsedDays, store.leaveAllowance);
  const unpaidUsedDays = Math.max(0, approvedUsedDays - store.leaveAllowance);

  return {
    leaves: [...store.leaves].sort(
      (a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime(),
    ),
    leaveAllowance: store.leaveAllowance,
    approvedUsedDays,
    paidUsedDays,
    unpaidUsedDays,
    salaryPaymentStatus: store.salaryPaymentStatus,
  };
};

export const applyEmployeeLeaveMock = async (payload: {
  fromDate: string;
  toDate: string;
  leaveType: LeaveType;
  reason: string;
  halfDay: boolean;
  halfDayType: HalfDayType | null;
}): Promise<LeaveRecord> => {
  await delay(260);
  if (!payload.reason.trim() || !payload.fromDate || !payload.toDate) {
    throw new Error('reason, fromDate and toDate are required');
  }
  if (!LEAVE_TYPES.includes(payload.leaveType)) {
    throw new Error('Invalid leave type');
  }
  if (payload.toDate < payload.fromDate) {
    throw new Error('toDate cannot be before fromDate');
  }

  const totalDays = payload.halfDay
    ? 0.5
    : calcTotalDays(payload.fromDate, payload.toDate);

  const created: LeaveRecord = {
    _id: `lv-${Date.now()}`,
    leaveType: payload.leaveType,
    reason: payload.reason.trim(),
    fromDate: payload.fromDate,
    toDate: payload.toDate,
    totalDays,
    halfDay: payload.halfDay,
    halfDayType: payload.halfDay ? payload.halfDayType : null,
    status: 'Pending',
    appliedAt: new Date().toISOString(),
  };

  store.leaves.unshift(created);
  return created;
};

export const updateEmployeeLeaveMock = async (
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
  await delay(240);
  const leave = store.leaves.find(item => item._id === id);
  if (!leave) {
    throw new Error('Leave not found');
  }
  if (leave.status !== 'Pending') {
    throw new Error('Only pending leaves can be edited');
  }

  if (payload.reason !== undefined) leave.reason = payload.reason.trim();
  if (payload.leaveType !== undefined) {
    if (!LEAVE_TYPES.includes(payload.leaveType)) {
      throw new Error('Invalid leave type');
    }
    leave.leaveType = payload.leaveType;
  }
  if (payload.fromDate !== undefined) leave.fromDate = payload.fromDate;
  if (payload.toDate !== undefined) leave.toDate = payload.toDate;
  if (payload.halfDay !== undefined) leave.halfDay = payload.halfDay;
  if (payload.halfDayType !== undefined) {
    leave.halfDayType = leave.halfDay ? payload.halfDayType : null;
  }

  if (leave.toDate < leave.fromDate) {
    throw new Error('toDate cannot be before fromDate');
  }

  leave.totalDays = leave.halfDay
    ? 0.5
    : calcTotalDays(leave.fromDate, leave.toDate);

  return { ...leave };
};

export const getEmployeeHolidaysRangeMock = async (
  startYMD: string,
  endYMD: string,
): Promise<HolidayRecord[]> => {
  await delay(160);
  const result: HolidayRecord[] = [];
  const customByDate = new Map<string, HolidayRecord>();

  store.customHolidays.forEach(h => {
    if (h.date >= startYMD && h.date <= endYMD) {
      customByDate.set(h.date, h);
      result.push(h);
    }
  });

  const [sy, sm, sd] = startYMD.split('-').map(Number);
  const [ey, em, ed] = endYMD.split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  while (cursor <= end) {
    if (cursor.getDay() === 0) {
      const key = toYMD(cursor);
      result.push({
        date: key,
        description: 'Weekend Off',
        type: 'WEEKEND',
      });
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  result.sort((a, b) => a.date.localeCompare(b.date));
  return result;
};

export const getNotificationsMock = async (): Promise<EmployeeNotification[]> => {
  await delay(120);
  return [...store.notifications];
};

export const markNotificationReadMock = async (id: string) => {
  store.notifications = store.notifications.map(n =>
    n._id === id ? { ...n, readStatus: true } : n,
  );
};

export const markAllNotificationsReadMock = async () => {
  store.notifications = store.notifications.map(n => ({ ...n, readStatus: true }));
};

// Tasks (GET /api/employee/tasks & PATCH /api/employee/tasks/:taskId/status)
export const getEmployeeTasksMock = async (): Promise<EmployeeTaskSummary[]> => {
  await delay(200);
  return store.tasks.map(t => ({
    ...t,
    project: t.project ? { ...t.project } : undefined,
    assignedBy: t.assignedBy ? { ...t.assignedBy } : undefined,
    attachments: t.attachments ? [...t.attachments] : undefined,
  }));
};

export const updateEmployeeTaskStatusMock = async (
  taskId: string,
  payload: {
    status: TaskStatus;
    completionDescription?: string;
    deployedLink?: string;
  },
): Promise<EmployeeTaskSummary> => {
  await delay(220);
  if (!TASK_STAGES.includes(payload.status)) {
    throw new Error('Invalid status value');
  }
  const task = store.tasks.find(t => t._id === taskId);
  if (!task) {
    throw new Error('Task not found');
  }

  task.status = payload.status;
  if (payload.status === 'Completed') {
    task.completedAt = new Date().toISOString();
    task.completionDescription = payload.completionDescription?.trim() || undefined;
    task.deployedLink = payload.deployedLink?.trim() || undefined;
  } else {
    task.completedAt = undefined;
    task.completionDescription = undefined;
    task.deployedLink = undefined;
  }

  // Keep project task counts in sync with task updates
  if (task.project?._id) {
    const proj = store.projects.find(p => p._id === task.project?._id);
    if (proj) {
      const projTasks = store.tasks.filter(t => t.project?._id === proj._id);
      if (projTasks.length > 0) {
        const doneCount = projTasks.filter(t => t.status === 'Completed').length;
        proj.totalTasks = projTasks.length;
        proj.completedTasks = doneCount;
        proj.completion = Math.round((doneCount / projTasks.length) * 100);
      }
    }
  }

  return { ...task };
};

// Projects (GET /api/employee/projects)
export const getEmployeeProjectsMock = async (): Promise<EmployeeProjectSummary[]> => {
  await delay(220);
  return store.projects.map(p => ({
    ...p,
    members: p.members ? p.members.map(m => ({ ...m })) : [],
  }));
};

// Work Logs (GET/POST/PUT /api/employee/work-logs)
export const getWorkLogAvailabilityMock = async (
  date: string,
): Promise<{ date: string; submittedTimeSlots: string[] }> => {
  await delay(140);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('A valid activity date is required (YYYY-MM-DD)');
  }
  const daily = store.workLogs.find(w => w.date === date);
  const submittedTimeSlots = Array.from(
    new Set((daily?.entries || []).map(e => e.timeSlot)),
  );
  return { date, submittedTimeSlots };
};

export const getWorkLogsMock = async (params: {
  date?: string;
  projectId?: string;
}): Promise<DailyWorkLogRecord[]> => {
  await delay(200);
  const { date, projectId } = params;
  let matching = store.workLogs.map(w => ({
    ...w,
    user: { ...w.user },
    entries: w.entries.map(e => ({
      ...e,
      project: e.project ? { ...e.project } : undefined,
      task: e.task ? { ...e.task } : undefined,
      attachments: e.attachments ? [...e.attachments] : undefined,
    })),
  }));

  if (date && date !== 'all') {
    matching = matching.filter(w => w.date === date);
  }

  if (projectId && projectId !== 'All') {
    matching = matching
      .map(doc => ({
        ...doc,
        entries: doc.entries.filter(e => {
          const directProj = e.project?._id;
          const taskProj =
            typeof e.task?.project === 'string'
              ? e.task.project
              : e.task?.project?._id;
          return directProj === projectId || taskProj === projectId;
        }),
      }))
      .filter(doc => doc.entries.length > 0);
  }

  return matching;
};

export const addWorkLogEntryMock = async (payload: {
  date: string;
  timeSlot: string;
  activity: string;
  projectId?: string;
  taskId?: string;
  linkUrl?: string;
  attachments?: string[];
  status?: WorkLogStatus;
  userName?: string;
}): Promise<DailyWorkLogRecord> => {
  await delay(240);
  const { date, timeSlot, activity, projectId, taskId, linkUrl, attachments, status } = payload;
  if (!timeSlot || !activity.trim()) {
    throw new Error('Time slot and activity are required');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('A valid activity date is required (YYYY-MM-DD)');
  }
  if (!WORK_LOG_TIME_SLOTS.includes(timeSlot as (typeof WORK_LOG_TIME_SLOTS)[number])) {
    throw new Error('Invalid activity time slot');
  }
  if (store.attendanceMap[date]?.checkOut) {
    throw new Error(
      'You have already checked out for this date. Work logs cannot be added after checkout.',
    );
  }

  let daily = store.workLogs.find(w => w.date === date);
  if (!daily) {
    daily = {
      _id: `wl-${date}`,
      user: {
        _id: 'u-emp-01',
        name: payload.userName || 'Sneha Nair',
        role: 'employee',
        position: 'Software Engineer',
        employeeId: 'QT-EMP01',
      },
      date,
      entries: [],
    };
    store.workLogs.unshift(daily);
  }

  if (daily.entries.some(e => e.timeSlot === timeSlot)) {
    throw new Error('This time slot has already been submitted for the selected date.');
  }

  const linkedProject = projectId
    ? store.projects.find(p => p._id === projectId)
    : undefined;
  const linkedTask = taskId
    ? store.tasks.find(t => t._id === taskId)
    : undefined;
  const cleanAttachments = Array.isArray(attachments) ? attachments.filter(Boolean) : [];

  const newEntry: WorkLogEntry = {
    _id: `wle-${Date.now()}`,
    timeSlot,
    activity: activity.trim(),
    project: linkedProject ? { _id: linkedProject._id, name: linkedProject.name } : undefined,
    task: linkedTask
      ? {
          _id: linkedTask._id,
          description: linkedTask.description,
          status: linkedTask.status,
          project: linkedTask.project,
        }
      : undefined,
    linkUrl: linkUrl?.trim() || '',
    attachments: cleanAttachments,
    attachmentUrl: cleanAttachments[0] || '',
    status: status || 'Completed',
    createdAt: new Date().toISOString(),
  };

  daily.entries.push(newEntry);
  return {
    ...daily,
    user: { ...daily.user },
    entries: [...daily.entries],
  };
};

export const updateWorkLogEntryMock = async (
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
): Promise<WorkLogEntry> => {
  await delay(220);
  const daily = store.workLogs.find(
    w => w.user._id === userId && w.entries.some(e => e._id === entryId),
  );
  if (!daily) {
    throw new Error('Activity log entry not found');
  }
  const entry = daily.entries.find(e => e._id === entryId);
  if (!entry) {
    throw new Error('Activity log entry not found');
  }

  if (payload.timeSlot !== undefined) {
    if (!payload.timeSlot.trim()) {
      throw new Error('Time slot is required');
    }
    entry.timeSlot = payload.timeSlot.trim();
  }
  if (payload.activity !== undefined) {
    if (!payload.activity.trim()) {
      throw new Error('Activity description is required');
    }
    entry.activity = payload.activity.trim();
  }
  if (payload.projectId !== undefined) {
    const linkedProject = payload.projectId
      ? store.projects.find(p => p._id === payload.projectId)
      : undefined;
    entry.project = linkedProject
      ? { _id: linkedProject._id, name: linkedProject.name }
      : undefined;
  }
  if (payload.taskId !== undefined) {
    const linkedTask = payload.taskId
      ? store.tasks.find(t => t._id === payload.taskId)
      : undefined;
    entry.task = linkedTask
      ? {
          _id: linkedTask._id,
          description: linkedTask.description,
          status: linkedTask.status,
          project: linkedTask.project,
        }
      : undefined;
  }
  if (payload.linkUrl !== undefined) {
    entry.linkUrl = payload.linkUrl.trim();
  }
  if (payload.status !== undefined) {
    if (!WORK_LOG_STATUSES.includes(payload.status)) {
      throw new Error('Invalid activity status');
    }
    entry.status = payload.status;
  }

  return { ...entry };
};

// Teams (GET /api/employee/teams)
export const getEmployeeTeamsMock = async (): Promise<EmployeeTeam[]> => {
  await delay(200);
  return store.teams.map(team => ({
    ...team,
    leader: team.leader ? { ...team.leader } : undefined,
    members: team.members.map(m => ({ ...m })),
  }));
};

// Contacts (GET /api/employee/contact?query=...)
export const searchEmployeeContactsMock = async (
  query = '',
): Promise<DirectoryEmployee[]> => {
  await delay(180);
  const trimmed = query.trim().toLowerCase();
  const visibleEmployees = store.directoryEmployees.filter(
    emp => emp.role !== 'admin' && emp.role !== 'manager',
  );
  if (!trimmed) {
    return visibleEmployees.map(emp => ({ ...emp }));
  }
  return visibleEmployees
    .filter(emp => {
      const haystack = [
        emp.name,
        emp.email,
        emp.phone,
        emp.department,
        emp.position,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmed);
    })
    .map(emp => ({ ...emp }));
};

export const shouldShowTechnicalReporting = (
  profile?: { role?: string; position?: string; designation?: string } | null,
): boolean => {
  const role = String(profile?.role || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
  const position = String(profile?.position || profile?.designation || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');

  return (
    !['hr', 'team_lead', 'leader'].includes(role) &&
    !['hr', 'ba', 'team_lead'].includes(position)
  );
};

const cloneProfileSnapshot = (
  overrideName?: string,
  overrideEmail?: string,
): EmployeeProfile => {
  const p = store.profile;
  const docs = p.documents ? { ...p.documents } : {};
  (Object.keys(DOCUMENT_LABELS) as EmployeeDocumentKey[]).forEach(k => {
    if (docs[k]) {
      docs[k] = { ...docs[k] };
    }
  });
  return {
    ...p,
    name: overrideName || p.name,
    email: overrideEmail || p.email,
    reportingManager: p.reportingManager ? { ...p.reportingManager } : undefined,
    technicalReporting: p.technicalReporting
      ? { ...p.technicalReporting }
      : undefined,
    administrativeReporting: p.administrativeReporting
      ? { ...p.administrativeReporting }
      : undefined,
    documents: docs,
  };
};

// Profile & Documents (GET /api/employee/profile & PUT /api/employee/profile)
export const getEmployeeProfileMock = async (
  overrideName?: string,
  overrideEmail?: string,
): Promise<EmployeeProfile> => {
  await delay(200);
  return cloneProfileSnapshot(overrideName, overrideEmail);
};

export const updateEmployeeProfileMock = async (payload: {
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
  uploadedDocuments?: Partial<Record<EmployeeDocumentKey, { name: string }>>;
}): Promise<EmployeeProfile> => {
  await delay(260);
  const p = store.profile;
  const currentDocs = p.documents || {};

  // Replicate employeeController.js protection on verified documents
  if (payload.uploadedDocuments) {
    const verifiedConflicts: string[] = [];
    (Object.keys(payload.uploadedDocuments) as EmployeeDocumentKey[]).forEach(
      key => {
        if (payload.uploadedDocuments?.[key] && currentDocs[key]?.verified) {
          verifiedConflicts.push(key);
        }
      },
    );
    if (verifiedConflicts.length > 0) {
      throw new Error(
        `Cannot update verified document(s): ${verifiedConflicts.join(', ')}. Please contact admin to unverify the document(s) before updating.`,
      );
    }
  }

  if (payload.phone !== undefined) p.phone = payload.phone.trim();
  if (payload.address !== undefined) p.address = payload.address.trim();
  if (payload.bankName !== undefined) {
    p.bankName = payload.bankName.trim();
    currentDocs.bankName = p.bankName;
  }
  if (payload.bankIFSC !== undefined) {
    p.bankIFSC = payload.bankIFSC.trim().toUpperCase();
    currentDocs.bankIFSC = p.bankIFSC;
  }
  if (payload.bankAccountNumber !== undefined) {
    p.bankAccount = payload.bankAccountNumber.trim();
    currentDocs.bankAccountNumber = p.bankAccount;
  }
  if (payload.panNumber !== undefined) {
    p.panNumber = payload.panNumber.trim().toUpperCase();
    currentDocs.panNumber = p.panNumber;
  }
  if (payload.pfNumber !== undefined) p.pfNumber = payload.pfNumber.trim();
  if (payload.uanNumber !== undefined) p.uanNumber = payload.uanNumber.trim();

  if (payload.isMarried !== undefined) {
    p.isMarried = payload.isMarried;
    if (!payload.isMarried) {
      p.marriageAnniversary = null;
    }
  }
  if (payload.marriageAnniversary !== undefined) {
    p.marriageAnniversary = payload.marriageAnniversary || null;
  }

  if (payload.uploadedDocuments) {
    (Object.keys(payload.uploadedDocuments) as EmployeeDocumentKey[]).forEach(
      key => {
        const file = payload.uploadedDocuments?.[key];
        if (!file) return;
        currentDocs[key] = {
          path: `https://cdn.qirotec.com/docs/${file.name}`,
          verified: false,
          uploadedAt: new Date().toISOString(),
          rejectionReason: '',
        };
      },
    );
  }

  p.documents = currentDocs;
  const docKeys = Object.keys(DOCUMENT_LABELS) as EmployeeDocumentKey[];
  p.profileVerified = docKeys.every(
    key => !currentDocs[key]?.path || Boolean(currentDocs[key]?.verified),
  );

  return cloneProfileSnapshot();
};

// Employee Salary History & Read-only Payslips (mirrored from Salary.js + salarySlipGenerator.js)
export const getEmployeeSalariesMock = async (
  overrideName?: string,
  overrideEmail?: string,
): Promise<{
  profile: EmployeeProfile;
  salaries: EmployeeSalaryRecord[];
}> => {
  await delay(200);
  const profile = cloneProfileSnapshot(overrideName, overrideEmail);
  return {
    profile,
    salaries: store.salaryHistory.map(sal => ({
      ...sal,
      payslip: { ...sal.payslip },
    })),
  };
};

const EMPLOYEE_ISSUE_RECIPIENTS: IssueRecipient[] = [
  { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead', position: 'Team Lead' },
  { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead', position: 'Tech Lead' },
  { _id: 'u-hr-01', name: 'Priya Shah', role: 'hr', position: 'HR Manager' },
  { _id: 'u-admin-01', name: 'Vikram Rao', role: 'admin', position: 'Admin' },
];

// Issues & Blockers (mock state aligned with website IssuesPage.jsx)
export const getEmployeeIssueRecipientsMock = async (): Promise<IssueRecipient[]> => {
  await delay(60);
  return EMPLOYEE_ISSUE_RECIPIENTS.map(r => ({ ...r }));
};

export const getEmployeeIssuesMock = async (): Promise<EmployeeIssueRecord[]> => {
  await delay(180);
  return store.issues.map(issue => ({
    ...issue,
    assignedTo: issue.assignedTo ? { ...issue.assignedTo } : undefined,
    raisedBy: issue.raisedBy ? { ...issue.raisedBy } : undefined,
    project: issue.project ? { ...issue.project } : undefined,
    task: issue.task ? { ...issue.task } : undefined,
    attachments: issue.attachments ? issue.attachments.map(a => ({ ...a })) : [],
    comments: issue.comments ? issue.comments.map(c => ({ ...c, author: { ...c.author } })) : [],
  }));
};

export const raiseEmployeeIssueMock = async (payload: {
  title: string;
  description: string;
  assignedToId?: string;
  category?: IssueCategory;
  priority?: IssuePriority;
  projectId?: string;
  taskId?: string;
  attachments?: IssueAttachment[];
}): Promise<EmployeeIssueRecord> => {
  await delay(220);
  if (!payload.title.trim() || !payload.description.trim()) {
    throw new Error('Issue title and description are required.');
  }
  const recipient = payload.assignedToId
    ? EMPLOYEE_ISSUE_RECIPIENTS.find(r => r._id === payload.assignedToId)
    : undefined;
  const linkedProject = payload.projectId
    ? store.projects.find(p => p._id === payload.projectId)
    : undefined;
  const linkedTask = payload.taskId
    ? store.tasks.find(t => t._id === payload.taskId)
    : undefined;

  const created: EmployeeIssueRecord = {
    _id: `iss-${Date.now()}`,
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category || 'Bug / Error',
    priority: payload.priority || 'Medium',
    status: 'Open',
    raisedBy: { _id: 'u-emp-01', name: 'Om Ganesh Bite', role: 'employee' },
    assignedTo: recipient ? { ...recipient } : undefined,
    project: linkedProject
      ? { _id: linkedProject._id, name: linkedProject.name }
      : undefined,
    task: linkedTask
      ? { _id: linkedTask._id, description: linkedTask.description }
      : undefined,
    attachments: payload.attachments ? payload.attachments.map(a => ({ ...a })) : [],
    comments: [],
    createdAt: new Date().toISOString(),
  };

  store.issues.unshift(created);
  return { ...created };
};

export const updateEmployeeIssueMock = async (
  issueId: string,
  payload: {
    status?: IssueStatus;
    comment?: string;
    authorName?: string;
  },
): Promise<EmployeeIssueRecord> => {
  await delay(140);
  const idx = store.issues.findIndex(i => i._id === issueId);
  if (idx === -1) throw new Error('Issue not found');
  const existing = store.issues[idx];
  const nextComments = [...(existing.comments || [])];
  if (payload.comment && payload.comment.trim()) {
    nextComments.push({
      _id: `ic-${Date.now()}`,
      author: { _id: 'u-emp-01', name: payload.authorName || 'Om Ganesh Bite', role: 'employee' },
      message: payload.comment.trim(),
      createdAt: new Date().toISOString(),
    });
  }
  const updated: EmployeeIssueRecord = {
    ...existing,
    status: payload.status || existing.status,
    comments: nextComments,
  };
  store.issues[idx] = updated;
  return {
    ...updated,
    comments: updated.comments?.map(c => ({ ...c, author: { ...c.author } })),
  };
};
