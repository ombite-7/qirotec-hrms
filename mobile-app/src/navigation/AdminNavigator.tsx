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
import {
  ADMIN_DRAWER_ITEMS,
  AdminDrawer,
  AdminWorkspaceRoute,
} from '../components/admin/AdminDrawer';
import {
  CalendarIcon,
  ClockIcon,
  HomeIcon,
  MoreGridIcon,
  UsersIcon,
} from '../components/common/AppIcons';
import { EmployeeHeader } from '../components/common/EmployeeHeader';
import { ToastBanner, ToastState } from '../components/common/ToastBanner';
import { AdminAttendanceScreen } from '../screens/admin/AdminAttendanceScreen';
import {
  AdminDashboardScreen,
  AdminNavFilter,
} from '../screens/admin/AdminDashboardScreen';
import { AdminEmployeeManagementScreen } from '../screens/admin/AdminEmployeeManagementScreen';
import { AdminHolidayCalendarScreen } from '../screens/admin/AdminHolidayCalendarScreen';
import { AdminLeavesScreen } from '../screens/admin/AdminLeavesScreen';
import { AdminProjectsScreen } from '../screens/admin/AdminProjectsScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { AdminTasksScreen } from '../screens/admin/AdminTasksScreen';
import { AdminTeamsScreen } from '../screens/admin/AdminTeamsScreen';
import { AdminVacanciesScreen } from '../screens/admin/AdminVacanciesScreen';
import { EmployeeNotificationsScreen } from '../screens/employee/EmployeeNotificationsScreen';
import { HRGenerateLetterScreen } from '../screens/hr/HRGenerateLetterScreen';
import { HRHiringScreen } from '../screens/hr/HRHiringScreen';
import { HRProfileScreen } from '../screens/hr/HRProfileScreen';
import { HRProfileVerificationScreen } from '../screens/hr/HRProfileVerificationScreen';
import { HRSalaryScreen } from '../screens/hr/HRSalaryScreen';
import { HRWorkLogsScreen } from '../screens/hr/HRWorkLogsScreen';
import {
  getAdminDashboardSummaryApi,
  getAdminEligibleInterviewersApi,
  getAdminHiringCandidatesApi,
  getAdminHiringVacanciesForPipelineApi,
  getAdminLetterUsersApi,
  getAdminSalariesApi,
  getAdminSentLettersApi,
  getAdminVerificationUsersApi,
  getAdminWorkLogUsersApi,
  getAdminWorkLogsApi,
  assignAdminInterviewersApi,
  calculateAdminSalaryApi,
  createAdminHiringCandidateApi,
  creditAdminSalaryApi,
  downloadAdminPayslipPdfApi,
  exportAdminLetterDocApi,
  exportAdminLetterPdfApi,
  parseAdminResumeApi,
  sendAdminHiringEmailApi,
  sendAdminLetterApi,
  updateAdminHiringCandidateApi,
  verifyAdminUserDocumentApi,
} from '../services/api/adminApi';
import {
  getManagerProfileApi,
  pickManagerProfileDocumentApi,
  updateManagerProfileApi,
} from '../services/api/managerApi';
import {
  getNotificationsApi,
  LiveEmployeeNotification,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  subscribeNewNotifications,
} from '../services/api/notificationsApi';
import { useOptionalAuth } from '../contexts/AuthContext';
import { logout as apiLogout } from '../services/api/authApi';
import { AuthSession } from '../services/mockAuthService';
import { socketService } from '../services/socket/socketService';
import { EmployeeNotification } from '../services/mockEmployeeService';
import { colors } from '../theme/colors';
import { createThemedStyles } from '../theme/themedStyles';

type PrimaryAdminBottomKey =
  | 'Dashboard'
  | 'Employee Management'
  | 'Attendance'
  | 'Holiday Calendar'
  | 'More';

interface AdminNavigatorProps {
  session: AuthSession;
  onLogout: () => void;
}

const PRIMARY_TABS: { key: PrimaryAdminBottomKey; label: string }[] = [
  { key: 'Dashboard', label: 'Dashboard' },
  { key: 'Employee Management', label: 'Users' },
  { key: 'Attendance', label: 'Attendance' },
  { key: 'Holiday Calendar', label: 'Holidays' },
  { key: 'More', label: 'More' },
];

const MORE_ADMIN_SUBTITLES: Partial<Record<AdminWorkspaceRoute, string>> = {
  Profile: 'Personal info, financial profile & 9 KYC documents.',
  Leaves: 'Org-wide leave approvals and leave-allowance editor.',
  'Salary Management': 'Payroll calculation, credits and payslips.',
  Teams: 'Read-only view of teams, leads, members and projects.',
  Projects: 'Read-only view of project status, progress and teams.',
  Tasks: 'Read-only view of all tasks and delayed tasks.',
  'Work Activity Logs': 'Read-only daily employee work activity timeline.',
  'Profile Verification': 'Verify, reject or unverify employee & leader documents.',
  'Generate Letter': 'Full-Time & Intern letter generation and dispatch.',
  'Hiring & Vacancies': 'Read-only view of open and closed vacancies.',
  Hiring: 'Candidate pipeline, resume parsing, panels and emails.',
  Reports: 'Attendance, Tasks, Delays and User Data reports.',
};

