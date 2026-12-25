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
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LayersIcon,
  MoreGridIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
} from '../components/common/AppIcons';
import { EmployeeHeader } from '../components/common/EmployeeHeader';
import { ToastBanner, ToastState } from '../components/common/ToastBanner';
import {
  LEADER_DRAWER_ITEMS,
  LeaderDrawer,
  LeaderWorkspaceRoute,
} from '../components/leader/LeaderDrawer';
import { EmployeeIssuesScreen } from '../screens/employee/EmployeeIssuesScreen';
import { EmployeeNotificationsScreen } from '../screens/employee/EmployeeNotificationsScreen';
import { LeaderAttendanceScreen } from '../screens/leader/LeaderAttendanceScreen';
import { LeaderContactsScreen } from '../screens/leader/LeaderContactsScreen';
import {
  LeaderDashboardScreen,
  LeaderNavFilter,
} from '../screens/leader/LeaderDashboardScreen';
import { LeaderHiringScreen } from '../screens/leader/LeaderHiringScreen';
import { LeaderLeavesScreen } from '../screens/leader/LeaderLeavesScreen';
import { LeaderProfileScreen } from '../screens/leader/LeaderProfileScreen';
import { LeaderProjectsScreen } from '../screens/leader/LeaderProjectsScreen';
import { LeaderTasksScreen } from '../screens/leader/LeaderTasksScreen';
import { LeaderTeamsScreen } from '../screens/leader/LeaderTeamsScreen';
import { LeaderWorkLogsScreen } from '../screens/leader/LeaderWorkLogsScreen';
import { useOptionalAuth } from '../contexts/AuthContext';
import { logout as apiLogout } from '../services/api/authApi';
import { AuthSession } from '../services/mockAuthService';
import { socketService } from '../services/socket/socketService';
import {
  createEmployeeIssueApi,
  getEmployeeIssueRecipientsApi,
  getEmployeeIssuesApi,
  updateEmployeeIssueApi,
} from '../services/api/employeeApi';
import {
  deleteLeaderIssueApi,
  getLeaderProjectsApi,
} from '../services/api/leaderApi';
import {
  getNotificationsApi,
  LiveEmployeeNotification,
  markAllNotificationsReadApi,
  markNotificationReadApi,
  subscribeNewNotifications,
} from '../services/api/notificationsApi';
import { EmployeeNotification } from '../services/mockEmployeeService';
import { TeamLeavePeriodFilter } from '../services/mockLeaderService';
import { colors } from '../theme/colors';
import { formatRoleLabel } from '../utils/roleRouting';
import { createThemedStyles } from '../theme/themedStyles';

type PrimaryLeaderBottomKey = 'Dashboard' | 'Attendance' | 'Leaves' | 'More';

const LEADER_SCREEN_TITLES: Record<LeaderWorkspaceRoute, string> = {
  Dashboard: 'Dashboard',
  Attendance: 'Attendance',
  'Contact Employee': 'Employee Management',
  'My Teams': 'Team Management',
  'My Projects': 'Projects',
  'Assign Task': 'Assign Tasks',
  'Work Activity Logs': 'Work Activity Logs',
  Issues: 'Issues & Blockers',
  Leaves: 'Leave Management',
  'Hiring Requirements': 'Hiring Requirement',
  Profile: 'Profile',
  Notifications: 'Notifications',
};

interface LeaderNavigatorProps {
  session: AuthSession;
  onLogout: () => void;
}

const PRIMARY_TABS: { key: PrimaryLeaderBottomKey; label: string }[] = [
  { key: 'Dashboard', label: 'Dashboard' },
  { key: 'Attendance', label: 'Attendance' },
  { key: 'Leaves', label: 'Leaves' },
  { key: 'More', label: 'More' },
];

