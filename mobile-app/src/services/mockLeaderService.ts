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
  DirectoryEmployee,
  EmployeeDocumentKey,
  EmployeeIssueRecord,
  EmployeeNotification,
  EmployeeProfile,
  HalfDayType,
  HolidayRecord,
  IssueAttachment,
  IssueCategory,
  IssuePriority,
  IssueRecipient,
  IssueStatus,
  LeaveRecord,
  LeaveStatus,
  LeaveType,
  TaskAttachment,
  TaskStatus,
  WORK_LOG_STATUSES,
  WorkLogEntry,
  WorkLogStatus,
} from './mockEmployeeService';

export type LeaderAnalyticsPeriod = 'daily' | 'weekly' | 'monthly' | 'all';
export type TeamLeavePeriodFilter = 'current' | 'upcoming' | 'approved' | 'all';
export type TeamAttendanceStatus = 'Present' | 'Late' | 'Leave' | 'Absent' | 'Holiday';

export interface LeaderProjectDetailItem {
  _id: string;
  name: string;
  assignedEmployees: string[];
  startDate: string;
  expectedCompletionDate: string;
  status: 'Completed' | 'Ongoing';
}

export interface LeaderTaskSummary {
  _id: string;
  description: string;
  project?: { _id: string; name: string };
  assignedTo?: { _id: string; name: string; email?: string; position?: string };
  status: 'Pending' | 'R&D' | 'Development' | 'Under Testing' | 'In Progress' | 'Completed';
  assignedAt: string;
  deadline?: string;
}

export interface LeaderPositionCount {
  name: string;
  count: number;
}

export interface LeaderDashboardSummary {
  teamMembers: number;
  tasksAssigned: number;
  scheduledInterviewCount: number;
  recentTasks: LeaderTaskSummary[];
}

export interface LeaderAnalyticsData {
  period: LeaderAnalyticsPeriod;
  projects: {
    total: number;
    completed: number;
    ongoing: number;
    details: LeaderProjectDetailItem[];
  };
  attendance: { name: 'Present' | 'Absent' | 'Late' | 'Leave'; count: number }[];
  positions: LeaderPositionCount[];
}

export interface TeamMemberAttendanceItem {
  _id: string;
  employeeId: string;
  name: string;
  email: string;
  department: string;
  position: string;
  status: 'Present' | 'Late' | 'Leave' | 'Absent';
  checkIn: string | null;
  checkOut: string | null;
  total_working_minutes: number;
  isOnHoliday: boolean;
  holidayName?: string;
  remarks?: string;
}

export interface TeamAttendanceResponse {
  date: string;
  isOnHoliday: boolean;
  holidayName?: string;
  summary: {
    total: number;
    presentCount: number;
    lateCount: number;
    leaveCount: number;
    absentCount: number;
    holidayCount: number;
  };
  employees: TeamMemberAttendanceItem[];
}

export interface TeamLeaveItem {
  _id: string;
  employee: {
    _id: string;
    name: string;
    employeeId: string;
    department: string;
    position: string;
  };
  leaveType: LeaveType;
  fromDate: string;
  toDate: string;
  totalDays: number;
  halfDay: boolean;
  halfDayType: HalfDayType | null;
  reason: string;
  status: LeaveStatus;
  appliedAt: string;
}

export interface LeaderMyLeavesResponse {
  leaves: LeaveRecord[];
  leaveAllowance: number;
  remainingPaidLeaves: number;
  approvedUsedDays: number;
  unpaidUsedDays: number;
}

export interface LeaderEmployeeOption {
  _id: string;
  name: string;
  email: string;
  employeeId: string;
  position: string;
  department: string;
  isOnHoliday?: boolean;
}

export interface LeaderTeamItem {
  _id: string;
  name: string;
  leader: { _id: string; name: string };
  members: LeaderEmployeeOption[];
}

export const LEADER_PROJECT_STATUSES = [
  'To Do',
  'In Progress',
  'On Hold',
  'Completed',
  'Cancelled',
] as const;

export const ALL_PROJECT_FORM_STATUSES = [
  'To Do',
  'Planning',
  'In Progress',
  'Completed',
  'On Hold',
  'Cancelled',
] as const;

export type LeaderProjectStatus = (typeof ALL_PROJECT_FORM_STATUSES)[number];

export interface LeaderProjectItem {
  _id: string;
  name: string;
  description: string;
  startDate: string | null;
  endDate: string | null;
  status: LeaderProjectStatus;
  completion: number;
  assignedTeams: { _id: string; name: string }[];
  totalTasks?: number;
  completedTasks?: number;
}

export const LEADER_TASK_STAGES = [
  'Pending',
  'R&D',
  'Development',
  'Under Testing',
  'In Progress',
  'Completed',
] as const;

export interface LeaderAssignedTaskItem {
  _id: string;
  description: string;
  project?: { _id: string; name: string };
  assignedTo: { _id: string; name: string; email?: string };
  status: TaskStatus;
  assignedAt: string;
  deadline?: string;
  completionDescription?: string;
  deployedLink?: string;
  referenceUrl?: string;
  attachments?: TaskAttachment[];
}

export const LEADER_WORK_LOG_SLOTS = [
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

export const LEADER_WORK_LOG_STATUSES = WORK_LOG_STATUSES;

export interface LeaderWorkLogRecord {
  _id: string;
  date: string;
  user: {
    _id: string;
    name: string;
    role: string;
    position?: string;
    employeeId?: string;
  };
  entries: WorkLogEntry[];
}

export interface LeaderDirectoryEmployee extends DirectoryEmployee {
  address?: string;
}

export const VACANCY_EMPLOYMENT_TYPES = [
  'Full-Time',
  'Part-Time',
  'Contract',
  'Internship',
] as const;

export const VACANCY_PRIORITY_LEVELS = [
  'Low',
  'Medium',
  'High',
  'Urgent',
] as const;

export const VACANCY_STATUSES = ['Active', 'Inactive', 'Closed'] as const;

export type VacancyEmploymentType = (typeof VACANCY_EMPLOYMENT_TYPES)[number];
export type VacancyPriorityLevel = (typeof VACANCY_PRIORITY_LEVELS)[number];
export type VacancyStatus = (typeof VACANCY_STATUSES)[number];

export interface LeaderVacancyItem {
  _id: string;
  jobRole: string;
  department: string;
  positionTitle: string;
  requiredSkills: string;
  experienceRequired: string;
  employmentType: VacancyEmploymentType;
  numberOfEmployeesRequired: number;
  hiredEmployeesCount: number;
  priorityLevel: VacancyPriorityLevel;
  salaryRange: string;
  jobDescription: string;
  lastDateToApply: string;
  status: VacancyStatus;
}

export const INTERVIEW_DECISIONS = ['Selected', 'Rejected', 'On Hold'] as const;
export type InterviewDecisionValue = (typeof INTERVIEW_DECISIONS)[number];
export type InterviewStatusValue = 'Scheduled' | 'Completed' | 'Cancelled';

export interface LeaderAssignedInterviewItem {
  _id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  interviewRound: string;
  interviewScheduledDate: string;
  interviewScheduledTime: string;
  interviewScheduledBy: { _id: string; name: string };
  interviewStatus: InterviewStatusValue;
  resumeUrl?: string;
  interviewers: { _id: string; name: string; role?: string; position?: string }[];
  myDecision?: InterviewDecisionValue;
  myNotes?: string;
}

const delay = (ms = 80) => new Promise<void>(resolve => setTimeout(() => resolve(), ms));

const getRecentDates = () => {
  const ist = getISTDate();
  const y = ist.getFullYear();
  const m = ist.getMonth();
  const today = ist.getDate();

  const buildDay = (dayNum: number) => `${y}-${pad2(m + 1)}-${pad2(dayNum)}`;
  const todayKey = getTodayISTKey();
  const yesterday = new Date(ist);
  yesterday.setDate(ist.getDate() - 1);
  const tomorrow = new Date(ist);
  tomorrow.setDate(ist.getDate() + 1);
  const nextWeek = new Date(ist);
  nextWeek.setDate(ist.getDate() + 5);
  const lastWeek = new Date(ist);
  lastWeek.setDate(ist.getDate() - 6);

  return {
    y,
    m,
    today,
    todayKey,
    yesterdayKey: toYMD(yesterday),
    tomorrowKey: toYMD(tomorrow),
    nextWeekKey: toYMD(nextWeek),
    lastWeekKey: toYMD(lastWeek),
    buildDay,
  };
};

const createInitialLeaderAttendance = (): Record<string, AttendanceRecord> => {
  const { y, m, today } = getRecentDates();
  const map: Record<string, AttendanceRecord> = {};

  for (let d = 1; d < today; d += 1) {
    const dt = new Date(y, m, d);
    const dayOfWeek = dt.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) continue;
    const key = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    const isLate = d % 5 === 0;
    const checkInHour = isLate ? 10 : 9;
    const checkInMin = isLate ? 12 : 42;
    const checkInIso = new Date(y, m, d, checkInHour, checkInMin, 0).toISOString();
    const checkOutIso = new Date(y, m, d, 19, 10, 0).toISOString();

    const breaks: BreakSession[] = [
      {
        start: new Date(y, m, d, 13, 30, 0).toISOString(),
        end: new Date(y, m, d, 14, 0, 0).toISOString(),
      },
    ];

    map[key] = {
      _id: `ldr-att-${key}`,
      date: key,
      checkIn: checkInIso,
      checkOut: checkOutIso,
      status: 'Present',
      attendance_status: isLate ? 'Late' : 'Present',
      is_late: isLate,
      late_minutes: isLate ? 12 : 0,
      is_early_checkout: false,
      early_checkout_minutes: 0,
      breaks,
      total_break_minutes: 30,
      is_on_break: false,
    };
  }

  return map;
};

const createInitialLeaderLeaves = (): LeaveRecord[] => {
  const { y, todayKey, tomorrowKey } = getRecentDates();
  return [
    {
      _id: 'ldr-leave-1',
      leaveType: 'Other',
      reason: 'Family medical checkup appointment in Pune.',
      fromDate: `${y}-02-12`,
      toDate: `${y}-02-12`,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      status: 'Approved',
      approvalRemarks: 'Approved by HR Manager',
      appliedAt: `${y}-02-09T09:15:00.000Z`,
    },
    {
      _id: 'ldr-leave-2',
      leaveType: 'Other',
      reason: 'Personal errand during second half.',
      fromDate: tomorrowKey > todayKey ? tomorrowKey : todayKey,
      toDate: tomorrowKey > todayKey ? tomorrowKey : todayKey,
      totalDays: 0.5,
      halfDay: true,
      halfDayType: 'second_half',
      status: 'Pending',
      appliedAt: new Date().toISOString(),
    },
  ];
};