const renderBottomIcon = (key: PrimaryAdminBottomKey, active: boolean) => {
  const c = active ? colors.primary : colors.textMuted;
  switch (key) {
    case 'Dashboard':
      return <HomeIcon size={18} color={c} />;
    case 'Employee Management':
      return <UsersIcon size={18} color={c} />;
    case 'Attendance':
      return <ClockIcon size={18} color={c} />;
    case 'Holiday Calendar':
      return <CalendarIcon size={18} color={c} />;
    case 'More':
    default:
      return <MoreGridIcon size={18} color={c} />;
  }
};

export const AdminNavigator: React.FC<AdminNavigatorProps> = ({
  session,
  onLogout,
}) => {
  const styles = getStyles();
  const [activeTab, setActiveTab] = useState<AdminWorkspaceRoute>('Dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const [empRoleFilter, setEmpRoleFilter] = useState('');
  const [empPosFilter, setEmpPosFilter] = useState('');
  const [attStatusFilter, setAttStatusFilter] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('All');
  const [taskStatusFilter, setTaskStatusFilter] = useState('All');
  const [verifStatusFilter, setVerifStatusFilter] = useState('all');
  const [verifUserId, setVerifUserId] = useState('');
  const [verifDocType, setVerifDocType] = useState('');

  const [notifications, setNotifications] = useState<LiveEmployeeNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (type: 'success' | 'error' | 'info', message: string) => {
      setToast({ id: Date.now(), type, message });
    },
    [],
  );

  const loadNotifications = useCallback(async () => {
    if (!session.id) return;
    setNotifLoading(true);
    try {
      const list = await getNotificationsApi(session.id);
      setNotifications(list);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to load notifications');
    } finally {
      setNotifLoading(false);
    }
  }, [session.id, showToast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const unsubscribe = subscribeNewNotifications(incoming => {
      setNotifications(prev => {
        if (prev.some(item => item._id === incoming._id)) {
          return prev;
        }
        return [incoming, ...prev];
      });
    });
    return () => {
      unsubscribe();
    };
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
    (tab: AdminWorkspaceRoute, filter?: AdminNavFilter) => {
      if (tab === 'Employee Management') {
        setEmpRoleFilter(filter?.role || '');
        setEmpPosFilter(filter?.position || '');
      }
      if (tab === 'Attendance') {
        setAttStatusFilter(filter?.attendanceStatus || '');
      }
      if (tab === 'Leaves') {
        setLeaveStatusFilter(filter?.leaveStatus || '');
      }
      if (tab === 'Projects') {
        setProjectStatusFilter(filter?.projectStatus || 'All');
      }
      if (tab === 'Tasks') {
        setTaskStatusFilter(filter?.taskStatus || 'All');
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

  // Admin deep links matching frontend/src/utils/notificationNavigation.js
  const handleNotificationNavigate = useCallback(
    (notif: EmployeeNotification) => {
      const liveNotif = notif as LiveEmployeeNotification;
      const msg = (liveNotif.message || '').toLowerCase();
      if (/\b(check(?:ed)?\s*(?:in|out)|attendance)\b/.test(msg)) {
        handleNavigateTab('Attendance');
      } else if (/\bleave\b/.test(msg)) {
        handleNavigateTab('Leaves');
      } else if (/\btask\b/.test(msg)) {
        handleNavigateTab('Tasks');
      } else if (/\b(document|profile|verification)\b/.test(msg)) {
        setVerifUserId(liveNotif.relatedUser || '');
        setVerifDocType(liveNotif.documentTypes?.[0] || '');
        handleNavigateTab('Profile Verification');
      } else if (/\bbreak\b/.test(msg)) {
        handleNavigateTab('Work Activity Logs');
      } else if (/\b(hiring|vacancy|candidate)\b/.test(msg)) {
        handleNavigateTab('Hiring & Vacancies');
      } else if (/\bsalary\b/.test(msg)) {
        handleNavigateTab('Salary Management');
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
          prev.map(item =>
            item._id === id ? { ...item, readStatus: true } : item,
          ),
        );
      } catch (err: any) {
        showToast('error', err?.message || 'Failed to mark notification as read');
      }
    },
    [showToast],
  );

  const handleMarkAllRead = useCallback(async () => {
    if (!session.id) return;
    try {
      await markAllNotificationsReadApi(session.id);
      setNotifications(prev => prev.map(item => ({ ...item, readStatus: true })));
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to mark notifications as read');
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
    activeTab !== 'Employee Management' &&
    activeTab !== 'Attendance' &&
    activeTab !== 'Holiday Calendar';

  const moreItems = ADMIN_DRAWER_ITEMS.filter(
    i =>
      i.id !== 'Dashboard' &&
      i.id !== 'Employee Management' &&
      i.id !== 'Attendance' &&
      i.id !== 'Holiday Calendar',
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return (
          <AdminDashboardScreen
            userName={session.name}
            onNavigateTab={handleNavigateTab}
            onShowToast={showToast}
            getSummaryFn={getAdminDashboardSummaryApi}
          />
        );
      case 'Employee Management':
        return (
          <AdminEmployeeManagementScreen
            initialRole={empRoleFilter}
            initialPosition={empPosFilter}
            showManagerInDirectory
            onClearFilter={() => {
              setEmpRoleFilter('');
              setEmpPosFilter('');
            }}
            onShowToast={showToast}
          />
        );
      case 'Attendance':
        return (
          <AdminAttendanceScreen
            initialStatus={attStatusFilter}
            onShowToast={showToast}
          />
        );
      case 'Holiday Calendar':
        return <AdminHolidayCalendarScreen onShowToast={showToast} />;
      case 'Leaves':
        return (
          <AdminLeavesScreen
            initialStatus={leaveStatusFilter}
            onClearFilter={() => setLeaveStatusFilter('')}
            onShowToast={showToast}
          />
        );
      case 'Teams':
        return <AdminTeamsScreen onShowToast={showToast} />;
      case 'Projects':
        return (
          <AdminProjectsScreen
            initialStatus={projectStatusFilter}
            onShowToast={showToast}
          />
        );
      case 'Tasks':
        return (
          <AdminTasksScreen
            initialStatus={taskStatusFilter}
            onShowToast={showToast}
          />
        );
      case 'Hiring & Vacancies':
        return <AdminVacanciesScreen onShowToast={showToast} />;
      case 'Reports':
        return <AdminReportsScreen onShowToast={showToast} />;
      case 'Salary Management':
        return (
          <HRSalaryScreen
            onShowToast={showToast}
            getSalariesFn={getAdminSalariesApi}
            calculateSalaryFn={calculateAdminSalaryApi}
            creditSalaryFn={creditAdminSalaryApi}
            downloadPayslipFn={downloadAdminPayslipPdfApi}
          />
        );
      case 'Work Activity Logs':
        return (
          <HRWorkLogsScreen
            onShowToast={showToast}
            readOnlyNotice="Read-only view for Admin — work activity log mutations are restricted."
            getWorkLogsFn={getAdminWorkLogsApi}
            getUsersFn={getAdminWorkLogUsersApi}
          />
        );
      case 'Profile Verification':
        return (
          <HRProfileVerificationScreen
            initialStatus={verifStatusFilter}
            initialUserId={verifUserId}
            initialDocumentType={verifDocType}
            onShowToast={showToast}
            getUsersFn={getAdminVerificationUsersApi}
            verifyDocFn={verifyAdminUserDocumentApi}
          />
        );
      case 'Generate Letter':
        return (
          <HRGenerateLetterScreen
            onShowToast={showToast}
            getUsersFn={getAdminLetterUsersApi}
            getSentLettersFn={getAdminSentLettersApi}
            sendLetterFn={sendAdminLetterApi}
            exportLetterPdfFn={exportAdminLetterPdfApi}
            exportLetterDocFn={exportAdminLetterDocApi}
          />
        );
      case 'Hiring':
        return (
          <HRHiringScreen
            onShowToast={showToast}
            getCandidatesFn={getAdminHiringCandidatesApi}
            getVacanciesFn={getAdminHiringVacanciesForPipelineApi}
            getInterviewersFn={getAdminEligibleInterviewersApi}
            parseResumeFn={parseAdminResumeApi}
            createCandidateFn={createAdminHiringCandidateApi}
            updateCandidateFn={updateAdminHiringCandidateApi}
            assignInterviewersFn={assignAdminInterviewersApi}
            sendEmailFn={sendAdminHiringEmailApi}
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
        screenTitle={activeTab === 'Leaves' ? 'Leave Management' : activeTab}
        notifications={notifications}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onNotificationNavigate={handleNotificationNavigate}
        onViewAllNotifications={() => handleNavigateTab('Notifications')}
        onProfileClick={() => handleNavigateTab('Profile')}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLogout={handleLogout}
      />

      <AdminDrawer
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
              testID={`admin-bottom-tab-${tab.key}`}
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
            <Text style={styles.sheetTitle}>Admin Modules</Text>
            <ScrollView>
              {moreItems.map(item => {
                const selected = activeTab === item.id;
                const subText = MORE_ADMIN_SUBTITLES[item.id];
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleNavigateTab(item.id)}
                    testID={`admin-more-${item.id}`}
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