const MORE_SUBTITLES: Record<string, string> = {
  'Contact Employee': 'Colleagues, designations & contact directory',
  'My Teams': 'Manage squads, members & team hierarchy',
  'My Projects': 'Projects, deadlines, teams & progress status',
  'Assign Task': 'Assign tasks, track stages & manage deadlines',
  'Work Activity Logs': 'Hourly activity timeline, entries & reviews',
  Issues: 'Raise, track, comment & resolve team blockers',
  'Hiring Requirements': 'Vacancies, staffing requests & interview decisions',
  Profile: 'Overview, documents repository & update profile',
};

const renderPrimaryIcon = (key: PrimaryLeaderBottomKey, active: boolean) => {
  const iconColor = active ? colors.primary : colors.textMuted;
  switch (key) {
    case 'Dashboard':
      return <HomeIcon size={19} color={iconColor} />;
    case 'Attendance':
      return <CalendarIcon size={19} color={iconColor} />;
    case 'Leaves':
      return <FileTextIcon size={19} color={iconColor} />;
    case 'More':
      return <MoreGridIcon size={18} color={iconColor} />;
  }
};

const renderDrawerMenuIcon = (id: LeaderWorkspaceRoute, active: boolean) => {
  const iconColor = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'Contact Employee':
      return <UsersIcon size={18} color={iconColor} />;
    case 'My Teams':
      return <LayersIcon size={18} color={iconColor} />;
    case 'My Projects':
      return <BriefcaseIcon size={18} color={iconColor} />;
    case 'Assign Task':
      return <CheckSquareIcon size={18} color={iconColor} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={iconColor} />;
    case 'Issues':
      return <AlertTriangleIcon size={18} color={iconColor} />;
    case 'Hiring Requirements':
      return <UserCheckIcon size={18} color={iconColor} />;
    case 'Profile':
    default:
      return <UserIcon size={18} color={iconColor} />;
  }
};

