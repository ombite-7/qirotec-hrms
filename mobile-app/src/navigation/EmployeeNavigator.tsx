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
  AlertTriangleIcon,
  BanknoteIcon,
  BellIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LayersIcon,
  MoreGridIcon,
  UserIcon,
  UsersIcon,
} from '../components/common/AppIcons';
import {
  EmployeeDrawer,
  EmployeeWorkspaceRoute,
} from '../components/common/EmployeeDrawer';
import { EmployeeHeader } from '../components/common/EmployeeHeader';
import { ToastBanner, ToastState } from '../components/common/ToastBanner';
import { EmployeeAttendanceScreen } from '../screens/employee/EmployeeAttendanceScreen';
import { EmployeeContactsScreen } from '../screens/employee/EmployeeContactsScreen';
import { EmployeeDashboardScreen } from '../screens/employee/EmployeeDashboardScreen';
import { EmployeeDocumentsScreen } from '../screens/employee/EmployeeDocumentsScreen';
import { EmployeeHolidaysScreen } from '../screens/employee/EmployeeHolidaysScreen';
import { EmployeeIssuesScreen } from '../screens/employee/EmployeeIssuesScreen';
import { EmployeeLeavesScreen } from '../screens/employee/EmployeeLeavesScreen';
import { EmployeeNotificationsScreen } from '../screens/employee/EmployeeNotificationsScreen';
import { EmployeeProfileScreen } from '../screens/employee/EmployeeProfileScreen';
import { EmployeeProjectsScreen } from '../screens/employee/EmployeeProjectsScreen';
import { EmployeeSalaryScreen } from '../screens/employee/EmployeeSalaryScreen';
import { EmployeeTasksScreen } from '../screens/employee/EmployeeTasksScreen';
import { EmployeeTeamsScreen } from '../screens/employee/EmployeeTeamsScreen';
import { EmployeeWorkLogsScreen } from '../screens/employee/EmployeeWorkLogsScreen';
import { useOptionalAuth } from '../contexts/AuthContext';
import { logout as apiLogout } from '../services/api/authApi';
import { AuthSession } from '../services/mockAuthService';
import { socketService } from '../services/socket/socketService';
import {
  createEmployeeIssueApi,
  getEmployeeIssueRecipientsApi,
  getEmployeeIssuesApi,
  getEmployeeProjectsApi,
  updateEmployeeIssueApi,
} from '../services/api/employeeApi';
import {
  getNotificationsApi,
  LiveEmployeeNotification,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  subscribeNewNotifications,
} from '../services/api/notificationsApi';
import { EmployeeNotification } from '../services/mockEmployeeService';
import { colors } from '../theme/colors';
import { createThemedStyles } from '../theme/themedStyles';

type EmployeeTab = EmployeeWorkspaceRoute;
type PrimaryBottomKey = 'dashboard' | 'attendance' | 'tasks' | 'projects' | 'more';
type MoreRouteId =
  | 'worklogs'
  | 'issues'
  | 'teams'
  | 'contacts'
  | 'notifications'
  | 'profile'
  | 'documents'
  | 'salary'
  | 'leaves'
  | 'holidays';

const renderPrimaryIcon = (key: PrimaryBottomKey, active: boolean) => {
  const iconColor = active ? colors.primary : colors.textMuted;
  switch (key) {
    case 'dashboard':
      return <HomeIcon size={19} color={iconColor} />;
    case 'attendance':
      return <ClockIcon size={19} color={iconColor} />;
    case 'tasks':
      return <CheckSquareIcon size={19} color={iconColor} />;
    case 'projects':
      return <BriefcaseIcon size={19} color={iconColor} />;
    case 'more':
      return <MoreGridIcon size={18} color={iconColor} />;
  }
};

