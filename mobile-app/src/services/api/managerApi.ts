import { WorkLogEntry } from '../mockEmployeeService';
import {
  HRDocumentKey,
  HRProfileData,
  HRSalaryRecord,
  HRVerificationDoc,
  HRVerificationUser,
  HRWorkLogRecord,
  HR_DOCUMENT_LABELS,
} from '../mockHRService';
import {
  AdminAttendanceRow,
  AdminDashboardSummary,
  AdminLeaveRecord,
  AdminManagedUser,
} from '../mockAdminService';
import {
  AdminPresenceReportWithDetails,
  AdminReportingAuthorityOption,
  AdminUserFullViewResponse,
  approveAdminLeaveApi,
  assignAdminInterviewersApi,
  calculateAdminSalaryApi,
  createAdminHiringCandidateApi,
  createAdminManagedUserApi,
  creditAdminSalaryApi,
  deleteAdminManagedUserApi,
  downloadAdminPayslipPdfApi,
  exportAdminLetterDocApi,
  exportAdminLetterPdfApi,
  getAdminAttendanceByDateApi,
  getAdminDashboardSummaryApi,
  getAdminEligibleInterviewersApi,
  getAdminHiringCandidatesApi,
  getAdminHiringVacanciesForPipelineApi,
  getAdminLeavesApi,
  getAdminManagedUsersApi,
  getAdminPresenceReportApi,
  getAdminProjectsApi,
  getAdminReportingAuthoritiesApi,
  getAdminSalariesApi,
  getAdminSentLettersApi,
  getAdminUserFullViewApi,
  getAdminUserLeaveAllowanceApi,
  getAdminVerificationUsersApi,
  getAdminWorkLogsApi,
  parseAdminResumeApi,
  rejectAdminLeaveApi,
  sendAdminHiringEmailApi,
  sendAdminLetterApi,
  updateAdminHiringCandidateApi,
  updateAdminManagedUserApi,
  updateAdminUserLeaveAllowanceApi,
  verifyAdminUserDocumentApi,
} from './adminApi';
import { apiClient } from './apiClient';
import { PickedDocumentFile, pickDocumentFiles } from '../file/androidFileService';

const isManagerVisibleRole = (role?: string) =>
  role !== 'admin' && role !== 'manager';

const assertManagerEditableRole = (role?: string) => {
  if (role === 'admin' || role === 'manager') {
    throw new Error('Manager cannot create or modify Admin or Manager accounts.');
  }
};

// ---------------- Manager Batch 1.1: Dashboard ----------------

/**
 * Fetches Manager Dashboard KPIs, Position Distribution, Project Summary, and
 * Leave Requests, scoping user counts to Manager-visible roles (excluding
 * Admin and Manager accounts).
 */