export const LeaderNavigator: React.FC<LeaderNavigatorProps> = ({
  session,
  onLogout,
}) => {
  const styles = getStyles();
  const [activeTab, setActiveTab] = useState<LeaderWorkspaceRoute>('Dashboard');
  const [attMode, setAttMode] = useState<'self' | 'team' | undefined>(undefined);
  const [attStatus, setAttStatus] = useState<string | undefined>(undefined);
  const [leaveSection, setLeaveSection] = useState<'personal' | 'team' | undefined>(
    undefined,
  );
  const [leavePeriod, setLeavePeriod] = useState<TeamLeavePeriodFilter | undefined>(
    undefined,
  );
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>('All');
  const [contactPositionFilter, setContactPositionFilter] = useState<string>('');
  const [hiringTab, setHiringTab] = useState<'vacancies' | 'interviews'>('vacancies');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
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
      if (activeTab !== 'Dashboard') {
        setActiveTab('Dashboard');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, drawerOpen, moreOpen]);

  const handleNavigateTab = useCallback(
    (tab: LeaderWorkspaceRoute, filter?: LeaderNavFilter) => {
      setAttMode(filter?.attendanceMode);
      setAttStatus(filter?.attendanceStatus);
      setLeaveSection(filter?.leaveSection);
      setLeavePeriod(filter?.leavePeriod);
      setProjectStatusFilter(filter?.projectStatus || 'All');
      setContactPositionFilter(filter?.contactPosition || '');
      setHiringTab(filter?.hiringTab === 'interviews' ? 'interviews' : 'vacancies');

      setActiveTab(tab);
      setDrawerOpen(false);
      setMoreOpen(false);
    },
    [],
  );

  const handleNotificationNavigate = useCallback(
    (notif: EmployeeNotification) => {
      const msg = (notif.message || '').toLowerCase();
      if (/\b(check(?:ed)?\s*(?:in|out)|attendance)\b/.test(msg)) {
        handleNavigateTab('Attendance', { attendanceMode: 'team' });
      } else if (/\bleave\b/.test(msg)) {
        handleNavigateTab('Leaves', {
          leaveSection: 'team',
          leavePeriod: 'all',
        });
      } else if (/\btask\b/.test(msg)) {
        handleNavigateTab('Assign Task');
      } else if (/\bbreak\b/.test(msg)) {
        handleNavigateTab('Work Activity Logs');
      } else if (/\b(hiring|vacancy|candidate|interview)\b/.test(msg)) {
        handleNavigateTab('Hiring Requirements');
      } else if (/\b(document|profile|verification)\b/.test(msg)) {
        handleNavigateTab('Profile');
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
          prev.map(n => (n._id === id ? { ...n, readStatus: true } : n)),
        );
      } catch {
        // Ignore transient mark-read failure
      }
    },
    [],
  );

  const handleMarkAllRead = useCallback(async () => {
    try {
      await markAllNotificationsReadApi(session.id);
      setNotifications(prev => prev.map(n => ({ ...n, readStatus: true })));
    } catch {
      // Ignore transient mark-all failure
    }
  }, [session.id]);

  const auth = useOptionalAuth();

  const handleLogout = async () => {
    if (!auth) {
      socketService.disconnect();
      await apiLogout();
    }
    await onLogout();
  };

  const isTechLead =
    String(session.role || '').toLowerCase() === 'tech_lead' ||
    /tech(?:nical)?\s+lead/i.test(session.position || '');
  const roleBadgeLabel = formatRoleLabel(
    isTechLead ? 'tech_lead' : session.role || 'team_lead',
  );
  const isMoreActive =
    activeTab !== 'Dashboard' &&
    activeTab !== 'Attendance' &&
    activeTab !== 'Leaves';

  const moreDrawerItems = LEADER_DRAWER_ITEMS.filter(
    item =>
      item.id !== 'Dashboard' &&
      item.id !== 'Attendance' &&
      item.id !== 'Leaves',
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return (
          <LeaderDashboardScreen
            userName={session.name}
            roleLabel={roleBadgeLabel}
            onNavigateTab={handleNavigateTab}
            onShowToast={showToast}
          />
        );
      case 'Attendance':
        return (
          <LeaderAttendanceScreen
            initialMode={attMode}
            initialStatus={attStatus}
            onClearFilter={() => {
              setAttMode(undefined);
              setAttStatus(undefined);
            }}
            onShowToast={showToast}
          />
        );
      case 'Leaves':
        return (
          <LeaderLeavesScreen
            initialSection={leaveSection}
            initialPeriod={leavePeriod}
            onClearFilter={() => {
              setLeaveSection(undefined);
              setLeavePeriod(undefined);
            }}
            onShowToast={showToast}
          />
        );
      case 'My Teams':
        return (
          <LeaderTeamsScreen userRole={session.role} onShowToast={showToast} />
        );
      case 'My Projects':
        return (
          <LeaderProjectsScreen
            userRole={session.role}
            initialStatus={projectStatusFilter}
            onClearFilter={() => setProjectStatusFilter('All')}
            onShowToast={showToast}
          />
        );
      case 'Assign Task':
        return <LeaderTasksScreen onShowToast={showToast} />;
      case 'Work Activity Logs':
        return <LeaderWorkLogsScreen onShowToast={showToast} />;
      case 'Issues':
        return (
          <EmployeeIssuesScreen
            onShowToast={showToast}
            canDelete
            getIssuesFn={getEmployeeIssuesApi}
            getRecipientsFn={getEmployeeIssueRecipientsApi}
            getProjectsFn={getLeaderProjectsApi}
            createIssueFn={createEmployeeIssueApi}
            updateIssueFn={updateEmployeeIssueApi}
            deleteIssueFn={deleteLeaderIssueApi}
          />
        );
      case 'Contact Employee':
        return (
          <LeaderContactsScreen
            initialPosition={contactPositionFilter}
            onClearFilter={() => setContactPositionFilter('')}
            onShowToast={showToast}
          />
        );
      case 'Hiring Requirements':
        return (
          <LeaderHiringScreen
            initialTab={hiringTab}
            onShowToast={showToast}
          />
        );
      case 'Profile':
        return (
          <LeaderProfileScreen
            userName={session.name}
            userEmail={session.email}
            userRole={session.role}
            userPosition={session.position}
            onShowToast={showToast}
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
        screenTitle={LEADER_SCREEN_TITLES[activeTab]}
        notifications={notifications}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onNotificationNavigate={handleNotificationNavigate}
        onViewAllNotifications={() => handleNavigateTab('Notifications')}
        onProfileClick={() => handleNavigateTab('Profile')}
        onOpenDrawer={() => setDrawerOpen(true)}
        onLogout={handleLogout}
      />

      <LeaderDrawer
        visible={drawerOpen}
        activeTab={activeTab}
        userName={session.name}
        userEmail={session.email}
        onSelectTab={tab => handleNavigateTab(tab)}
        onLogout={handleLogout}
        onClose={() => setDrawerOpen(false)}
      />

      <View style={styles.screenHost}>{renderContent()}</View>

      {/* Bottom Tab Bar */}
      <View style={styles.bottomBar}>
        {PRIMARY_TABS.map(tab => {
          const isActive =
            tab.key === 'More' ? isMoreActive || moreOpen : activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => {
                if (tab.key === 'More') {
                  setMoreOpen(true);
                } else {
                  handleNavigateTab(tab.key);
                }
              }}
              activeOpacity={0.8}
              testID={`leader-bottom-tab-${tab.key}`}
              style={styles.bottomTab}
            >
              {isActive && <View style={styles.activeIndicator} />}
              {renderPrimaryIcon(tab.key, isActive)}
              <Text
                style={[styles.bottomLabel, isActive && styles.bottomLabelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* More Bottom Sheet */}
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
          <View
            style={styles.moreSheet}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Leader Workspace</Text>

            <ScrollView style={styles.moreList}>
              {moreDrawerItems.map(item => {
                const selected = activeTab === item.id;
                const subtitle = MORE_SUBTITLES[item.id];
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleNavigateTab(item.id)}
                    testID={`leader-more-${item.id}`}
                    style={[styles.moreRow, selected && styles.moreRowActive]}
                  >
                    <View
                      style={[
                        styles.moreIconBox,
                        selected && styles.moreIconBoxActive,
                      ]}
                    >
                      {renderDrawerMenuIcon(item.id, selected)}
                    </View>
                    <View style={styles.moreTextWrap}>
                      <Text
                        style={[
                          styles.moreTitle,
                          selected && styles.moreTitleActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                      {subtitle ? (
                        <Text
                          style={[
                            styles.moreSub,
                            selected && styles.moreSubActive,
                          ]}
                          numberOfLines={1}
                        >
                          {subtitle}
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
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  screenHost: {
    flex: 1,
    backgroundColor: colors.background,
  },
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
    width: 30,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.primary,
  },
  bottomLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.textMuted,
  },
  bottomLabelActive: {
    color: colors.primary,
  },
  moreBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-end',
  },
  moreSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 24,
    maxHeight: '76%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
    marginBottom: 10,
  },
  moreList: {
    flexGrow: 0,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 11,
    borderRadius: 14,
    marginBottom: 6,
    backgroundColor: colors.background,
  },
  moreRowActive: {
    backgroundColor: colors.primary,
  },
  moreIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreIconBoxActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  moreTextWrap: {
    flex: 1,
  },
  moreTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  moreTitleActive: {
    color: '#FFFFFF',
  },
  moreSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 1,
  },
  moreSubActive: {
    color: 'rgba(255,255,255,0.86)',
  },
  upcomingContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  upcomingCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    gap: 10,
    alignItems: 'center',
  },
  upcomingBadge: {
    backgroundColor: colors.tealBadgeBg,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 99,
  },
  upcomingBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  upcomingTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  upcomingSub: {
    fontSize: 13.5,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  upcomingFilterNote: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  backDashBtn: {
    marginTop: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  backDashText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
}));