const createInitialTeamLeaves = (): TeamLeaveItem[] => {
  const { todayKey, tomorrowKey, nextWeekKey, lastWeekKey, y } = getRecentDates();
  return [
    {
      _id: 'team-leave-1',
      employee: {
        _id: 'emp-101',
        name: 'Om Ganesh Bite',
        employeeId: 'EMP-1024',
        department: 'Technical',
        position: 'React Native Developer',
      },
      leaveType: 'Casual',
      fromDate: todayKey,
      toDate: todayKey,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      reason: 'Attending cousin graduation ceremony out of station.',
      status: 'Approved',
      appliedAt: `${y}-12-16T08:30:00.000Z`,
    },
    {
      _id: 'team-leave-2',
      employee: {
        _id: 'emp-102',
        name: 'Priya Nair',
        employeeId: 'EMP-1031',
        department: 'Technical',
        position: 'UI/UX Designer',
      },
      leaveType: 'Sick',
      fromDate: todayKey,
      toDate: tomorrowKey,
      totalDays: 2,
      halfDay: false,
      halfDayType: null,
      reason: 'Viral fever and advised 2 days rest.',
      status: 'Pending',
      appliedAt: new Date().toISOString(),
    },
    {
      _id: 'team-leave-3',
      employee: {
        _id: 'emp-103',
        name: 'Rohan Kulkarni',
        employeeId: 'EMP-1018',
        department: 'Technical',
        position: 'Backend Developer',
      },
      leaveType: 'Earned',
      fromDate: nextWeekKey,
      toDate: nextWeekKey,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      reason: 'Planned annual family travel.',
      status: 'Approved',
      appliedAt: new Date().toISOString(),
    },
    {
      _id: 'team-leave-4',
      employee: {
        _id: 'emp-104',
        name: 'Sneha Deshmukh',
        employeeId: 'EMP-1042',
        department: 'Technical',
        position: 'QA Engineer',
      },
      leaveType: 'Casual',
      fromDate: tomorrowKey,
      toDate: tomorrowKey,
      totalDays: 0.5,
      halfDay: true,
      halfDayType: 'first_half',
      reason: 'Passport renewal slot at 10:30 AM.',
      status: 'Pending',
      appliedAt: new Date().toISOString(),
    },
    {
      _id: 'team-leave-5',
      employee: {
        _id: 'emp-105',
        name: 'Karan Joshi',
        employeeId: 'EMP-1050',
        department: 'Sales',
        position: 'Business Analyst',
      },
      leaveType: 'Casual',
      fromDate: lastWeekKey,
      toDate: lastWeekKey,
      totalDays: 1,
      halfDay: false,
      halfDayType: null,
      reason: 'Bank documentation work.',
      status: 'Rejected',
      appliedAt: `${lastWeekKey}T07:00:00.000Z`,
    },
  ];
};

const createInitialTeamAttendance = (): TeamMemberAttendanceItem[] => {
  const ist = getISTDate();
  const y = ist.getFullYear();
  const m = ist.getMonth();
  const d = ist.getDate();

  return [
    {
      _id: 'emp-101',
      employeeId: 'EMP-1024',
      name: 'Om Ganesh Bite',
      email: 'ombite121@gmail.com',
      department: 'Technical',
      position: 'React Native Developer',
      status: 'Leave',
      checkIn: null,
      checkOut: null,
      total_working_minutes: 0,
      isOnHoliday: false,
      remarks: 'Approved Casual Leave',
    },
    {
      _id: 'emp-102',
      employeeId: 'EMP-1031',
      name: 'Priya Nair',
      email: 'priya.nair@qirotech.com',
      department: 'Technical',
      position: 'UI/UX Designer',
      status: 'Absent',
      checkIn: null,
      checkOut: null,
      total_working_minutes: 0,
      isOnHoliday: false,
      remarks: 'Sick leave pending HR review',
    },
    {
      _id: 'emp-103',
      employeeId: 'EMP-1018',
      name: 'Rohan Kulkarni',
      email: 'rohan.k@qirotech.com',
      department: 'Technical',
      position: 'Backend Developer',
      status: 'Present',
      checkIn: new Date(y, m, d, 9, 40, 0).toISOString(),
      checkOut: null,
      total_working_minutes: 310,
      isOnHoliday: false,
    },
    {
      _id: 'emp-104',
      employeeId: 'EMP-1042',
      name: 'Sneha Deshmukh',
      email: 'sneha.d@qirotech.com',
      department: 'Technical',
      position: 'QA Engineer',
      status: 'Late',
      checkIn: new Date(y, m, d, 10, 18, 0).toISOString(),
      checkOut: null,
      total_working_minutes: 272,
      isOnHoliday: false,
      remarks: 'Checked in 18 mins past 10:00 AM',
    },
    {
      _id: 'emp-105',
      employeeId: 'EMP-1050',
      name: 'Karan Joshi',
      email: 'karan.j@qirotech.com',
      department: 'Sales',
      position: 'Business Analyst',
      status: 'Present',
      checkIn: new Date(y, m, d, 9, 48, 0).toISOString(),
      checkOut: null,
      total_working_minutes: 302,
      isOnHoliday: false,
    },
    {
      _id: 'emp-106',
      employeeId: 'EMP-1058',
      name: 'Ananya Verma',
      email: 'ananya.v@qirotech.com',
      department: 'Technical',
      position: 'Frontend Developer',
      status: 'Late',
      checkIn: new Date(y, m, d, 10, 11, 0).toISOString(),
      checkOut: null,
      total_working_minutes: 279,
      isOnHoliday: false,
      remarks: 'Checked in 11 mins past 10:00 AM',
    },
    {
      _id: 'emp-107',
      employeeId: 'EMP-1063',
      name: 'Vikram Patil',
      email: 'vikram.p@qirotech.com',
      department: 'Technical',
      position: 'React Native Developer',
      status: 'Present',
      checkIn: new Date(y, m, d, 9, 36, 0).toISOString(),
      checkOut: null,
      total_working_minutes: 314,
      isOnHoliday: false,
    },
    {
      _id: 'emp-108',
      employeeId: 'EMP-1071',
      name: 'Meera Iyer',
      email: 'meera.i@qirotech.com',
      department: 'Technical',
      position: 'Backend Developer',
      status: 'Present',
      checkIn: new Date(y, m, d, 9, 52, 0).toISOString(),
      checkOut: null,
      total_working_minutes: 298,
      isOnHoliday: false,
    },
  ];
};

