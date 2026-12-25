import React, { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePendingPushNavigation } from '../hooks/usePendingPushNavigation';
import { AdminWorkspaceRoute } from '../components/admin/AdminDrawer';
import {
  CalendarIcon,
  ClockIcon,
  HomeIcon,
  MoreGridIcon,
  UsersIcon,
} from '../components/common/AppIcons';
import { EmployeeHeader } from '../components/common/EmployeeHeader';
import { ToastBanner, ToastState } from '../components/common/ToastBanner';
import {
  MANAGER_DRAWER_ITEMS,
  ManagerDrawer,
  ManagerWorkspaceRoute,
} from '../components/manager/ManagerDrawer';
import { AdminAttendanceScreen } from '../screens/admin/AdminAttendanceScreen';
import {
  AdminDashboardScreen,
  AdminNavFilter,
} from '../screens/admin/AdminDashboardScreen';
import { AdminEmployeeManagementScreen } from '../screens/admin/AdminEmployeeManagementScreen';
import { AdminLeavesScreen } from '../screens/admin/AdminLeavesScreen';
import { EmployeeNotificationsScreen } from '../screens/employee/EmployeeNotificationsScreen';
import { HRGenerateLetterScreen } from '../screens/hr/HRGenerateLetterScreen';
import { HRHiringScreen } from '../screens/hr/HRHiringScreen';
import { HRProfileScreen } from '../screens/hr/HRProfileScreen';
import { HRProfileVerificationScreen } from '../screens/hr/HRProfileVerificationScreen';
import { HRSalaryScreen } from '../screens/hr/HRSalaryScreen';
import { ManagerWorkLogsScreen } from '../screens/manager/ManagerWorkLogsScreen';
import { useOptionalAuth } from '../contexts/AuthContext';
import { logout as apiLogout } from '../services/api/authApi';
import { AuthSession } from '../services/mockAuthService';
import { socketService } from '../services/socket/socketService';
import { EmployeeNotification } from '../services/mockEmployeeService';
import {
  approveManagerLeaveApi,
  assignManagerInterviewersApi,
  calculateManagerSalaryApi,
  createManagerHiringCandidateApi,
  createManagerManagedUserApi,
  creditManagerSalaryApi,
  deleteManagerManagedUserApi,
  downloadManagerPayslipPdfApi,
  exportManagerLetterDocApi,
  exportManagerLetterPdfApi,
  getManagerAttendanceByDateApi,
  getManagerDashboardSummaryApi,
  getManagerEligibleInterviewersApi,
  getManagerHiringCandidatesApi,
  getManagerHiringVacanciesApi,
  getManagerLeavesApi,
  getManagerLetterUsersApi,
  getManagerManagedUsersApi,
  getManagerPresenceReportApi,
  getManagerProfileApi,
  getManagerReportingAuthoritiesApi,
  getManagerSalariesApi,
  getManagerSentLettersApi,
  getManagerUserLeaveAllowanceApi,
  getManagerVerificationUsersApi,
  getManagerWorkLogProjectsApi,
  getManagerWorkLogUsersApi,
  getManagerWorkLogsApi,
  parseManagerResumeApi,
  pickManagerProfileDocumentApi,
  rejectManagerLeaveApi,
  sendManagerHiringEmailApi,
  sendManagerLetterApi,
  updateManagerHiringCandidateApi,
  updateManagerManagedUserApi,
  updateManagerProfileApi,
  updateManagerUserLeaveAllowanceApi,
  updateManagerWorkLogEntryApi,
  verifyManagerUserDocumentApi,
} from '../services/api/managerApi';
import {
  getNotificationsApi,
  LiveEmployeeNotification,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  subscribeNewNotifications,
} from '../services/api/notificationsApi';
import { colors } from '../theme/colors';
import { createThemedStyles } from '../theme/themedStyles';

type PrimaryManagerBottomKey =
  | 'Dashboard'
  | 'Attendance'
  | 'Employee Management'
  | 'Work Activity Logs'
  | 'More';

interface ManagerNavigatorProps {
  session: AuthSession;
  onLogout: () => void;
}

const PRIMARY_TABS: { key: PrimaryManagerBottomKey; label: string }[] = [
  { key: 'Dashboard', label: 'Dashboard' },
  { key: 'Attendance', label: 'Attendance' },
  { key: 'Employee Management', label: 'Users' },
  { key: 'Work Activity Logs', label: 'Work Logs' },
  { key: 'More', label: 'More' },
];