export const getManagerDashboardSummaryApi =
  async (): Promise<AdminDashboardSummary> => {
    const [summary, visibleUsers] = await Promise.all([
      getAdminDashboardSummaryApi(),
      getManagerManagedUsersApi(),
    ]);

    const positionMap = new Map<string, number>();
    visibleUsers.forEach(u => {
      const pos = (u.position || 'Employee').trim() || 'Employee';
      positionMap.set(pos, (positionMap.get(pos) || 0) + 1);
    });
    const totalVisible = visibleUsers.length;
    const positionDistribution = Array.from(positionMap.entries())
      .map(([position, count]) => ({
        position,
        count,
        percentage: totalVisible ? Math.round((count / totalVisible) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return {
      ...summary,
      totalManagers: 0,
      positionDistribution,
    };
  };

// ---------------- Manager Batch 1.2: Attendance & Presence Report ----------------

export const getManagerAttendanceByDateApi = async (
  dateStr?: string,
): Promise<AdminAttendanceRow[]> => {
  const rows = await getAdminAttendanceByDateApi(dateStr);
  return rows.filter(r => isManagerVisibleRole(r.user?.role));
};

export const getManagerPresenceReportApi = async (
  startDate?: string,
  endDate?: string,
): Promise<AdminPresenceReportWithDetails> =>
  getAdminPresenceReportApi(startDate, endDate);

// ---------------- Manager Batch 1.3: Employee Management ----------------

/**
 * Fetches users visible to Manager (HR, Team Lead, Tech Lead, Employee only).
 * Admin and Manager accounts are strictly excluded (`denyManagerAdminManagement`).
 */
export const getManagerManagedUsersApi = async (): Promise<
  AdminManagedUser[]
> => {
  const users = await getAdminManagedUsersApi();
  return users.filter(u => isManagerVisibleRole(u.role));
};

export const getManagerReportingAuthoritiesApi = async (): Promise<
  AdminReportingAuthorityOption[]
> => getAdminReportingAuthoritiesApi();

export const createManagerManagedUserApi = async (
  payload: Parameters<typeof createAdminManagedUserApi>[0],
): Promise<AdminManagedUser> => {
  assertManagerEditableRole(payload.role);
  return createAdminManagedUserApi(payload);
};

export const updateManagerManagedUserApi = async (
  id: string,
  payload: Parameters<typeof updateAdminManagedUserApi>[1],
): Promise<AdminManagedUser> => {
  assertManagerEditableRole(payload.role);
  return updateAdminManagedUserApi(id, payload);
};

export const deleteManagerManagedUserApi = async (id: string): Promise<void> =>
  deleteAdminManagedUserApi(id);

export const getManagerUserFullViewApi = async (
  id: string,
): Promise<AdminUserFullViewResponse> => {
  const view = await getAdminUserFullViewApi(id);
  if (!isManagerVisibleRole(view.user?.role)) {
    throw new Error('Manager cannot view Admin or Manager profiles.');
  }
  return view;
};

// ---------------- Manager Batch 1.4: Editable Work Activity Logs ----------------

export const getManagerWorkLogsApi = async (
  dateStr?: string,
  userId?: string,
): Promise<HRWorkLogRecord[]> => getAdminWorkLogsApi(dateStr, userId);

export const getManagerWorkLogUsersApi = async (): Promise<
  Array<{ _id: string; name: string }>
> => {
  const users = await getManagerManagedUsersApi();
  return users.map(u => ({ _id: u._id, name: u.name }));
};

export const getManagerWorkLogProjectsApi = async (): Promise<
  Array<{ _id: string; name: string }>
> => {
  const projects = await getAdminProjectsApi();
  return projects.map(p => ({ _id: p._id, name: p.name }));
};

/**
 * Updates a work log entry via `PUT /api/admin/work-logs/:userId/:entryId`.
 */
export const updateManagerWorkLogEntryApi = async (
  userId: string,
  entryId: string,
  payload: {
    timeSlot: string;
    activity: string;
    projectId?: string;
    status: WorkLogEntry['status'];
    linkUrl?: string;
  },
): Promise<WorkLogEntry> => {
  if (!payload.activity.trim()) {
    throw new Error('Activity description is required.');
  }
  const res = await apiClient.put<{ entry?: WorkLogEntry } & WorkLogEntry>(
    `/admin/work-logs/${encodeURIComponent(userId)}/${encodeURIComponent(entryId)}`,
    {
      timeSlot: payload.timeSlot,
      activity: payload.activity.trim(),
      projectId: payload.projectId || undefined,
      status: payload.status,
      linkUrl: payload.linkUrl || undefined,
    },
  );
  return res?.entry || res;
};

// ---------------- Manager Batch 1.5: Salary ----------------

export const getManagerSalariesApi = async (): Promise<HRSalaryRecord[]> => {
  const [salaries, visibleUsers] = await Promise.all([
    getAdminSalariesApi(),
    getManagerManagedUsersApi(),
  ]);
  const visibleIds = new Set(visibleUsers.map(u => u._id));
  return salaries.filter(s => visibleIds.has(s.userId));
};

export const calculateManagerSalaryApi = async (
  salaryId: string,
  payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
): Promise<HRSalaryRecord> => calculateAdminSalaryApi(salaryId, payload);

export const creditManagerSalaryApi = async (
  salaryId: string,
  bonus = 0,
): Promise<HRSalaryRecord> => creditAdminSalaryApi(salaryId, bonus);

export const downloadManagerPayslipPdfApi = async (
  record: HRSalaryRecord,
): Promise<{ filePath: string; shared: boolean }> =>
  downloadAdminPayslipPdfApi(record);

// ---------------- Manager Batch 2.1: Leave Management ----------------

export const getManagerLeavesApi = async (): Promise<AdminLeaveRecord[]> => {
  const leaves = await getAdminLeavesApi();
  return leaves.filter(l => isManagerVisibleRole(l.role));
};

export const approveManagerLeaveApi = async (
  leaveId: string,
  remarks?: string,
): Promise<AdminLeaveRecord> => approveAdminLeaveApi(leaveId, remarks);

export const rejectManagerLeaveApi = async (
  leaveId: string,
  remarks?: string,
): Promise<AdminLeaveRecord> => rejectAdminLeaveApi(leaveId, remarks);

export const getManagerUserLeaveAllowanceApi = async (
  userId: string,
): Promise<number> => getAdminUserLeaveAllowanceApi(userId);

export const updateManagerUserLeaveAllowanceApi = async (
  userId: string,
  leaveAllowance: number,
): Promise<number> => updateAdminUserLeaveAllowanceApi(userId, leaveAllowance);

// ---------------- Manager Batch 2.2: Generate Letter ----------------

export const getManagerLetterUsersApi = async (): Promise<
  Array<{ _id: string; name: string; email: string; salary: number }>
> => {
  const users = await getManagerManagedUsersApi();
  return users.map(u => ({
    _id: u._id,
    name: u.name,
    email: u.email,
    salary: u.salary,
  }));
};

export const getManagerSentLettersApi = getAdminSentLettersApi;
export const sendManagerLetterApi = sendAdminLetterApi;
export const exportManagerLetterPdfApi = exportAdminLetterPdfApi;
export const exportManagerLetterDocApi = exportAdminLetterDocApi;

// ---------------- Manager Batch 2.3: Hiring Pipeline ----------------

export const getManagerHiringCandidatesApi = getAdminHiringCandidatesApi;
export const getManagerHiringVacanciesApi = getAdminHiringVacanciesForPipelineApi;
export const getManagerEligibleInterviewersApi = getAdminEligibleInterviewersApi;
export const parseManagerResumeApi = parseAdminResumeApi;
export const createManagerHiringCandidateApi = createAdminHiringCandidateApi;
export const updateManagerHiringCandidateApi = updateAdminHiringCandidateApi;
export const assignManagerInterviewersApi = assignAdminInterviewersApi;
export const sendManagerHiringEmailApi = sendAdminHiringEmailApi;

// ---------------- Manager Batch 2.4: Profile Verification ----------------

export const getManagerVerificationUsersApi = async (): Promise<
  HRVerificationUser[]
> => {
  const users = await getAdminVerificationUsersApi();
  return users.filter(u => isManagerVisibleRole(u.role));
};

export const verifyManagerUserDocumentApi = verifyAdminUserDocumentApi;

// ---------------- Manager Batch 2.5: Profile ----------------

interface BackendManagerProfileDoc {
  path?: string;
  verified?: boolean;
  rejectionReason?: string;
}

interface BackendManagerProfileUser {
  _id: string;
  name?: string;
  email?: string;
  employeeId?: string;
  department?: string;
  position?: string;
  role?: string;
  phone?: string;
  address?: string;
  bankName?: string;
  bankIFSC?: string;
  bankAccountNumber?: string;
  panNumber?: string;
  pfNumber?: string;
  uanNumber?: string;
  isMarried?: boolean;
  marriageAnniversary?: string;
  profileVerified?: boolean;
  reportingManager?: { name?: string; position?: string } | null;
  administrativeReporting?: { name?: string; position?: string } | null;
  documents?: Partial<Record<HRDocumentKey, BackendManagerProfileDoc>> & {
    bankName?: string;
    bankIFSC?: string;
    bankAccountNumber?: string;
    panNumber?: string;
    pfNumber?: string;
    uanNumber?: string;
  };
}

const mapManagerProfile = (u: BackendManagerProfileUser): HRProfileData => {
  const keys = Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[];
  const documents = {} as Record<HRDocumentKey, HRVerificationDoc>;
  keys.forEach(k => {
    const d = u.documents?.[k];
    documents[k] = {
      path: d?.path || undefined,
      verified: Boolean(d?.verified),
      rejectionReason: d?.rejectionReason || undefined,
    };
  });

  return {
    _id: String(u._id || ''),
    name: String(u.name || 'Manager'),
    email: String(u.email || ''),
    employeeId: String(u.employeeId || '—'),
    department: String(u.department || 'Management'),
    position: String(u.position || 'Manager'),
    role: String(u.role || 'manager'),
    phone: String(u.phone || ''),
    address: String(u.address || ''),
    bankName: String(u.bankName || u.documents?.bankName || ''),
    bankIFSC: String(u.bankIFSC || u.documents?.bankIFSC || ''),
    bankAccountNumber: String(
      u.bankAccountNumber || u.documents?.bankAccountNumber || '',
    ),
    panNumber: String(u.panNumber || u.documents?.panNumber || ''),
    pfNumber: String(u.pfNumber || u.documents?.pfNumber || ''),
    uanNumber: String(u.uanNumber || u.documents?.uanNumber || ''),
    isMarried: Boolean(u.isMarried),
    marriageAnniversary: String(u.marriageAnniversary || ''),
    profileVerified: Boolean(u.profileVerified),
    reportingManager: u.reportingManager?.name
      ? {
          name: String(u.reportingManager.name),
          position: String(u.reportingManager.position || ''),
        }
      : undefined,
    administrativeReporting: u.administrativeReporting?.name
      ? {
          name: String(u.administrativeReporting.name),
          position: String(u.administrativeReporting.position || ''),
        }
      : undefined,
    documents,
  };
};

/**
 * Fetches the logged-in Manager's profile via `GET /api/admin/profile`.
 */
export const getManagerProfileApi = async (): Promise<HRProfileData> => {
  const user = await apiClient.get<BackendManagerProfileUser>('/admin/profile');
  return mapManagerProfile(user);
};

/**
 * Opens Android native document picker for KYC document upload on Manager Profile.
 */
export const pickManagerProfileDocumentApi = async (): Promise<
  PickedDocumentFile | null
> => {
  const picked = await pickDocumentFiles(false);
  return picked[0] || null;
};

/**
 * Updates the Manager's profile via `PUT /api/admin/profile` (`multipart/form-data`),
 * preserving exact backend `allowedFields` and document upload field names.
 */
export const updateManagerProfileApi = async (
  patch: Partial<HRProfileData>,
  _uploadedKeys: HRDocumentKey[] = [],
  pickedFiles?: Partial<Record<HRDocumentKey, PickedDocumentFile>>,
): Promise<HRProfileData> => {
  const formData = new FormData();
  if (patch.phone !== undefined) formData.append('phone', patch.phone);
  if (patch.address !== undefined) formData.append('address', patch.address);
  if (patch.bankIFSC !== undefined) formData.append('bankIFSC', patch.bankIFSC);
  if (patch.bankAccountNumber !== undefined) {
    formData.append('bankAccountNumber', patch.bankAccountNumber);
  }

  if (pickedFiles) {
    (Object.keys(pickedFiles) as HRDocumentKey[]).forEach(key => {
      const file = pickedFiles[key];
      if (file?.uri) {
        formData.append(key, {
          uri: file.uri,
          name: file.name,
          type: file.type || 'application/pdf',
        } as unknown as Blob);
      }
    });
  }

  const res = await apiClient.put<{
    message?: string;
    user?: BackendManagerProfileUser;
  }>('/admin/profile', formData);
  if (!res?.user) {
    throw new Error('Invalid profile update response from server');
  }
  return mapManagerProfile(res.user);
};