const createInitialLeaderNotifications = (): EmployeeNotification[] => [
  {
    _id: 'ldr-notif-1',
    message: 'Priya Nair applied for Sick leave covering today and tomorrow.',
    readStatus: false,
    timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
  {
    _id: 'ldr-notif-2',
    message: 'Sneha Deshmukh checked in at 10:18 AM (attendance marked Late).',
    readStatus: false,
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    _id: 'ldr-notif-3',
    message: 'Rohan Kulkarni moved Sprint API task to Under Testing.',
    readStatus: true,
    timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
  },
];

const createInitialEmployeesCatalog = (): LeaderEmployeeOption[] => [
  {
    _id: 'emp-101',
    name: 'Om Ganesh Bite',
    email: 'ombite121@gmail.com',
    employeeId: 'EMP-1024',
    position: 'React Native Developer',
    department: 'Technical',
  },
  {
    _id: 'emp-102',
    name: 'Priya Nair',
    email: 'priya.nair@qirotech.com',
    employeeId: 'EMP-1031',
    position: 'UI/UX Designer',
    department: 'Technical',
  },
  {
    _id: 'emp-103',
    name: 'Rohan Kulkarni',
    email: 'rohan.k@qirotech.com',
    employeeId: 'EMP-1018',
    position: 'Backend Developer',
    department: 'Technical',
  },
  {
    _id: 'emp-104',
    name: 'Sneha Deshmukh',
    email: 'sneha.d@qirotech.com',
    employeeId: 'EMP-1042',
    position: 'QA Engineer',
    department: 'Technical',
  },
  {
    _id: 'emp-105',
    name: 'Karan Joshi',
    email: 'karan.j@qirotech.com',
    employeeId: 'EMP-1050',
    position: 'Business Analyst',
    department: 'Sales',
  },
  {
    _id: 'emp-106',
    name: 'Ananya Verma',
    email: 'ananya.v@qirotech.com',
    employeeId: 'EMP-1058',
    position: 'Frontend Developer',
    department: 'Technical',
  },
  {
    _id: 'emp-107',
    name: 'Vikram Patil',
    email: 'vikram.p@qirotech.com',
    employeeId: 'EMP-1063',
    position: 'React Native Developer',
    department: 'Technical',
  },
  {
    _id: 'emp-108',
    name: 'Meera Iyer',
    email: 'meera.i@qirotech.com',
    employeeId: 'EMP-1071',
    position: 'Backend Developer',
    department: 'Technical',
  },
];

const createInitialTeams = (employees: LeaderEmployeeOption[]): LeaderTeamItem[] => {
  const byId = new Map(employees.map(e => [e._id, e]));
  const pick = (ids: string[]) =>
    ids.map(id => byId.get(id)).filter((e): e is LeaderEmployeeOption => Boolean(e));

  return [
    {
      _id: 'team-1',
      name: 'Core Mobile Squad',
      leader: { _id: 'u-leader-01', name: 'Aarav Mehta' },
      members: pick(['emp-101', 'emp-102', 'emp-104', 'emp-107']),
    },
    {
      _id: 'team-2',
      name: 'Platform Backend & QA',
      leader: { _id: 'u-leader-01', name: 'Aarav Mehta' },
      members: pick(['emp-103', 'emp-105', 'emp-106', 'emp-108']),
    },
    {
      _id: 'team-3',
      name: 'Growth & Sales Pod',
      leader: { _id: 'u-leader-02', name: 'Neha Deshmukh' },
      members: pick(['emp-105', 'emp-108']),
    },
  ];
};

const createInitialProjects = (): LeaderProjectItem[] => {
  const { y } = getRecentDates();
  return [
    {
      _id: 'ldr-proj-1',
      name: 'Qirotec HRMS Mobile App',
      description: 'Cross-platform React Native HRMS mobile application mirroring role workflows.',
      startDate: `${y}-10-01`,
      endDate: `${y}-12-30`,
      status: 'In Progress',
      completion: 68,
      assignedTeams: [{ _id: 'team-1', name: 'Core Mobile Squad' }],
      totalTasks: 8,
      completedTasks: 5,
    },
    {
      _id: 'ldr-proj-2',
      name: 'Payroll Compliance Engine',
      description: 'PF, PT, TDS slab automation & monthly payslip PDF service.',
      startDate: `${y}-11-05`,
      endDate: `${y}-12-28`,
      status: 'In Progress',
      completion: 45,
      assignedTeams: [{ _id: 'team-2', name: 'Platform Backend & QA' }],
      totalTasks: 4,
      completedTasks: 2,
    },
    {
      _id: 'ldr-proj-3',
      name: 'Employee Self-Service Portal',
      description: 'Document verification workflow, leave balance calculator & directory.',
      startDate: `${y}-08-12`,
      endDate: `${y}-11-18`,
      status: 'Completed',
      completion: 100,
      assignedTeams: [
        { _id: 'team-1', name: 'Core Mobile Squad' },
        { _id: 'team-2', name: 'Platform Backend & QA' },
      ],
      totalTasks: 6,
      completedTasks: 6,
    },
    {
      _id: 'ldr-proj-4',
      name: 'Candidate Pipeline Tracker',
      description: 'Hiring vacancies & interview decision scorecard module.',
      startDate: `${y}-07-01`,
      endDate: `${y}-10-25`,
      status: 'Completed',
      completion: 100,
      assignedTeams: [{ _id: 'team-2', name: 'Platform Backend & QA' }],
      totalTasks: 5,
      completedTasks: 5,
    },
    {
      _id: 'ldr-proj-5',
      name: 'FCM Push Notification Gateway',
      description: 'Real-time Firebase notifications paired with Socket.IO inbox history.',
      startDate: `${y}-12-10`,
      endDate: `${y + 1}-01-15`,
      status: 'To Do',
      completion: 10,
      assignedTeams: [{ _id: 'team-1', name: 'Core Mobile Squad' }],
      totalTasks: 3,
      completedTasks: 0,
    },
    {
      _id: 'ldr-proj-6',
      name: 'Enterprise CRM Rollout',
      description: 'B2B sales pipeline analytics & lead scoring platform.',
      startDate: `${y}-11-15`,
      endDate: `${y + 1}-02-28`,
      status: 'Planning',
      completion: 20,
      assignedTeams: [{ _id: 'team-3', name: 'Growth & Sales Pod' }],
      totalTasks: 4,
      completedTasks: 1,
    },
  ];
};

const createInitialTasks = (): LeaderAssignedTaskItem[] => {
  const { y } = getRecentDates();
  return [
    {
      _id: 'ldr-task-1',
      description: 'Implement Leader Leave Read-Only Roster & Period Filters',
      project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
      assignedTo: { _id: 'emp-101', name: 'Om Ganesh Bite', email: 'ombite121@gmail.com' },
      status: 'In Progress',
      assignedAt: `${y}-12-18T09:00:00.000Z`,
      deadline: `${y}-12-24T18:00:00.000Z`,
      referenceUrl: 'https://github.com/qirotech/hrms-mobile/pull/42',
    },
    {
      _id: 'ldr-task-2',
      description: 'Validate Payslip Tax Slab Rounding Logic',
      project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
      assignedTo: { _id: 'emp-103', name: 'Rohan Kulkarni', email: 'rohan.k@qirotech.com' },
      status: 'Under Testing',
      assignedAt: `${y}-12-17T11:30:00.000Z`,
      deadline: `${y}-12-23T18:00:00.000Z`,
      attachments: [{ url: 'https://example.com/tax-spec.pdf', name: 'Tax_Slab_Spec.pdf' }],
    },
    {
      _id: 'ldr-task-3',
      description: 'Audit Dark/Contrast Badges on Attendance Calendar',
      project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
      assignedTo: { _id: 'emp-102', name: 'Priya Nair', email: 'priya.nair@qirotech.com' },
      status: 'Pending',
      assignedAt: `${y}-12-16T14:15:00.000Z`,
      deadline: `${y}-12-26T17:00:00.000Z`,
    },
    {
      _id: 'ldr-task-4',
      description: 'Regression Suite for Employee Document Uploads',
      project: { _id: 'ldr-proj-3', name: 'Employee Self-Service Portal' },
      assignedTo: { _id: 'emp-104', name: 'Sneha Deshmukh', email: 'sneha.d@qirotech.com' },
      status: 'Completed',
      assignedAt: `${y}-12-14T10:00:00.000Z`,
      deadline: `${y}-12-19T19:00:00.000Z`,
      completionDescription: 'All 24 test scenarios verified with ImageKit uploads.',
      deployedLink: 'https://staging-hrms.qirotec.com/documents',
    },
    {
      _id: 'ldr-task-5',
      description: 'Optimize Dashboard Attendance Analytics Query',
      project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
      assignedTo: { _id: 'emp-106', name: 'Ananya Verma', email: 'ananya.v@qirotech.com' },
      status: 'Development',
      assignedAt: `${y}-12-12T08:45:00.000Z`,
      deadline: `${y}-12-27T18:00:00.000Z`,
    },
  ];
};

const createInitialWorkLogs = (): LeaderWorkLogRecord[] => {
  const { todayKey, yesterdayKey } = getRecentDates();
  return [
    {
      _id: 'wlog-ldr-today',
      date: todayKey,
      user: {
        _id: 'u-leader-01',
        name: 'Aarav Mehta',
        role: 'team_lead',
        position: 'Team Lead',
        employeeId: 'LDR-004',
      },
      entries: [
        {
          _id: 'wl-entry-1',
          timeSlot: '09:30 AM - 10:30 AM',
          activity: 'Conducted sprint standup & reviewed mobile attendance PRs.',
          project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'wlog-emp-103-today',
      date: todayKey,
      user: {
        _id: 'emp-103',
        name: 'Rohan Kulkarni',
        role: 'employee',
        position: 'Backend Developer',
        employeeId: 'EMP-1018',
      },
      entries: [
        {
          _id: 'wl-entry-2',
          timeSlot: '10:30 AM - 11:30 AM',
          activity: 'Fixed rounding edge cases on monthly LOP calculation endpoint.',
          project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
          task: {
            _id: 'ldr-task-2',
            description: 'Validate Payslip Tax Slab Rounding Logic',
          },
          linkUrl: 'https://github.com/qirotech/hrms-api/commit/9821f',
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
        {
          _id: 'wl-entry-3',
          timeSlot: '11:00 AM - 12:00 PM',
          activity: 'Writing unit tests for TDS deduction calculator.',
          project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
          status: 'In Progress',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'wlog-emp-101-today',
      date: todayKey,
      user: {
        _id: 'emp-101',
        name: 'Om Ganesh Bite',
        role: 'employee',
        position: 'React Native Developer',
        employeeId: 'EMP-1024',
      },
      entries: [
        {
          _id: 'wl-entry-4',
          timeSlot: '10:00 AM - 11:00 AM',
          activity: 'Built Leave filter bar & DatePicker integration.',
          project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
          task: {
            _id: 'ldr-task-1',
            description: 'Implement Leader Leave Read-Only Roster & Period Filters',
          },
          attachments: ['https://example.com/leave-filter-ui.png'],
          status: 'Completed',
          createdAt: new Date().toISOString(),
        },
      ],
    },
    {
      _id: 'wlog-emp-104-yest',
      date: yesterdayKey,
      user: {
        _id: 'emp-104',
        name: 'Sneha Deshmukh',
        role: 'employee',
        position: 'QA Engineer',
        employeeId: 'EMP-1042',
      },
      entries: [
        {
          _id: 'wl-entry-5',
          timeSlot: '02:00 PM - 03:00 PM',
          activity: 'Executed regression suite on document uploads.',
          project: { _id: 'ldr-proj-3', name: 'Employee Self-Service Portal' },
          status: 'Completed',
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ],
    },
  ];
};

const createInitialContactDirectory = (): LeaderDirectoryEmployee[] => [
  {
    _id: 'emp-101',
    name: 'Om Ganesh Bite',
    email: 'ombite121@gmail.com',
    phone: '+91 98230 11223',
    address: 'Baner, Pune',
    position: 'React Native Developer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '1999-05-14',
    dateOfJoining: '2024-03-01',
    isActive: true,
  },
  {
    _id: 'emp-102',
    name: 'Priya Nair',
    email: 'priya.nair@qirotech.com',
    phone: '+91 98231 44556',
    address: 'Kothrud, Pune',
    position: 'UI/UX Designer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '1998-12-21',
    dateOfJoining: '2023-07-15',
    isActive: true,
  },
  {
    _id: 'emp-103',
    name: 'Rohan Kulkarni',
    email: 'rohan.k@qirotech.com',
    phone: '+91 98232 77889',
    address: 'Wakad, Pune',
    position: 'Backend Developer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '1997-08-09',
    dateOfJoining: '2023-12-20',
    isActive: true,
  },
  {
    _id: 'emp-104',
    name: 'Sneha Deshmukh',
    email: 'sneha.d@qirotech.com',
    phone: '+91 98233 99001',
    address: 'Hinjawadi, Pune',
    position: 'QA Engineer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '1999-11-03',
    dateOfJoining: '2024-05-10',
    isActive: true,
  },
  {
    _id: 'emp-105',
    name: 'Karan Joshi',
    email: 'karan.j@qirotech.com',
    phone: '+91 98234 55443',
    address: 'Aundh, Pune',
    position: 'Business Analyst',
    department: 'Sales',
    role: 'employee',
    dateOfBirth: '1996-02-19',
    dateOfJoining: '2023-09-04',
    isActive: true,
  },
  {
    _id: 'emp-106',
    name: 'Ananya Verma',
    email: 'ananya.v@qirotech.com',
    phone: '+91 98235 66778',
    address: 'Viman Nagar, Pune',
    position: 'Frontend Developer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '2000-01-27',
    dateOfJoining: '2024-08-12',
    isActive: true,
  },
  {
    _id: 'emp-107',
    name: 'Vikram Patil',
    email: 'vikram.p@qirotech.com',
    phone: '+91 98236 11990',
    address: 'Kharadi, Pune',
    position: 'React Native Developer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '1998-06-11',
    dateOfJoining: '2024-02-19',
    isActive: true,
  },
  {
    _id: 'emp-108',
    name: 'Meera Iyer',
    email: 'meera.i@qirotech.com',
    phone: '+91 98237 33221',
    address: 'Shivajinagar, Pune',
    position: 'Backend Developer',
    department: 'Technical',
    role: 'employee',
    dateOfBirth: '1997-04-05',
    dateOfJoining: '2023-11-01',
    isActive: false,
  },
  {
    _id: 'hr-201',
    name: 'Kavita Deshpande',
    email: 'kavita.hr@qirotech.com',
    phone: '+91 98238 88776',
    address: 'FC Road, Pune',
    position: 'HR Manager',
    department: 'HR',
    role: 'hr',
    dateOfBirth: '1993-09-22',
    dateOfJoining: '2022-04-01',
    isActive: true,
  },
  {
    _id: 'ldr-301',
    name: 'Aarav Mehta',
    email: 'leader@qirotech.com',
    phone: '+91 98239 10020',
    address: 'Baner, Pune',
    position: 'Team Lead',
    department: 'Technical',
    role: 'team_lead',
    dateOfBirth: '1994-03-17',
    dateOfJoining: '2022-01-10',
    isActive: true,
  },
];

const createInitialVacancies = (): LeaderVacancyItem[] => {
  const { nextWeekKey, y } = getRecentDates();
  return [
    {
      _id: 'vac-1',
      jobRole: 'Mobile Developer',
      department: 'Technical',
      positionTitle: 'Senior React Native Engineer',
      requiredSkills: 'React Native, TypeScript, REST APIs, Redux',
      experienceRequired: '3-5 Years',
      employmentType: 'Full-Time',
      numberOfEmployeesRequired: 2,
      hiredEmployeesCount: 1,
      priorityLevel: 'High',
      salaryRange: '8 LPA - 12 LPA',
      jobDescription:
        'Build scalable cross-platform mobile modules with offline-ready caching and FCM push integration.',
      lastDateToApply: `${y}-12-31`,
      status: 'Active',
    },
    {
      _id: 'vac-2',
      jobRole: 'QA Automation',
      department: 'Technical',
      positionTitle: 'QA Test Automation Engineer',
      requiredSkills: 'Appium, Jest, Detox, API Testing',
      experienceRequired: '2-3 Years',
      employmentType: 'Full-Time',
      numberOfEmployeesRequired: 1,
      hiredEmployeesCount: 0,
      priorityLevel: 'Medium',
      salaryRange: '5 LPA - 7.5 LPA',
      jobDescription:
        'Maintain regression test automation suites across Android and backend workflows.',
      lastDateToApply: nextWeekKey,
      status: 'Active',
    },
    {
      _id: 'vac-3',
      jobRole: 'UI Design Intern',
      department: 'Technical',
      positionTitle: 'Product Design Intern',
      requiredSkills: 'Figma, Prototyping, Design Systems',
      experienceRequired: '0-1 Years',
      employmentType: 'Internship',
      numberOfEmployeesRequired: 1,
      hiredEmployeesCount: 1,
      priorityLevel: 'Low',
      salaryRange: '15k / Month',
      jobDescription: 'Assist mobile design QA and component library audits.',
      lastDateToApply: `${y}-11-15`,
      status: 'Closed',
    },
  ];
};

const createInitialAssignedInterviews = (): LeaderAssignedInterviewItem[] => {
  const { todayKey, tomorrowKey, yesterdayKey } = getRecentDates();
  return [
    {
      _id: 'int-101',
      name: 'Aditya Deshmukh',
      role: 'Senior React Native Engineer',
      email: 'aditya.dev@example.com',
      phone: '+91 98111 22334',
      interviewRound: 'Technical',
      interviewScheduledDate: todayKey,
      interviewScheduledTime: '11:30 AM',
      interviewScheduledBy: { _id: 'hr-201', name: 'Kavita Deshpande' },
      interviewStatus: 'Scheduled',
      resumeUrl: 'https://example.com/resumes/aditya-deshmukh.pdf',
      interviewers: [
        {
          _id: 'u-leader-01',
          name: 'Aarav Mehta',
          role: 'team_lead',
          position: 'Team Lead',
        },
        {
          _id: 'hr-201',
          name: 'Kavita Deshpande',
          role: 'hr',
          position: 'HR Manager',
        },
      ],
    },
    {
      _id: 'int-102',
      name: 'Neha Kulkarni',
      role: 'QA Test Automation Engineer',
      email: 'neha.qa@example.com',
      phone: '+91 98222 44556',
      interviewRound: 'Technical Round 2',
      interviewScheduledDate: tomorrowKey,
      interviewScheduledTime: '03:00 PM',
      interviewScheduledBy: { _id: 'hr-201', name: 'Kavita Deshpande' },
      interviewStatus: 'Scheduled',
      resumeUrl: 'https://example.com/resumes/neha-kulkarni.pdf',
      interviewers: [
        {
          _id: 'u-leader-01',
          name: 'Aarav Mehta',
          role: 'team_lead',
          position: 'Team Lead',
        },
      ],
    },
    {
      _id: 'int-103',
      name: 'Siddharth Rao',
      role: 'Backend Developer',
      email: 'siddharth.rao@example.com',
      phone: '+91 98333 66778',
      interviewRound: 'System Design',
      interviewScheduledDate: yesterdayKey,
      interviewScheduledTime: '04:00 PM',
      interviewScheduledBy: { _id: 'hr-201', name: 'Kavita Deshpande' },
      interviewStatus: 'Completed',
      resumeUrl: '#',
      interviewers: [
        {
          _id: 'u-leader-01',
          name: 'Aarav Mehta',
          role: 'team_lead',
          position: 'Team Lead',
        },
      ],
      myDecision: 'Selected',
      myNotes: 'Strong Node.js and MongoDB indexing fundamentals.',
    },
  ];
};

const createInitialLeaderProfile = (): EmployeeProfile => ({
  _id: 'u-leader-01',
  name: 'Aarav Mehta',
  email: 'leader@qirotech.com',
  employeeId: 'QT-LDR004',
  phone: '+91 98239 10020',
  address: 'Baner Road, Pune, Maharashtra 411045',
  position: 'Team Lead',
  department: 'Technical',
  location: 'Pune HQ',
  role: 'team_lead',
  bankName: 'HDFC Bank',
  bankAccount: '50100499881234',
  bankIFSC: 'HDFC0001024',
  panNumber: 'ABCPM4821F',
  pfNumber: 'MH/PUN/0041298/000/0004',
  uanNumber: '101420987612',
  isMarried: true,
  marriageAnniversary: '2021-11-24',
  profileVerified: true,
  reportingManager: {
    _id: 'mgr-1',
    name: 'Vikramaditya Rao',
    email: 'vikram.rao@qirotech.com',
    role: 'manager',
  },
  technicalReporting: {
    _id: 'mgr-1',
    name: 'Vikramaditya Rao',
    email: 'vikram.rao@qirotech.com',
    role: 'manager',
  },
  administrativeReporting: {
    _id: 'hr-201',
    name: 'Kavita Deshpande',
    email: 'kavita.hr@qirotech.com',
    role: 'hr',
  },
  documents: {
    passportPhoto: {
      path: 'https://ik.imagekit.io/qirotech/leader/passport.jpg',
      verified: true,
      uploadedAt: '2025-04-12T10:00:00.000Z',
    },
    tenthMarksheet: {
      path: 'https://ik.imagekit.io/qirotech/leader/10th.pdf',
      verified: true,
      uploadedAt: '2025-04-12T10:05:00.000Z',
    },
    twelthDiplomaMarksheet: {
      path: 'https://ik.imagekit.io/qirotech/leader/12th.pdf',
      verified: true,
      uploadedAt: '2025-04-12T10:07:00.000Z',
    },
    graduationMarksheet: {
      path: 'https://ik.imagekit.io/qirotech/leader/degree.pdf',
      verified: true,
      uploadedAt: '2025-04-12T10:10:00.000Z',
    },
    bankPassbookPhoto: {
      path: 'https://ik.imagekit.io/qirotech/leader/passbook.jpg',
      verified: false,
      uploadedAt: '2026-11-28T09:15:00.000Z',
    },
    aadharFront: {
      path: 'https://ik.imagekit.io/qirotech/leader/aadhar-front.jpg',
      verified: true,
      uploadedAt: '2025-04-12T10:15:00.000Z',
    },
    aadharBack: {
      path: 'https://ik.imagekit.io/qirotech/leader/aadhar-back.jpg',
      verified: false,
      rejectionReason: 'Back address scan is blurry; upload clearer copy.',
      uploadedAt: '2025-04-12T10:16:00.000Z',
    },
    panCard: {
      path: 'https://ik.imagekit.io/qirotech/leader/pan.jpg',
      verified: true,
      uploadedAt: '2025-04-12T10:18:00.000Z',
    },
    cv: undefined,
    bankIFSC: 'HDFC0001024',
    bankAccountNumber: '50100499881234',
    panNumber: 'ABCPM4821F',
  },
});

let attendanceStore: Record<string, AttendanceRecord> = createInitialLeaderAttendance();
let myLeavesStore: LeaveRecord[] = createInitialLeaderLeaves();
let teamLeavesStore: TeamLeaveItem[] = createInitialTeamLeaves();
let teamAttendanceStore: TeamMemberAttendanceItem[] = createInitialTeamAttendance();
let notificationsStore: EmployeeNotification[] = createInitialLeaderNotifications();
let employeesCatalogStore: LeaderEmployeeOption[] = createInitialEmployeesCatalog();
let teamsStore: LeaderTeamItem[] = createInitialTeams(employeesCatalogStore);
let projectsStore: LeaderProjectItem[] = createInitialProjects();
let tasksStore: LeaderAssignedTaskItem[] = createInitialTasks();
let workLogsStore: LeaderWorkLogRecord[] = createInitialWorkLogs();
let contactDirectoryStore: LeaderDirectoryEmployee[] = createInitialContactDirectory();
let vacanciesStore: LeaderVacancyItem[] = createInitialVacancies();
let assignedInterviewsStore: LeaderAssignedInterviewItem[] = createInitialAssignedInterviews();
let leaderProfileStore: EmployeeProfile = createInitialLeaderProfile();

export const resetMockLeaderStore = (): void => {
  attendanceStore = createInitialLeaderAttendance();
  myLeavesStore = createInitialLeaderLeaves();
  teamLeavesStore = createInitialTeamLeaves();
  teamAttendanceStore = createInitialTeamAttendance();
  notificationsStore = createInitialLeaderNotifications();
  employeesCatalogStore = createInitialEmployeesCatalog();
  teamsStore = createInitialTeams(employeesCatalogStore);
  projectsStore = createInitialProjects();
  tasksStore = createInitialTasks();
  workLogsStore = createInitialWorkLogs();
  contactDirectoryStore = createInitialContactDirectory();
  vacanciesStore = createInitialVacancies();
  assignedInterviewsStore = createInitialAssignedInterviews();
  leaderProfileStore = createInitialLeaderProfile();
  leaderIssuesStore = createInitialLeaderIssues();
};

export const getLeaderDashboardSummaryMock = async (): Promise<LeaderDashboardSummary> => {
  await delay();
  const { y } = getRecentDates();

  return {
    teamMembers: teamAttendanceStore.length,
    tasksAssigned: tasksStore.length,
    scheduledInterviewCount: assignedInterviewsStore.filter(
      i => (i.interviewStatus || 'Scheduled') === 'Scheduled',
    ).length,
    recentTasks: [
      {
        _id: 'ldr-task-1',
        description: 'Implement Leader Leave Read-Only Roster & Filters',
        project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
        assignedTo: { _id: 'emp-101', name: 'Om Ganesh Bite' },
        status: 'In Progress',
        assignedAt: `${y}-12-18T09:00:00.000Z`,
        deadline: `${y}-12-24`,
      },
      {
        _id: 'ldr-task-2',
        description: 'Validate Payslip Tax Slab Rounding Logic',
        project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
        assignedTo: { _id: 'emp-103', name: 'Rohan Kulkarni' },
        status: 'Under Testing',
        assignedAt: `${y}-12-17T11:30:00.000Z`,
        deadline: `${y}-12-23`,
      },
      {
        _id: 'ldr-task-3',
        description: 'Audit Dark/Contrast Badges on Attendance Calendar',
        project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
        assignedTo: { _id: 'emp-102', name: 'Priya Nair' },
        status: 'Pending',
        assignedAt: `${y}-12-16T14:15:00.000Z`,
        deadline: `${y}-12-26`,
      },
      {
        _id: 'ldr-task-4',
        description: 'Regression Suite for Employee Document Uploads',
        project: { _id: 'ldr-proj-3', name: 'Employee Self-Service Portal' },
        assignedTo: { _id: 'emp-104', name: 'Sneha Deshmukh' },
        status: 'Completed',
        assignedAt: `${y}-12-14T10:00:00.000Z`,
        deadline: `${y}-12-19`,
      },
      {
        _id: 'ldr-task-5',
        description: 'Optimize Dashboard Attendance Analytics Query',
        project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
        assignedTo: { _id: 'emp-106', name: 'Ananya Verma' },
        status: 'Development',
        assignedAt: `${y}-12-12T08:45:00.000Z`,
        deadline: `${y}-12-27`,
      },
    ],
  };
};

export const getLeaderDashboardAnalyticsMock = async (
  period: LeaderAnalyticsPeriod = 'daily',
): Promise<LeaderAnalyticsData> => {
  await delay(60);
  const { y } = getRecentDates();
  const scale = period === 'daily' ? 1 : period === 'weekly' ? 5 : period === 'monthly' ? 20 : 40;
  const present = teamAttendanceStore.filter(e => e.status === 'Present').length * scale;
  const absent = teamAttendanceStore.filter(e => e.status === 'Absent').length * scale;
  const late = teamAttendanceStore.filter(e => e.status === 'Late').length * scale;
  const leave = teamAttendanceStore.filter(e => e.status === 'Leave').length * scale;

  const projectDetails: LeaderProjectDetailItem[] = [
    {
      _id: 'ldr-proj-1',
      name: 'Qirotec HRMS Mobile App',
      assignedEmployees: ['Om Ganesh Bite', 'Priya Nair', 'Vikram Patil', 'Sneha Deshmukh'],
      startDate: `${y}-10-01`,
      expectedCompletionDate: `${y}-12-30`,
      status: 'Ongoing',
    },
    {
      _id: 'ldr-proj-2',
      name: 'Payroll Compliance Engine',
      assignedEmployees: ['Rohan Kulkarni', 'Ananya Verma', 'Meera Iyer'],
      startDate: `${y}-11-05`,
      expectedCompletionDate: `${y}-12-28`,
      status: 'Ongoing',
    },
    {
      _id: 'ldr-proj-3',
      name: 'Employee Self-Service Portal',
      assignedEmployees: ['Om Ganesh Bite', 'Rohan Kulkarni', 'Sneha Deshmukh'],
      startDate: `${y}-08-12`,
      expectedCompletionDate: `${y}-11-18`,
      status: 'Completed',
    },
    {
      _id: 'ldr-proj-4',
      name: 'Candidate Pipeline Tracker',
      assignedEmployees: ['Karan Joshi', 'Meera Iyer'],
      startDate: `${y}-07-01`,
      expectedCompletionDate: `${y}-10-25`,
      status: 'Completed',
    },
  ];

  const completed = projectDetails.filter(p => p.status === 'Completed').length;
  const ongoing = projectDetails.filter(p => p.status === 'Ongoing').length;

  return {
    period,
    projects: {
      total: projectDetails.length,
      completed,
      ongoing,
      details: projectDetails,
    },
    attendance: [
      { name: 'Present', count: present },
      { name: 'Absent', count: absent },
      { name: 'Late', count: late },
      { name: 'Leave', count: leave },
    ],
    positions: [
      { name: 'React Native Developer', count: 2 },
      { name: 'Backend Developer', count: 2 },
      { name: 'UI/UX Designer', count: 1 },
      { name: 'QA Engineer', count: 1 },
      { name: 'Frontend Developer', count: 1 },
      { name: 'Business Analyst', count: 1 },
    ],
  };
};

export const getLeaderTeamAttendanceMock = async (
  dateStr?: string,
): Promise<TeamAttendanceResponse> => {
  await delay();
  const targetDate = dateStr || getTodayISTKey();
  const todayKey = getTodayISTKey();
  const parsed = new Date(`${targetDate}T00:00:00`);
  const dayOfWeek = Number.isNaN(parsed.getTime()) ? 1 : parsed.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const isXmas = targetDate.endsWith('-12-25');
  const isOnHoliday = isWeekend || isXmas;
  const holidayName = isXmas ? 'Christmas' : isWeekend ? 'Weekly Off' : undefined;

  const employees: TeamMemberAttendanceItem[] =
    targetDate === todayKey
      ? teamAttendanceStore.map(item => ({ ...item, isOnHoliday, holidayName }))
      : teamAttendanceStore.map((item, idx) => {
          if (isOnHoliday) {
            return {
              ...item,
              status: 'Present',
              checkIn: null,
              checkOut: null,
              total_working_minutes: 0,
              isOnHoliday: true,
              holidayName,
              remarks: holidayName,
            };
          }
          const seed = (idx + parsed.getDate()) % 6;
          const status: TeamMemberAttendanceItem['status'] =
            seed === 0 ? 'Late' : seed === 4 ? 'Leave' : 'Present';
          const checkIn =
            status === 'Leave'
              ? null
              : `${targetDate}T${status === 'Late' ? '10:14:00' : '09:42:00'}.000Z`;
          const checkOut =
            status === 'Leave' ? null : `${targetDate}T19:05:00.000Z`;
          return {
            ...item,
            status,
            checkIn,
            checkOut,
            total_working_minutes: status === 'Leave' ? 0 : status === 'Late' ? 495 : 530,
            isOnHoliday: false,
            remarks: status === 'Leave' ? 'Scheduled Leave' : undefined,
          };
        });

  return {
    date: targetDate,
    isOnHoliday,
    holidayName,
    summary: {
      total: employees.length,
      presentCount: isOnHoliday ? 0 : employees.filter(e => e.status === 'Present').length,
      lateCount: isOnHoliday ? 0 : employees.filter(e => e.status === 'Late').length,
      leaveCount: isOnHoliday ? 0 : employees.filter(e => e.status === 'Leave').length,
      absentCount: isOnHoliday ? 0 : employees.filter(e => e.status === 'Absent').length,
      holidayCount: isOnHoliday ? employees.length : 0,
    },
    employees,
  };
};

// Leader's own Attendance & Breaks (matches backend/routes/leaderRoutes.js)
export const getLeaderAttendanceByDateMock = async (
  dateStr: string,
): Promise<AttendanceRecord | null> => {
  await delay(50);
  const rec = attendanceStore[dateStr];
  return rec ? { ...rec, breaks: rec.breaks.map(b => ({ ...b })) } : null;
};

export const getLeaderAttendanceRangeMock = async (
  startDate: string,
  endDate: string,
): Promise<AttendanceRecord[]> => {
  await delay(60);
  return Object.values(attendanceStore)
    .filter(rec => rec.date >= startDate && rec.date <= endDate)
    .map(rec => ({ ...rec, breaks: rec.breaks.map(b => ({ ...b })) }));
};

export const leaderCheckInMock = async (
  lateReason = '',
): Promise<{
  attendance: AttendanceRecord;
  isLate: boolean;
  lateMinutes: number;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  if (attendanceStore[today]?.checkIn) {
    throw new Error('Already checked in today');
  }
  const nowIst = getISTDate();
  const minsSinceMidnight = nowIst.getHours() * 60 + nowIst.getMinutes();
  const shiftStartMins = 10 * 60;
  const isLate = minsSinceMidnight > shiftStartMins;
  const lateMinutes = isLate ? minsSinceMidnight - shiftStartMins : 0;

  const rec: AttendanceRecord = {
    _id: `ldr-att-${today}`,
    date: today,
    checkIn: new Date().toISOString(),
    checkOut: null,
    status: 'Present',
    attendance_status: isLate ? 'Late' : 'Present',
    is_late: isLate,
    late_minutes: lateMinutes,
    is_early_checkout: false,
    early_checkout_minutes: 0,
    breaks: [],
    total_break_minutes: 0,
    is_on_break: false,
  };
  attendanceStore[today] = rec;

  return {
    attendance: { ...rec },
    isLate,
    lateMinutes,
    message: isLate
      ? `Checked in (${lateMinutes}m late${lateReason ? ` — ${lateReason}` : ''})`
      : 'Checked in successfully',
  };
};

export const leaderCheckOutMock = async (): Promise<{
  attendance: AttendanceRecord;
  isEarlyCheckout: boolean;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  const rec = attendanceStore[today];
  if (!rec || !rec.checkIn) {
    throw new Error('Check in before checking out');
  }
  if (rec.checkOut) {
    throw new Error('Already checked out today');
  }

  const nowIso = new Date().toISOString();
  let extraBreakMins = 0;
  const closedBreaks = rec.breaks.map(b => {
    if (!b.end) {
      extraBreakMins += Math.max(
        1,
        Math.round((Date.now() - new Date(b.start).getTime()) / 60000),
      );
      return { ...b, end: nowIso };
    }
    return { ...b };
  });

  const nowIst = getISTDate();
  const minsSinceMidnight = nowIst.getHours() * 60 + nowIst.getMinutes();
  const shiftEndMins = 19 * 60;
  const isEarlyCheckout = minsSinceMidnight < shiftEndMins;
  const earlyMinutes = isEarlyCheckout ? shiftEndMins - minsSinceMidnight : 0;

  const updated: AttendanceRecord = {
    ...rec,
    checkOut: nowIso,
    breaks: closedBreaks,
    total_break_minutes: (rec.total_break_minutes || 0) + extraBreakMins,
    is_on_break: false,
    is_early_checkout: isEarlyCheckout,
    early_checkout_minutes: earlyMinutes,
  };
  attendanceStore[today] = updated;

  return {
    attendance: { ...updated, breaks: updated.breaks.map(b => ({ ...b })) },
    isEarlyCheckout,
    message: isEarlyCheckout
      ? 'Checked out early today'
      : 'Checked out successfully. Shift complete!',
  };
};

export const leaderStartBreakMock = async (): Promise<{
  attendance: AttendanceRecord;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  const rec = attendanceStore[today];
  if (!rec || !rec.checkIn || rec.checkOut) {
    throw new Error('You must be checked in to start a break');
  }
  if (rec.is_on_break) {
    throw new Error('Break is already active');
  }

  const updated: AttendanceRecord = {
    ...rec,
    breaks: [...rec.breaks, { start: new Date().toISOString(), end: null }],
    is_on_break: true,
  };
  attendanceStore[today] = updated;

  return {
    attendance: { ...updated, breaks: updated.breaks.map(b => ({ ...b })) },
    message: 'Break started',
  };
};

export const leaderEndBreakMock = async (): Promise<{
  attendance: AttendanceRecord;
  message: string;
}> => {
  await delay();
  const today = getTodayISTKey();
  const rec = attendanceStore[today];
  if (!rec || !rec.is_on_break) {
    throw new Error('No active break found');
  }

  const nowIso = new Date().toISOString();
  let addedMins = 0;
  const updatedBreaks = rec.breaks.map((b, idx) => {
    if (idx === rec.breaks.length - 1 && !b.end) {
      addedMins = Math.max(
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
    total_break_minutes: (rec.total_break_minutes || 0) + addedMins,
    is_on_break: false,
  };
  attendanceStore[today] = updated;

  return {
    attendance: { ...updated, breaks: updated.breaks.map(b => ({ ...b })) },
    message: 'Break ended — welcome back!',
  };
};

export const getLeaderHolidaysRangeMock = async (
  startDate: string,
  endDate: string,
): Promise<HolidayRecord[]> => {
  await delay(50);
  const holidays: HolidayRecord[] = [];
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return holidays;

  const cursor = new Date(start);
  while (cursor <= end) {
    const key = toYMD(cursor);
    const day = cursor.getDay();
    if (key.endsWith('-12-25')) {
      holidays.push({ date: key, description: 'Christmas', type: 'CUSTOM' });
    } else if (key.endsWith('-01-26')) {
      holidays.push({ date: key, description: 'Republic Day', type: 'CUSTOM' });
    } else if (day === 0) {
      holidays.push({ date: key, description: 'Sunday Weekend', type: 'WEEKEND' });
    } else if (day === 6) {
      holidays.push({ date: key, description: 'Saturday Weekend', type: 'WEEKEND' });
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return holidays;
};

export const getLeaderCelebrationsMock = async (): Promise<CelebrationsResponse> => {
  await delay(50);
  return {
    birthdays: [
      {
        id: 'cel-1',
        name: 'Priya Nair',
        email: 'priya.nair@qirotech.com',
        role: 'UI/UX Designer',
      },
    ],
    workAnniversaries: [
      {
        id: 'cel-2',
        name: 'Rohan Kulkarni',
        email: 'rohan.k@qirotech.com',
        role: 'Backend Developer',
      },
    ],
    marriageAnniversaries: [],
  };
};

// Leader Leaves (My Leave Applications + Read-only Team Leave Roster)
export const getLeaderMyLeavesMock = async (): Promise<LeaderMyLeavesResponse> => {
  await delay();
  const allowance = 12;
  const approvedUsedDays = myLeavesStore
    .filter(l => l.status === 'Approved')
    .reduce((sum, l) => sum + (l.totalDays || 0), 0);
  const unpaidUsedDays = Math.max(0, approvedUsedDays - allowance);
  const remainingPaidLeaves = Math.max(0, allowance - approvedUsedDays);

  return {
    leaves: myLeavesStore.map(l => ({ ...l })),
    leaveAllowance: allowance,
    remainingPaidLeaves,
    approvedUsedDays: Math.min(approvedUsedDays, allowance),
    unpaidUsedDays,
  };
};

export const applyLeaderLeaveMock = async (payload: {
  fromDate: string;
  toDate: string;
  reason: string;
  halfDay: boolean;
  halfDayType: HalfDayType | null;
}): Promise<{ leave: LeaveRecord; message: string }> => {
  await delay();
  if (!payload.fromDate || !payload.toDate) {
    throw new Error('Select both start and end dates');
  }
  if (!payload.reason.trim()) {
    throw new Error('Provide a brief purpose');
  }
  if (payload.toDate < payload.fromDate) {
    throw new Error('End date cannot be earlier than start date');
  }

  const totalDays = payload.halfDay
    ? 0.5
    : calcTotalDays(payload.fromDate, payload.toDate);
  const created: LeaveRecord = {
    _id: `ldr-leave-${Date.now()}`,
    leaveType: 'Other',
    reason: payload.reason.trim(),
    fromDate: payload.fromDate,
    toDate: payload.halfDay ? payload.fromDate : payload.toDate,
    totalDays,
    halfDay: payload.halfDay,
    halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    status: 'Pending',
    appliedAt: new Date().toISOString(),
  };
  myLeavesStore = [created, ...myLeavesStore];
  return { leave: { ...created }, message: 'Leave application submitted!' };
};

export const updateLeaderMyLeaveMock = async (
  id: string,
  payload: {
    fromDate: string;
    toDate: string;
    reason: string;
    halfDay: boolean;
    halfDayType: HalfDayType | null;
    status?: string;
  },
): Promise<{ leave: LeaveRecord; message: string }> => {
  await delay();
  // Match backend/controllers/leaderController.js line 1022: leaders cannot change leave status
  if (Object.prototype.hasOwnProperty.call(payload, 'status') && payload.status !== undefined) {
    throw new Error('Leaders cannot modify leave request status');
  }
  const idx = myLeavesStore.findIndex(l => l._id === id);
  if (idx === -1) throw new Error('Leave request not found');
  if (myLeavesStore[idx].status !== 'Pending') {
    throw new Error('Only pending leave requests can be updated');
  }
  if (!payload.fromDate || !payload.toDate || !payload.reason.trim()) {
    throw new Error('Please fill in all fields');
  }

  const totalDays = payload.halfDay
    ? 0.5
    : calcTotalDays(payload.fromDate, payload.toDate);
  const updated: LeaveRecord = {
    ...myLeavesStore[idx],
    fromDate: payload.fromDate,
    toDate: payload.halfDay ? payload.fromDate : payload.toDate,
    totalDays,
    halfDay: payload.halfDay,
    halfDayType: payload.halfDay ? payload.halfDayType || 'first_half' : null,
    reason: payload.reason.trim(),
  };
  myLeavesStore[idx] = updated;
  return { leave: { ...updated }, message: 'Leave application updated!' };
};

export const getLeaderTeamLeavesMock = async (): Promise<TeamLeaveItem[]> => {
  await delay();
  return teamLeavesStore.map(l => ({ ...l, employee: { ...l.employee } }));
};

export const getLeaderNotificationsMock = async (): Promise<EmployeeNotification[]> => {
  await delay(40);
  return notificationsStore.map(n => ({ ...n }));
};

export const markLeaderNotificationReadMock = async (id: string): Promise<void> => {
  await delay(20);
  notificationsStore = notificationsStore.map(n =>
    n._id === id ? { ...n, readStatus: true } : n,
  );
};

export const markAllLeaderNotificationsReadMock = async (): Promise<void> => {
  await delay(20);
  notificationsStore = notificationsStore.map(n => ({ ...n, readStatus: true }));
};

// ---------------- Batch 2: Team Management ----------------
const TECH_LEAD_MEMBER_POOL: LeaderEmployeeOption[] = [
  {
    _id: 'u-techlead-01',
    name: 'Kunal Joshi',
    email: 'techlead@qirotech.com',
    employeeId: 'QT-TL002',
    position: 'Tech Lead',
    department: 'Technical',
  },
];

export const getLeaderTeamsMock = async (
  role = 'team_lead',
): Promise<LeaderTeamItem[]> => {
  await delay();
  const isTechLead =
    String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_') ===
    'tech_lead';
  const filtered = isTechLead
    ? teamsStore
    : teamsStore.filter(team => team.leader._id === 'u-leader-01');
  return filtered.map(team => ({
    ...team,
    leader: { ...team.leader },
    members: team.members.map(m => ({ ...m })),
  }));
};

export const getLeaderAllEmployeesMock = async (): Promise<LeaderEmployeeOption[]> => {
  await delay(50);
  const memberMap = new Map<string, LeaderEmployeeOption>();
  employeesCatalogStore.forEach(emp => {
    if (emp._id && !memberMap.has(emp._id)) {
      memberMap.set(emp._id, { ...emp });
    }
  });
  TECH_LEAD_MEMBER_POOL.forEach(tl => {
    if (tl._id && !memberMap.has(tl._id)) {
      memberMap.set(tl._id, { ...tl });
    }
  });
  return Array.from(memberMap.values());
};

export const createLeaderTeamMock = async (payload: {
  name: string;
  members: string[];
}): Promise<LeaderTeamItem> => {
  await delay();
  if (!payload.name.trim()) {
    throw new Error('Team designation is required');
  }
  if (!Array.isArray(payload.members) || payload.members.length === 0) {
    throw new Error('Select at least one employee');
  }
  const byId = new Map(employeesCatalogStore.map(e => [e._id, e]));
  const selectedMembers = payload.members
    .map(id => byId.get(id))
    .filter((e): e is LeaderEmployeeOption => Boolean(e));

  const created: LeaderTeamItem = {
    _id: `team-${Date.now()}`,
    name: payload.name.trim(),
    leader: { _id: 'u-leader-01', name: 'Aarav Mehta' },
    members: selectedMembers,
  };
  teamsStore = [created, ...teamsStore];
  return { ...created, members: created.members.map(m => ({ ...m })) };
};

export const updateLeaderTeamMock = async (
  teamId: string,
  payload: { name: string; members: string[] },
): Promise<LeaderTeamItem> => {
  await delay();
  if (!payload.name.trim()) {
    throw new Error('Team designation is required');
  }
  if (!Array.isArray(payload.members) || payload.members.length === 0) {
    throw new Error('Select at least one employee');
  }
  const idx = teamsStore.findIndex(t => t._id === teamId);
  if (idx === -1) throw new Error('Team not found');

  const byId = new Map(employeesCatalogStore.map(e => [e._id, e]));
  const selectedMembers = payload.members
    .map(id => byId.get(id))
    .filter((e): e is LeaderEmployeeOption => Boolean(e));

  const updated: LeaderTeamItem = {
    ...teamsStore[idx],
    name: payload.name.trim(),
    members: selectedMembers,
  };
  teamsStore[idx] = updated;
  return { ...updated, members: updated.members.map(m => ({ ...m })) };
};

export const deleteLeaderTeamMock = async (teamId: string): Promise<void> => {
  await delay();
  teamsStore = teamsStore.filter(t => t._id !== teamId);
};

// ---------------- Batch 2: Project Management ----------------
export const getLeaderProjectsMock = async (
  role = 'team_lead',
): Promise<LeaderProjectItem[]> => {
  await delay();
  const isTechLead =
    String(role || '').trim().toLowerCase().replace(/[\s-]+/g, '_') ===
    'tech_lead';
  const ledTeamIds = new Set(
    teamsStore
      .filter(t => t.leader._id === 'u-leader-01')
      .map(t => t._id),
  );
  const filtered = isTechLead
    ? projectsStore
    : projectsStore.filter(p =>
        p.assignedTeams.some(t => ledTeamIds.has(t._id)),
      );
  return filtered.map(p => ({
    ...p,
    assignedTeams: p.assignedTeams.map(t => ({ ...t })),
  }));
};

export const createLeaderProjectMock = async (payload: {
  name: string;
  description?: string;
  startDate?: string | null;
  endDate?: string | null;
  status?: LeaderProjectStatus;
  completion?: number;
  assignedTeams?: string[];
}): Promise<LeaderProjectItem> => {
  await delay();
  if (!payload.name.trim()) {
    throw new Error('Project name is required');
  }
  const teamsMap = new Map(teamsStore.map(t => [t._id, { _id: t._id, name: t.name }]));
  const assignedTeams = (payload.assignedTeams || [])
    .map(id => teamsMap.get(id))
    .filter((t): t is { _id: string; name: string } => Boolean(t));

  const created: LeaderProjectItem = {
    _id: `ldr-proj-${Date.now()}`,
    name: payload.name.trim(),
    description: (payload.description || '').trim(),
    startDate: payload.startDate || null,
    endDate: payload.endDate || null,
    status: payload.status || 'To Do',
    completion: Math.min(100, Math.max(0, Number(payload.completion) || 0)),
    assignedTeams,
    totalTasks: 0,
    completedTasks: 0,
  };
  projectsStore = [created, ...projectsStore];
  return { ...created, assignedTeams: [...created.assignedTeams] };
};

export const updateLeaderProjectMock = async (
  projectId: string,
  payload: {
    name: string;
    description?: string;
    startDate?: string | null;
    endDate?: string | null;
    status?: LeaderProjectStatus;
    completion?: number;
    assignedTeams?: string[];
  },
): Promise<LeaderProjectItem> => {
  await delay();
  if (!payload.name.trim()) {
    throw new Error('Project name is required');
  }
  const idx = projectsStore.findIndex(p => p._id === projectId);
  if (idx === -1) throw new Error('Project not found');

  const teamsMap = new Map(teamsStore.map(t => [t._id, { _id: t._id, name: t.name }]));
  const assignedTeams = (payload.assignedTeams || [])
    .map(id => teamsMap.get(id))
    .filter((t): t is { _id: string; name: string } => Boolean(t));

  const updated: LeaderProjectItem = {
    ...projectsStore[idx],
    name: payload.name.trim(),
    description: (payload.description || '').trim(),
    startDate: payload.startDate ?? projectsStore[idx].startDate,
    endDate: payload.endDate ?? projectsStore[idx].endDate,
    status: payload.status || projectsStore[idx].status,
    completion: Math.min(100, Math.max(0, Number(payload.completion) || 0)),
    assignedTeams,
  };
  projectsStore[idx] = updated;
  return { ...updated, assignedTeams: [...updated.assignedTeams] };
};

export const updateLeaderProjectStatusMock = async (
  projectId: string,
  status: (typeof LEADER_PROJECT_STATUSES)[number],
): Promise<LeaderProjectItem> => {
  await delay();
  const idx = projectsStore.findIndex(p => p._id === projectId);
  if (idx === -1) throw new Error('Project not found');
  if (!LEADER_PROJECT_STATUSES.includes(status)) {
    throw new Error('Invalid project status');
  }
  const nextCompletion =
    status === 'Completed'
      ? 100
      : status === 'To Do'
        ? 0
        : projectsStore[idx].completion;
  const updated: LeaderProjectItem = {
    ...projectsStore[idx],
    status,
    completion: nextCompletion,
  };
  projectsStore[idx] = updated;
  return { ...updated, assignedTeams: [...updated.assignedTeams] };
};

export const deleteLeaderProjectMock = async (projectId: string): Promise<void> => {
  await delay();
  projectsStore = projectsStore.filter(p => p._id !== projectId);
};

// ---------------- Batch 2: Task Management ----------------
export const getLeaderMyAssignedTasksMock = async (): Promise<
  LeaderAssignedTaskItem[]
> => {
  await delay();
  return tasksStore.map(t => ({
    ...t,
    project: t.project ? { ...t.project } : undefined,
    assignedTo: { ...t.assignedTo },
    attachments: t.attachments ? t.attachments.map(a => ({ ...a })) : undefined,
  }));
};

export const getLeaderTeamMembersByProjectMock = async (
  projectId: string,
): Promise<LeaderEmployeeOption[]> => {
  await delay(50);
  if (!projectId) return [];
  const project = projectsStore.find(p => p._id === projectId);
  if (!project) return [];

  const assignedTeamIds = new Set(project.assignedTeams.map(t => t._id));
  const todayKey = getTodayISTKey();
  const approvedLeaveEmpIds = new Set(
    teamLeavesStore
      .filter(
        l =>
          l.status === 'Approved' &&
          l.fromDate <= todayKey &&
          l.toDate >= todayKey,
      )
      .map(l => l.employee._id),
  );

  const unique = new Map<string, LeaderEmployeeOption>();
  teamsStore.forEach(team => {
    if (!assignedTeamIds.has(team._id)) return;
    team.members.forEach(member => {
      if (!unique.has(member._id)) {
        unique.set(member._id, {
          ...member,
          isOnHoliday: approvedLeaveEmpIds.has(member._id),
        });
      }
    });
  });
  return Array.from(unique.values());
};

export const assignLeaderTaskMock = async (payload: {
  projectId?: string;
  assignedTo: string;
  description: string;
  deadline?: string;
  attachmentNames?: string[];
}): Promise<LeaderAssignedTaskItem> => {
  await delay();
  if (!payload.assignedTo || !payload.description.trim()) {
    throw new Error('Employee and task description are required');
  }
  const emp = employeesCatalogStore.find(e => e._id === payload.assignedTo);
  if (!emp) throw new Error('Employee not found');
  const project = payload.projectId
    ? projectsStore.find(p => p._id === payload.projectId)
    : undefined;

  const attachments: TaskAttachment[] | undefined =
    payload.attachmentNames && payload.attachmentNames.length > 0
      ? payload.attachmentNames.map((name, i) => ({
          url: `https://example.com/attachments/${Date.now()}-${i}-${name}`,
          name,
        }))
      : undefined;

  const created: LeaderAssignedTaskItem = {
    _id: `ldr-task-${Date.now()}`,
    description: payload.description.trim(),
    project: project ? { _id: project._id, name: project.name } : undefined,
    assignedTo: { _id: emp._id, name: emp.name, email: emp.email },
    status: 'Pending',
    assignedAt: new Date().toISOString(),
    deadline: payload.deadline || undefined,
    attachments,
  };
  tasksStore = [created, ...tasksStore];
  return { ...created, assignedTo: { ...created.assignedTo } };
};

export const updateLeaderTaskMock = async (
  taskId: string,
  payload: {
    description?: string;
    projectId?: string;
    assignedTo?: string;
    deadline?: string;
    status?: TaskStatus;
    referenceUrl?: string;
  },
): Promise<LeaderAssignedTaskItem> => {
  await delay();
  const idx = tasksStore.findIndex(t => t._id === taskId);
  if (idx === -1) throw new Error('Task not found');
  const current = tasksStore[idx];

  const emp = payload.assignedTo
    ? employeesCatalogStore.find(e => e._id === payload.assignedTo)
    : undefined;
  const project =
    payload.projectId !== undefined
      ? payload.projectId
        ? projectsStore.find(p => p._id === payload.projectId)
        : undefined
      : undefined;

  const updated: LeaderAssignedTaskItem = {
    ...current,
    description: payload.description?.trim() || current.description,
    assignedTo: emp
      ? { _id: emp._id, name: emp.name, email: emp.email }
      : current.assignedTo,
    project:
      payload.projectId !== undefined
        ? project
          ? { _id: project._id, name: project.name }
          : undefined
        : current.project,
    deadline: payload.deadline !== undefined ? payload.deadline : current.deadline,
    status: payload.status || current.status,
    referenceUrl:
      payload.referenceUrl !== undefined
        ? payload.referenceUrl
        : current.referenceUrl,
  };
  tasksStore[idx] = updated;
  return { ...updated, assignedTo: { ...updated.assignedTo } };
};

export const deleteLeaderTaskMock = async (taskId: string): Promise<void> => {
  await delay();
  tasksStore = tasksStore.filter(t => t._id !== taskId);
};

// ---------------- Batch 2: Work Activity Logs ----------------
export const getLeaderWorkLogsMock = async (
  date: string,
  userId = 'All',
): Promise<LeaderWorkLogRecord[]> => {
  await delay();
  return workLogsStore
    .filter(
      rec =>
        rec.date === date && (userId === 'All' || rec.user._id === userId),
    )
    .map(rec => ({
      ...rec,
      user: { ...rec.user },
      entries: rec.entries.map(e => ({ ...e })),
    }));
};

export const getLeaderWorkLogAvailabilityMock = async (
  date: string,
): Promise<{ submittedTimeSlots: string[] }> => {
  await delay(40);
  const leaderLog = workLogsStore.find(
    rec => rec.date === date && rec.user._id === 'u-leader-01',
  );
  return {
    submittedTimeSlots: leaderLog
      ? leaderLog.entries.map(e => e.timeSlot)
      : [],
  };
};

export const addLeaderWorkLogEntryMock = async (payload: {
  date: string;
  timeSlot: string;
  activity: string;
  projectId?: string;
  taskId?: string;
  linkUrl?: string;
  status: WorkLogStatus;
  attachmentNames?: string[];
}): Promise<WorkLogEntry> => {
  await delay();
  if (!payload.activity.trim()) {
    throw new Error('Please enter activity / work description.');
  }
  if (attendanceStore[payload.date]?.checkOut) {
    throw new Error(
      'You have already checked out for this date. Work logs cannot be added after checkout.',
    );
  }
  const existingUserLog = workLogsStore.find(
    rec => rec.date === payload.date && rec.user._id === 'u-leader-01',
  );
  if (
    existingUserLog &&
    existingUserLog.entries.some(e => e.timeSlot === payload.timeSlot)
  ) {
    throw new Error('This time slot has already been submitted for the selected date.');
  }

  const project = payload.projectId
    ? projectsStore.find(p => p._id === payload.projectId)
    : undefined;
  const task = payload.taskId
    ? tasksStore.find(t => t._id === payload.taskId)
    : undefined;

  const entry: WorkLogEntry = {
    _id: `wl-entry-${Date.now()}`,
    timeSlot: payload.timeSlot,
    activity: payload.activity.trim(),
    project: project ? { _id: project._id, name: project.name } : undefined,
    task: task ? { _id: task._id, description: task.description } : undefined,
    linkUrl: payload.linkUrl?.trim() || undefined,
    attachments: payload.attachmentNames?.length
      ? payload.attachmentNames.map(
          n => `https://example.com/worklogs/${encodeURIComponent(n)}`,
        )
      : undefined,
    status: payload.status || 'Completed',
    createdAt: new Date().toISOString(),
  };

  if (existingUserLog) {
    existingUserLog.entries = [...existingUserLog.entries, entry];
  } else {
    workLogsStore = [
      {
        _id: `wlog-ldr-${payload.date}`,
        date: payload.date,
        user: {
          _id: 'u-leader-01',
          name: 'Aarav Mehta',
          role: 'team_lead',
          position: 'Team Lead',
          employeeId: 'LDR-004',
        },
        entries: [entry],
      },
      ...workLogsStore,
    ];
  }
  return { ...entry };
};

export const updateLeaderWorkLogEntryMock = async (
  userId: string,
  entryId: string,
  payload: {
    timeSlot: string;
    activity: string;
    projectId?: string;
    taskId?: string;
    linkUrl?: string;
    status: WorkLogStatus;
  },
): Promise<WorkLogEntry> => {
  await delay();
  if (!payload.activity.trim()) {
    throw new Error('Please enter activity / work description.');
  }
  const userLog = workLogsStore.find(
    rec =>
      rec.user._id === userId && rec.entries.some(e => e._id === entryId),
  );
  if (!userLog) throw new Error('Work log entry not found');

  const project = payload.projectId
    ? projectsStore.find(p => p._id === payload.projectId)
    : undefined;
  const task = payload.taskId
    ? tasksStore.find(t => t._id === payload.taskId)
    : undefined;

  let updatedEntry: WorkLogEntry | null = null;
  userLog.entries = userLog.entries.map(e => {
    if (e._id !== entryId) return e;
    updatedEntry = {
      ...e,
      timeSlot: payload.timeSlot || e.timeSlot,
      activity: payload.activity.trim(),
      project: project ? { _id: project._id, name: project.name } : undefined,
      task: task ? { _id: task._id, description: task.description } : undefined,
      linkUrl: payload.linkUrl?.trim() || undefined,
      status: payload.status || e.status,
    };
    return updatedEntry;
  });

  if (!updatedEntry) throw new Error('Work log entry not found');
  return updatedEntry;
};

// ---------------- Batch 4: Employee Management (Contact Employee) ----------------
export const getLeaderContactDirectoryMock = async (
  query = '',
): Promise<LeaderDirectoryEmployee[]> => {
  await delay();
  const q = query.trim().toLowerCase();
  return contactDirectoryStore
    .filter(emp => emp.role !== 'admin' && emp.role !== 'manager')
    .filter(emp => {
      if (!q) return true;
      return [emp.name, emp.email, emp.phone, emp.department, emp.position]
        .some(val => String(val || '').toLowerCase().includes(q));
    })
    .map(emp => ({ ...emp }));
};

// ---------------- Batch 4: Hiring Requirements — Vacancies ----------------
export const getLeaderVacanciesMock = async (): Promise<LeaderVacancyItem[]> => {
  await delay();
  return vacanciesStore.map(v => ({ ...v }));
};

export const createLeaderVacancyMock = async (payload: {
  jobRole: string;
  department: string;
  positionTitle: string;
  requiredSkills: string;
  experienceRequired: string;
  employmentType: VacancyEmploymentType;
  numberOfEmployeesRequired: number;
  priorityLevel: VacancyPriorityLevel;
  salaryRange?: string;
  jobDescription: string;
  lastDateToApply: string;
  status?: VacancyStatus;
}): Promise<LeaderVacancyItem> => {
  await delay();
  if (
    !payload.jobRole.trim() ||
    !payload.positionTitle.trim() ||
    !payload.department.trim() ||
    !payload.requiredSkills.trim() ||
    !payload.experienceRequired.trim() ||
    !payload.jobDescription.trim() ||
    !payload.lastDateToApply.trim()
  ) {
    throw new Error('Please fill in all required vacancy fields');
  }
  const requiredCount = Math.max(1, Number(payload.numberOfEmployeesRequired) || 1);
  const created: LeaderVacancyItem = {
    _id: `vac-${Date.now()}`,
    jobRole: payload.jobRole.trim(),
    department: payload.department.trim(),
    positionTitle: payload.positionTitle.trim(),
    requiredSkills: payload.requiredSkills.trim(),
    experienceRequired: payload.experienceRequired.trim(),
    employmentType: payload.employmentType || 'Full-Time',
    numberOfEmployeesRequired: requiredCount,
    hiredEmployeesCount: 0,
    priorityLevel: payload.priorityLevel || 'Medium',
    salaryRange: (payload.salaryRange || '').trim(),
    jobDescription: payload.jobDescription.trim(),
    lastDateToApply: payload.lastDateToApply,
    status: payload.status || 'Active',
  };
  vacanciesStore = [created, ...vacanciesStore];
  return { ...created };
};

export const updateLeaderVacancyMock = async (
  vacancyId: string,
  payload: Partial<Omit<LeaderVacancyItem, '_id'>>,
): Promise<LeaderVacancyItem> => {
  await delay();
  const idx = vacanciesStore.findIndex(v => v._id === vacancyId);
  if (idx === -1) throw new Error('Vacancy not found');
  const current = vacanciesStore[idx];
  const updated: LeaderVacancyItem = {
    ...current,
    ...payload,
    jobRole: payload.jobRole !== undefined ? payload.jobRole.trim() : current.jobRole,
    department:
      payload.department !== undefined ? payload.department.trim() : current.department,
    positionTitle:
      payload.positionTitle !== undefined
        ? payload.positionTitle.trim()
        : current.positionTitle,
    requiredSkills:
      payload.requiredSkills !== undefined
        ? payload.requiredSkills.trim()
        : current.requiredSkills,
    experienceRequired:
      payload.experienceRequired !== undefined
        ? payload.experienceRequired.trim()
        : current.experienceRequired,
    jobDescription:
      payload.jobDescription !== undefined
        ? payload.jobDescription.trim()
        : current.jobDescription,
    numberOfEmployeesRequired:
      payload.numberOfEmployeesRequired !== undefined
        ? Math.max(1, Number(payload.numberOfEmployeesRequired) || 1)
        : current.numberOfEmployeesRequired,
  };
  vacanciesStore[idx] = updated;
  return { ...updated };
};

export const deleteLeaderVacancyMock = async (vacancyId: string): Promise<void> => {
  await delay();
  vacanciesStore = vacanciesStore.filter(v => v._id !== vacancyId);
};

// ---------------- Batch 4: Hiring Requirements — Scheduled Interviews ----------------
export const getLeaderAssignedInterviewsMock = async (): Promise<
  LeaderAssignedInterviewItem[]
> => {
  await delay();
  return assignedInterviewsStore.map(interview => ({
    ...interview,
    interviewScheduledBy: { ...interview.interviewScheduledBy },
    interviewers: interview.interviewers.map(person => ({ ...person })),
  }));
};

export const submitLeaderInterviewDecisionMock = async (
  interviewId: string,
  payload: { decision: InterviewDecisionValue; notes?: string },
): Promise<LeaderAssignedInterviewItem> => {
  await delay();
  if (!INTERVIEW_DECISIONS.includes(payload.decision)) {
    throw new Error('Invalid interview decision');
  }
  const idx = assignedInterviewsStore.findIndex(i => i._id === interviewId);
  if (idx === -1) throw new Error('Assigned interview not found');
  if (assignedInterviewsStore[idx].interviewStatus === 'Cancelled') {
    throw new Error('Cannot submit a decision for a cancelled interview');
  }
  const updated: LeaderAssignedInterviewItem = {
    ...assignedInterviewsStore[idx],
    myDecision: payload.decision,
    myNotes: (payload.notes || '').trim(),
    interviewStatus: 'Completed',
  };
  assignedInterviewsStore[idx] = updated;
  return {
    ...updated,
    interviewScheduledBy: { ...updated.interviewScheduledBy },
    interviewers: updated.interviewers.map(p => ({ ...p })),
  };
};

// ---------------- Batch 4: Leader Profile ----------------
export const getLeaderProfileMock = async (
  name?: string,
  email?: string,
  role?: string,
  position?: string,
): Promise<EmployeeProfile> => {
  await delay();
  if (name) leaderProfileStore.name = name;
  if (email) leaderProfileStore.email = email;
  if (role) leaderProfileStore.role = role;
  if (position) leaderProfileStore.position = position;
  return {
    ...leaderProfileStore,
    documents: leaderProfileStore.documents
      ? { ...leaderProfileStore.documents }
      : undefined,
  };
};

export const updateLeaderProfileMock = async (payload: {
  phone?: string;
  address?: string;
  bankIFSC?: string;
  bankAccountNumber?: string;
  isMarried?: boolean;
  marriageAnniversary?: string | null;
  stagedFiles?: Partial<Record<EmployeeDocumentKey, string | null>>;
}): Promise<{ message: string; user: EmployeeProfile }> => {
  await delay();
  const nextDocs = { ...(leaderProfileStore.documents || {}) };
  if (payload.bankIFSC !== undefined) {
    nextDocs.bankIFSC = payload.bankIFSC.trim().toUpperCase();
  }
  if (payload.bankAccountNumber !== undefined) {
    nextDocs.bankAccountNumber = payload.bankAccountNumber.trim();
  }
  if (payload.stagedFiles) {
    (Object.keys(payload.stagedFiles) as EmployeeDocumentKey[]).forEach(key => {
      const filename = payload.stagedFiles?.[key];
      if (filename) {
        nextDocs[key] = {
          path: `https://ik.imagekit.io/qirotech/leader/${encodeURIComponent(filename)}`,
          verified: false,
          uploadedAt: new Date().toISOString(),
        };
      }
    });
  }

  leaderProfileStore = {
    ...leaderProfileStore,
    phone: payload.phone !== undefined ? payload.phone.trim() : leaderProfileStore.phone,
    address:
      payload.address !== undefined ? payload.address.trim() : leaderProfileStore.address,
    bankIFSC: nextDocs.bankIFSC,
    bankAccount: nextDocs.bankAccountNumber,
    isMarried:
      payload.isMarried !== undefined
        ? payload.isMarried
        : leaderProfileStore.isMarried,
    marriageAnniversary:
      payload.isMarried === false
        ? null
        : payload.marriageAnniversary !== undefined
          ? payload.marriageAnniversary
          : leaderProfileStore.marriageAnniversary,
    documents: nextDocs,
  };

  return {
    message: 'Profile updated successfully',
    user: {
      ...leaderProfileStore,
      documents: { ...nextDocs },
    },
  };
};

// ---------------- Leader Issues (Batch 1 Updated Website Parity) ----------------
const LEADER_ISSUE_RECIPIENTS: IssueRecipient[] = [
  { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead', position: 'Tech Lead' },
  { _id: 'u-lead-01', name: 'Aarav Mehta', role: 'team_lead', position: 'Team Lead' },
  { _id: 'u-mgr-01', name: 'Sanjay Kapoor', role: 'manager', position: 'Manager' },
  { _id: 'u-admin-01', name: 'Vikram Rao', role: 'admin', position: 'Admin' },
];

const createInitialLeaderIssues = (): EmployeeIssueRecord[] => [
  {
    _id: 'ldr-iss-1',
    title: 'CI Build Timeout on Android Release',
    description: 'Gradle bundle release times out during ImageKit SDK packaging.',
    category: 'Blocker',
    priority: 'High',
    status: 'In Progress',
    raisedBy: { _id: 'emp-101', name: 'Om Ganesh Bite', role: 'employee' },
    assignedTo: LEADER_ISSUE_RECIPIENTS[0],
    project: { _id: 'ldr-proj-1', name: 'Qirotec HRMS Mobile App' },
    attachments: [],
    comments: [
      {
        _id: 'ldr-ic-1',
        author: { _id: 'u-techlead-01', name: 'Kunal Joshi', role: 'tech_lead' },
        message: 'Increasing Gradle daemon heap to 4GB.',
        createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
      },
    ],
    createdAt: new Date(Date.now() - 7200 * 1000).toISOString(),
  },
  {
    _id: 'ldr-iss-2',
    title: 'Staging VPN Access Needed for QA',
    description: 'New QA engineer needs staging MongoDB read access.',
    category: 'Access Issue',
    priority: 'Medium',
    status: 'Open',
    raisedBy: { _id: 'emp-103', name: 'Rohan Kulkarni', role: 'employee' },
    assignedTo: LEADER_ISSUE_RECIPIENTS[1],
    project: { _id: 'ldr-proj-2', name: 'Payroll Compliance Engine' },
    attachments: [],
    comments: [],
    createdAt: new Date(Date.now() - 10800 * 1000).toISOString(),
  },
];

let leaderIssuesStore: EmployeeIssueRecord[] = createInitialLeaderIssues();

export const getLeaderIssueRecipientsMock = async (): Promise<IssueRecipient[]> => {
  await delay(50);
  return LEADER_ISSUE_RECIPIENTS.map(r => ({ ...r }));
};

export const getLeaderIssuesMock = async (): Promise<EmployeeIssueRecord[]> => {
  await delay();
  return leaderIssuesStore.map(issue => ({
    ...issue,
    assignedTo: issue.assignedTo ? { ...issue.assignedTo } : undefined,
    raisedBy: issue.raisedBy ? { ...issue.raisedBy } : undefined,
    project: issue.project ? { ...issue.project } : undefined,
    attachments: issue.attachments ? issue.attachments.map(a => ({ ...a })) : [],
    comments: issue.comments ? issue.comments.map(c => ({ ...c, author: { ...c.author } })) : [],
  }));
};

export const createLeaderIssueMock = async (payload: {
  title: string;
  description: string;
  assignedToId?: string;
  category?: IssueCategory;
  priority?: IssuePriority;
  projectId?: string;
  attachments?: IssueAttachment[];
}): Promise<EmployeeIssueRecord> => {
  await delay();
  if (!payload.title.trim() || !payload.description.trim()) {
    throw new Error('Issue title and description are required.');
  }
  const recipient = payload.assignedToId
    ? LEADER_ISSUE_RECIPIENTS.find(r => r._id === payload.assignedToId)
    : undefined;
  const linkedProject = payload.projectId
    ? projectsStore.find(p => p._id === payload.projectId)
    : undefined;

  const created: EmployeeIssueRecord = {
    _id: `ldr-iss-${Date.now()}`,
    title: payload.title.trim(),
    description: payload.description.trim(),
    category: payload.category || 'Bug / Error',
    priority: payload.priority || 'Medium',
    status: 'Open',
    raisedBy: { _id: 'u-leader-01', name: 'Aarav Mehta', role: 'team_lead' },
    assignedTo: recipient ? { ...recipient } : undefined,
    project: linkedProject ? { _id: linkedProject._id, name: linkedProject.name } : undefined,
    attachments: payload.attachments ? payload.attachments.map(a => ({ ...a })) : [],
    comments: [],
    createdAt: new Date().toISOString(),
  };
  leaderIssuesStore = [created, ...leaderIssuesStore];
  return { ...created };
};

export const updateLeaderIssueMock = async (
  issueId: string,
  payload: { status?: IssueStatus; comment?: string; authorName?: string },
): Promise<EmployeeIssueRecord> => {
  await delay();
  const idx = leaderIssuesStore.findIndex(i => i._id === issueId);
  if (idx === -1) throw new Error('Issue not found');
  const existing = leaderIssuesStore[idx];
  const nextComments = [...(existing.comments || [])];
  if (payload.comment && payload.comment.trim()) {
    nextComments.push({
      _id: `ldr-ic-${Date.now()}`,
      author: { _id: 'u-leader-01', name: payload.authorName || 'Aarav Mehta', role: 'team_lead' },
      message: payload.comment.trim(),
      createdAt: new Date().toISOString(),
    });
  }
  const updated: EmployeeIssueRecord = {
    ...existing,
    status: payload.status || existing.status,
    comments: nextComments,
  };
  leaderIssuesStore[idx] = updated;
  return { ...updated };
};

export const deleteLeaderIssueMock = async (issueId: string): Promise<void> => {
  await delay();
  leaderIssuesStore = leaderIssuesStore.filter(i => i._id !== issueId);
};