const renderMoreIcon = (tab: MoreRouteId, active: boolean) => {
  const iconColor = active ? '#FFFFFF' : colors.primary;
  switch (tab) {
    case 'worklogs':
      return <ClockIcon size={18} color={iconColor} />;
    case 'issues':
      return <AlertTriangleIcon size={18} color={iconColor} />;
    case 'teams':
      return <LayersIcon size={18} color={iconColor} />;
    case 'contacts':
      return <UsersIcon size={18} color={iconColor} />;
    case 'notifications':
      return <BellIcon size={18} color={iconColor} />;
    case 'profile':
      return <UserIcon size={18} color={iconColor} />;
    case 'documents':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'salary':
      return <BanknoteIcon size={18} color={iconColor} />;
    case 'leaves':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'holidays':
      return <CalendarIcon size={18} color={iconColor} />;
  }
};

const PRIMARY_TABS: { key: PrimaryBottomKey; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'projects', label: 'Projects' },
  { key: 'more', label: 'More' },
];

const MORE_MODULES: {
  id: MoreRouteId;
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'worklogs',
    title: 'Work Activity Logs',
    subtitle: 'Hourly work slots, task/project links & screenshots',
  },
  {
    id: 'issues',
    title: 'Raise Ticket',
    subtitle: 'Raise tickets or blockers to leads & track resolution',
  },
  {
    id: 'teams',
    title: 'My Teams',
    subtitle: 'Team alignment, team architect & collaborators',
  },
  {
    id: 'contacts',
    title: 'Contact Employee',
    subtitle: 'Search colleagues, emails, phones & department directory',
  },
  {
    id: 'notifications',
    title: 'Notifications',
    subtitle: 'Unread alerts, notification history & quick links',
  },
  {
    id: 'profile',
    title: 'My Profile',
    subtitle: 'Personal info, financial credentials & hierarchy',
  },
  {
    id: 'documents',
    title: 'Documents Repository',
    subtitle: 'Identity documents upload, preview & verification status',
  },
  {
    id: 'salary',
    title: 'Salary & Payslips',
    subtitle: 'Annual CTC, monthly salary credits & payslip preview',
  },
  {
    id: 'leaves',
    title: 'Apply Leave',
    subtitle: 'Leave balance, apply leave & edit pending requests',
  },
  {
    id: 'holidays',
    title: 'Holiday Calendar',
    subtitle: 'Statutory company holidays & weekend schedule',
  },
];

const EMPLOYEE_SCREEN_TITLES: Record<EmployeeWorkspaceRoute, string> = {
  dashboard: 'Dashboard',
  attendance: 'Attendance',
  tasks: 'My Tasks',
  projects: 'My Projects',
  teams: 'My Teams',
  worklogs: 'Work Activity Logs',
  issues: 'Raise Ticket',
  leaves: 'Apply Leave',
  holidays: 'Holiday Calendar',
  profile: 'My Profile',
  documents: 'Documents Repository',
  salary: 'Salary & Payslips',
  contacts: 'Contact Employee',
  notifications: 'Notifications',
};

interface EmployeeNavigatorProps {
  session: AuthSession;
  onLogout: () => void;
}