const MORE_MANAGER_SUBTITLES: Partial<Record<ManagerWorkspaceRoute, string>> = {
  Salary: 'Payroll calculation, credits and payslips.',
  'Leave Management': 'Org-wide leave approvals and allowance management.',
  'Generate Letter': 'Full-Time & Intern letter generation and dispatch.',
  Hiring: 'Candidate pipeline, resume parsing, panels and emails.',
  'Profile Verification': 'Verify, reject or unverify employee & leader documents.',
  Profile: 'Personal info, financial profile & 9 KYC documents.',
};

const renderBottomIcon = (key: PrimaryManagerBottomKey, active: boolean) => {
  const c = active ? colors.primary : colors.textMuted;
  switch (key) {
    case 'Dashboard':
      return <HomeIcon size={18} color={c} />;
    case 'Attendance':
      return <CalendarIcon size={18} color={c} />;
    case 'Employee Management':
      return <UsersIcon size={18} color={c} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={c} />;
    case 'More':
    default:
      return <MoreGridIcon size={18} color={c} />;
  }
};

export const ManagerNavigator: React.FC<ManagerNavigatorProps> = ({
  session,
  onLogout,
}) => {
  const styles = getStyles();
  const [activeTab, setActiveTab] = useState<ManagerWorkspaceRoute>('Dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const [empRoleFilter, setEmpRoleFilter] = useState('');
  const [empPosFilter, setEmpPosFilter] = useState('');
  const [attStatusFilter, setAttStatusFilter] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('');
  const [verifStatusFilter, setVerifStatusFilter] = useState('all');

  const [notifications, setNotifications] = useState<EmployeeNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error' | 'info', message: string) => {
      setToast({ id: Date.now(), type, message });
    },
    [],
  );

  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const list = await getNotificationsApi(session.id);
      setNotifications(list);
    } catch {
      // Keep existing notifications if refresh fails
    } finally {
      setNotifLoading(false);
    }
  }, [session.id]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const unsubscribe = subscribeNewNotifications(
      (liveNotif: LiveEmployeeNotification) => {
        setNotifications(prev => {
          if (prev.some(n => n._id === liveNotif._id)) return prev;
          return [liveNotif, ...prev];
        });
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (moreOpen) {
        setMoreOpen(false);
        return true;
      }
      if (activeTab !== 'Dashboard') {
        setActiveTab('Dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, drawerOpen, moreOpen]);

  const handleNavigateTab = useCallback(
    (tab: ManagerWorkspaceRoute, filter?: AdminNavFilter) => {
      if (tab === 'Employee Management') {
        if (filter?.role === 'admin' || filter?.role === 'manager') {
          setEmpRoleFilter('');
        } else {
          setEmpRoleFilter(filter?.role || '');
        }
        setEmpPosFilter(filter?.position || '');
      }
      if (tab === 'Attendance') {
        setAttStatusFilter(filter?.attendanceStatus || '');
      }
      if (tab === 'Leave Management') {
        setLeaveStatusFilter(filter?.leaveStatus || '');
      }
      if (tab === 'Profile Verification') {
        setVerifStatusFilter(filter?.verificationStatus || 'all');
      }
      setActiveTab(tab);
      setDrawerOpen(false);
      setMoreOpen(false);
    },
    [],
  );

  // Maps AdminDashboardScreen card routes into ManagerWorkspaceRoute
  const handleDashboardNavigate = useCallback(
    (tab: AdminWorkspaceRoute, filter?: AdminNavFilter) => {
      if (tab === 'Leaves') {
        handleNavigateTab('Leave Management', filter);
        return;
      }
      if (tab === 'Salary Management') {
        handleNavigateTab('Salary', filter);
        return;
      }
      if (
        tab === 'Dashboard' ||
        tab === 'Attendance' ||
        tab === 'Employee Management' ||
        tab === 'Work Activity Logs' ||
        tab === 'Generate Letter' ||
        tab === 'Hiring' ||
        tab === 'Profile Verification'
      ) {
        handleNavigateTab(tab, filter);
        return;
      }
      showToast('info', `${tab} is not available in Manager Panel`);
    },
    [handleNavigateTab, showToast],
  );

  // Manager deep links matching frontend/src/utils/notificationNavigation.js
  const handleNotificationNavigate = useCallback(
    (notif: EmployeeNotification) => {
      const msg = (notif.message || '').toLowerCase();
      if (/\b(check(?:ed)?\s*(?:in|out)|attendance)\b/.test(msg)) {
        handleNavigateTab('Attendance');
      } else if (/\bleave\b/.test(msg)) {
        handleNavigateTab('Leave Management');
      } else if (/\b(document|profile|verification)\b/.test(msg)) {
        handleNavigateTab('Profile Verification');
      } else if (/\bbreak\b/.test(msg)) {
        handleNavigateTab('Work Activity Logs');
      } else if (/\b(hiring|vacancy|candidate)\b/.test(msg)) {
        handleNavigateTab('Hiring');
      } else if (/\bsalary\b/.test(msg)) {
        handleNavigateTab('Salary');
      } else {
        handleNavigateTab('Dashboard');
      }
    },
    [handleNavigateTab],
  );

  usePendingPushNavigation(session.id, handleNotificationNavigate);

  const handleMarkRead = useCallback(
    async (id: string) => {
      try {
        await markNotificationReadApi(id);
        setNotifications(prev =>
          prev.map(n => (n._id === id ? { ...n, isRead: true } : n)),
        );
      } catch (err: any) {
        showToast('error', err?.message || 'Failed to mark notification read');
      }
    },
    [showToast],
  );

  const handleMarkAllRead = useCallback(async () => {
    try {
      await markAllNotificationsReadApi(session.id);
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to mark all notifications read');
    }
  }, [session.id, showToast]);

  const auth = useOptionalAuth();

  const handleLogout = async () => {
    if (!auth) {
      socketService.disconnect();
      await apiLogout();
    }
    await onLogout();
  };

  const isMoreActive =
    activeTab !== 'Dashboard' &&
    activeTab !== 'Attendance' &&
    activeTab !== 'Employee Management' &&
    activeTab !== 'Work Activity Logs';

  const moreItems = MANAGER_DRAWER_ITEMS.filter(
    i =>
      i.id !== 'Dashboard' &&
      i.id !== 'Attendance' &&
      i.id !== 'Employee Management' &&
      i.id !== 'Work Activity Logs',
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return (
          <AdminDashboardScreen
            userName={session.name}
            onNavigateTab={handleDashboardNavigate}
            onShowToast={showToast}
            getSummaryFn={getManagerDashboardSummaryApi}
          />
        );
      case 'Attendance':
        return (
          <AdminAttendanceScreen
            initialStatus={attStatusFilter}
            onShowToast={showToast}
            getAttendanceFn={getManagerAttendanceByDateApi}
            getPresenceReportFn={getManagerPresenceReportApi}
          />
        );
      case 'Employee Management':
        return (
          <AdminEmployeeManagementScreen
            initialRole={empRoleFilter}
            initialPosition={empPosFilter}
            showManagerInDirectory={false}
            excludeAdminAndManagerRoles
            onClearFilter={() => {
              setEmpRoleFilter('');
              setEmpPosFilter('');
            }}
            onShowToast={showToast}
            getUsersFn={getManagerManagedUsersApi}
            getAuthoritiesFn={getManagerReportingAuthoritiesApi}
            createUserFn={createManagerManagedUserApi}
            updateUserFn={updateManagerManagedUserApi}
            deleteUserFn={deleteManagerManagedUserApi}
          />
        );
      case 'Work Activity Logs':
        return (
          <ManagerWorkLogsScreen
            onShowToast={showToast}
            getWorkLogsFn={getManagerWorkLogsApi}
            getUsersFn={getManagerWorkLogUsersApi}
            getProjectsFn={getManagerWorkLogProjectsApi}
            updateWorkLogEntryFn={updateManagerWorkLogEntryApi}
          />
        );
      case 'Salary':
        return (
          <HRSalaryScreen
            onShowToast={showToast}
            getSalariesFn={getManagerSalariesApi}
            calculateSalaryFn={calculateManagerSalaryApi}
            creditSalaryFn={creditManagerSalaryApi}
            downloadPayslipFn={downloadManagerPayslipPdfApi}
          />
        );
      case 'Leave Management':
        return (
          <AdminLeavesScreen
            initialStatus={leaveStatusFilter}
            onClearFilter={() => setLeaveStatusFilter('')}
            onShowToast={showToast}
            getLeavesFn={getManagerLeavesApi}
            approveLeaveFn={approveManagerLeaveApi}
            rejectLeaveFn={rejectManagerLeaveApi}
            getAllowanceFn={getManagerUserLeaveAllowanceApi}
            updateAllowanceFn={updateManagerUserLeaveAllowanceApi}
          />
        );
      case 'Generate Letter':
        return (
          <HRGenerateLetterScreen
            onShowToast={showToast}
            getUsersFn={getManagerLetterUsersApi}
            getSentLettersFn={getManagerSentLettersApi}
            sendLetterFn={sendManagerLetterApi}
            exportLetterPdfFn={exportManagerLetterPdfApi}
            exportLetterDocFn={exportManagerLetterDocApi}
          />
        );
      case 'Hiring':
        return (
          <HRHiringScreen
            onShowToast={showToast}
            getCandidatesFn={getManagerHiringCandidatesApi}
            getVacanciesFn={getManagerHiringVacanciesApi}
            getInterviewersFn={getManagerEligibleInterviewersApi}
            parseResumeFn={parseManagerResumeApi}
            createCandidateFn={createManagerHiringCandidateApi}
            updateCandidateFn={updateManagerHiringCandidateApi}
            assignInterviewersFn={assignManagerInterviewersApi}
            sendEmailFn={sendManagerHiringEmailApi}
          />
        );
      case 'Profile Verification':
        return (
          <HRProfileVerificationScreen
            initialStatus={verifStatusFilter}
            onShowToast={showToast}
            getUsersFn={getManagerVerificationUsersApi}
            verifyDocFn={verifyManagerUserDocumentApi}
          />
        );
      case 'Profile':
        return (
          <HRProfileScreen
            onShowToast={showToast}
            hideOrganizationHierarchy
            getProfileFn={getManagerProfileApi}
            updateProfileFn={updateManagerProfileApi}
            pickDocFn={pickManagerProfileDocumentApi}
          />
        );
      case 'Notifications':
      default:
        return (
          <EmployeeNotificationsScreen
            notifications={notifications}
            loading={notifLoading}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
            onRefresh={loadNotifications}
            onNotificationNavigate={handleNotificationNavigate}
          />
        );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <EmployeeHeader
        userName={session.name}
        userEmail={session.email}
        screenTitle={activeTab}
        notifications={notifications}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onNotificationNavigate={handleNotificationNavigate}
        onViewAllNotifications={() => handleNavigateTab('Notifications')}
        onProfileClick={() => handleNavigateTab('Profile')}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLogout={handleLogout}
      />

      <ManagerDrawer
        visible={drawerOpen}
        activeTab={activeTab}
        userName={session.name}
        userEmail={session.email}
        onSelectTab={tab => handleNavigateTab(tab)}
        onLogout={handleLogout}
        onClose={() => setDrawerOpen(false)}
      />

      <View style={styles.screenHost}>{renderContent()}</View>

      <View style={styles.bottomBar}>
        {PRIMARY_TABS.map(tab => {
          const active =
            tab.key === 'More' ? isMoreActive || moreOpen : activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => {
                if (tab.key === 'More') setMoreOpen(true);
                else handleNavigateTab(tab.key);
              }}
              testID={`manager-bottom-tab-${tab.key}`}
              style={styles.bottomTab}
            >
              {active && <View style={styles.activeIndicator} />}
              {renderBottomIcon(tab.key, active)}
              <Text style={[styles.bottomLabel, active && styles.bottomLabelActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Modal
        visible={moreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setMoreOpen(false)}
          style={styles.moreBackdrop}
        >
          <View style={styles.moreSheet} onStartShouldSetResponder={() => true}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Manager Modules</Text>
            <ScrollView>
              {moreItems.map(item => {
                const selected = activeTab === item.id;
                const subText = MORE_MANAGER_SUBTITLES[item.id];
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleNavigateTab(item.id)}
                    testID={`manager-more-${item.id}`}
                    style={[styles.moreRow, selected && styles.moreRowActive]}
                  >
                    <View style={styles.moreTextWrap}>
                      <Text
                        style={[
                          styles.moreTitle,
                          selected && styles.moreTitleActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {subText ? (
                        <Text
                          style={[
                            styles.moreSub,
                            selected && styles.moreSubActive,
                          ]}
                          numberOfLines={1}
                        >
                          {subText}
                        </Text>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </SafeAreaView>
  );
};

const getStyles = createThemedStyles(() => ({
  safeArea: { flex: 1, backgroundColor: colors.surface },
  screenHost: { flex: 1, backgroundColor: colors.background },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: 4,
    height: 60,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    width: 28,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.primary,
  },
  bottomLabel: { fontSize: 10, fontWeight: '700', color: colors.textMuted },
  bottomLabelActive: { color: colors.primary },
  moreBackdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' },
  moreSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '78%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 17, fontWeight: '900', color: colors.textPrimary, marginBottom: 10 },
  moreRow: {
    padding: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: colors.background,
  },
  moreRowActive: { backgroundColor: colors.primary },
  moreTextWrap: { flex: 1 },
  moreTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  moreTitleActive: { color: '#FFFFFF' },
  moreSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  moreSubActive: { color: 'rgba(255,255,255,0.86)' },
}));