export const EmployeeNavigator: React.FC<EmployeeNavigatorProps> = ({
  session,
  onLogout,
}) => {
  const styles = getStyles();
  const [activeTab, setActiveTab] = useState<EmployeeTab>('dashboard');
  const [attendanceFilter, setAttendanceFilter] = useState('');
  const [taskFilter, setTaskFilter] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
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
      const items = await getNotificationsApi(session.id);
      setNotifications(items);
    } catch {
      // Retain existing notifications if refresh fails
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
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, drawerOpen, moreOpen]);

  const handleNavigateTab = useCallback(
    (
      tab: EmployeeTab,
      filter?: { attendanceStatus?: string; taskStatus?: string },
    ) => {
      setAttendanceFilter(filter?.attendanceStatus || '');
      setTaskFilter(filter?.taskStatus || '');
      setActiveTab(tab);
      setMoreOpen(false);
      setDrawerOpen(false);
    },
    [],
  );

  const auth = useOptionalAuth();

  const handleLogout = async () => {
    if (!auth) {
      socketService.disconnect();
      await apiLogout();
    }
    await onLogout();
  };

  const handleNotificationNav = useCallback(
    (notif: EmployeeNotification) => {
      const msg = (notif.message || '').toLowerCase();
      if (/\b(check(?:ed)?\s*(?:in|out)|attendance)\b/.test(msg)) {
        setActiveTab('attendance');
      } else if (/\bleave\b/.test(msg)) {
        setActiveTab('leaves');
      } else if (/\bwork\s*log\b/.test(msg) || /\bbreak\b/.test(msg)) {
        setActiveTab('worklogs');
      } else if (/\btask\b/.test(msg)) {
        setActiveTab('tasks');
      } else if (/\bproject\b/.test(msg)) {
        setActiveTab('projects');
      } else if (/\bteam\b/.test(msg)) {
        setActiveTab('teams');
      } else if (/\b(issue|blocker)\b/.test(msg)) {
        setActiveTab('issues');
      } else if (/\bholiday\b/.test(msg)) {
        setActiveTab('holidays');
      } else if (/\b(contact|directory)\b/.test(msg)) {
        setActiveTab('contacts');
      } else if (/\b(document|verification)\b/.test(msg)) {
        setActiveTab('documents');
      } else if (/\bprofile\b/.test(msg)) {
        setActiveTab('profile');
      } else if (/\b(salary|payslip)\b/.test(msg)) {
        setActiveTab('salary');
      } else {
        setActiveTab('dashboard');
      }
    },
    [],
  );

  usePendingPushNavigation(session.id, handleNotificationNav);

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

  const unreadCount = notifications.filter(n => !n.readStatus).length;
  const isMoreActive =
    activeTab === 'worklogs' ||
    activeTab === 'issues' ||
    activeTab === 'teams' ||
    activeTab === 'contacts' ||
    activeTab === 'notifications' ||
    activeTab === 'profile' ||
    activeTab === 'documents' ||
    activeTab === 'salary' ||
    activeTab === 'leaves' ||
    activeTab === 'holidays';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

      <EmployeeHeader
        userName={session.name}
        userEmail={session.email}
        screenTitle={EMPLOYEE_SCREEN_TITLES[activeTab]}
        notifications={notifications}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onNotificationNavigate={handleNotificationNav}
        onViewAllNotifications={() => handleNavigateTab('notifications')}
        onProfileClick={() => handleNavigateTab('profile')}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLogout={handleLogout}
      />

      <EmployeeDrawer
        visible={drawerOpen}
        activeTab={activeTab}
        userName={session.name}
        userEmail={session.email}
        onSelectTab={tab => handleNavigateTab(tab)}
        onLogout={handleLogout}
        onClose={() => setDrawerOpen(false)}
      />

      <View style={styles.body}>
        {activeTab === 'dashboard' && (
          <EmployeeDashboardScreen
            userName={session.name}
            onNavigateTab={handleNavigateTab}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'attendance' && (
          <EmployeeAttendanceScreen
            initialStatus={attendanceFilter}
            onClearFilter={() => setAttendanceFilter('')}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'tasks' && (
          <EmployeeTasksScreen
            initialStatus={taskFilter}
            onClearFilter={() => setTaskFilter('')}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'projects' && (
          <EmployeeProjectsScreen onShowToast={showToast} />
        )}
        {activeTab === 'teams' && (
          <EmployeeTeamsScreen onShowToast={showToast} />
        )}
        {activeTab === 'worklogs' && (
          <EmployeeWorkLogsScreen
            employeeName={session.name}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'issues' && (
          <EmployeeIssuesScreen
            onShowToast={showToast}
            getIssuesFn={getEmployeeIssuesApi}
            getRecipientsFn={getEmployeeIssueRecipientsApi}
            getProjectsFn={getEmployeeProjectsApi}
            createIssueFn={createEmployeeIssueApi}
            updateIssueFn={updateEmployeeIssueApi}
          />
        )}
        {activeTab === 'contacts' && (
          <EmployeeContactsScreen onShowToast={showToast} />
        )}
        {activeTab === 'notifications' && (
          <EmployeeNotificationsScreen
            notifications={notifications}
            loading={notifLoading}
            onMarkRead={handleMarkRead}
            onMarkAllRead={handleMarkAllRead}
            onRefresh={loadNotifications}
            onNotificationNavigate={handleNotificationNav}
          />
        )}
        {activeTab === 'profile' && (
          <EmployeeProfileScreen
            userName={session.name}
            userEmail={session.email}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'documents' && (
          <EmployeeDocumentsScreen
            userName={session.name}
            userEmail={session.email}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'salary' && (
          <EmployeeSalaryScreen
            userName={session.name}
            userEmail={session.email}
            onShowToast={showToast}
          />
        )}
        {activeTab === 'leaves' && <EmployeeLeavesScreen />}
        {activeTab === 'holidays' && (
          <EmployeeHolidaysScreen onShowToast={showToast} />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View style={styles.bottomBar}>
        {PRIMARY_TABS.map(tab => {
          const isActive =
            tab.key === 'more' ? isMoreActive : activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => {
                if (tab.key === 'more') {
                  setMoreOpen(true);
                } else {
                  handleNavigateTab(tab.key);
                }
              }}
              activeOpacity={0.8}
              style={styles.tabBtn}
              testID={`employee-tab-${tab.key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
            >
              {isActive && <View style={styles.activeIndicator} />}
              {renderPrimaryIcon(tab.key, isActive)}
              <Text
                numberOfLines={1}
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* More Modules Sheet */}
      <Modal
        visible={moreOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setMoreOpen(false)}
          style={styles.sheetBackdrop}
        >
          <View
            style={styles.sheetCard}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Workspace Modules</Text>
              <TouchableOpacity onPress={() => setMoreOpen(false)}>
                <Text style={styles.sheetClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetList}
            >
              {MORE_MODULES.map(item => {
                const selected = activeTab === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleNavigateTab(item.id)}
                    activeOpacity={0.82}
                    testID={`more-module-${item.id}`}
                    style={[
                      styles.sheetRow,
                      selected && styles.sheetRowSelected,
                    ]}
                  >
                    <View
                      style={[
                        styles.sheetIconBox,
                        selected && styles.sheetIconBoxSelected,
                      ]}
                    >
                      {renderMoreIcon(item.id, selected)}
                    </View>
                    <View style={styles.sheetTextCol}>
                      <Text
                        style={[
                          styles.sheetRowTitle,
                          selected && styles.sheetRowTitleSelected,
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Text style={styles.sheetRowSub}>{item.subtitle}</Text>
                    </View>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <View style={styles.sheetBadge}>
                        <Text style={styles.sheetBadgeText}>{unreadCount}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const getStyles = createThemedStyles(() => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  body: {
    flex: 1,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: 6,
    paddingTop: 6,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 4,
    position: 'relative',
  },
  activeIndicator: {
    position: 'absolute',
    top: -6,
    width: 34,
    height: 3,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.primary,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: '800',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.border,
    padding: 18,
    paddingBottom: 24,
    gap: 12,
    maxHeight: '78%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  sheetClose: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    paddingHorizontal: 4,
  },
  sheetList: {
    gap: 9,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    padding: 11,
  },
  sheetRowSelected: {
    backgroundColor: colors.tealBadgeBg,
    borderColor: colors.tealBadgeBorder,
  },
  sheetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetIconBoxSelected: {
    backgroundColor: colors.primary,
  },
  sheetTextCol: {
    flex: 1,
    gap: 2,
  },
  sheetRowTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  sheetRowTitleSelected: {
    color: colors.textPrimary,
  },
  sheetRowSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  sheetBadge: {
    backgroundColor: colors.secondary,
    borderRadius: 999,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
}));
