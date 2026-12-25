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
  BanknoteIcon,
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  MoreGridIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
} from '../components/common/AppIcons';
import { EmployeeHeader } from '../components/common/EmployeeHeader';
import { ToastBanner, ToastState } from '../components/common/ToastBanner';
import {
  HR_DRAWER_ITEMS,
  HRDrawer,
  HRWorkspaceRoute,
} from '../components/hr/HRDrawer';
import { EmployeeNotificationsScreen } from '../screens/employee/EmployeeNotificationsScreen';
import { HRAttendanceScreen } from '../screens/hr/HRAttendanceScreen';
import {
  HRDashboardScreen,
  HRNavFilter,
} from '../screens/hr/HRDashboardScreen';
import { HREmployeeManagementScreen } from '../screens/hr/HREmployeeManagementScreen';
import { HRGenerateLetterScreen } from '../screens/hr/HRGenerateLetterScreen';
import { HRHiringScreen } from '../screens/hr/HRHiringScreen';
import { HRLeavesScreen } from '../screens/hr/HRLeavesScreen';
import { HRManageAttendanceScreen } from '../screens/hr/HRManageAttendanceScreen';
import { HRProfileScreen } from '../screens/hr/HRProfileScreen';
import { HRProfileVerificationScreen } from '../screens/hr/HRProfileVerificationScreen';
import { HRSalaryScreen } from '../screens/hr/HRSalaryScreen';
import { HRWorkLogsScreen } from '../screens/hr/HRWorkLogsScreen';
import { useOptionalAuth } from '../contexts/AuthContext';
import { logout as apiLogout } from '../services/api/authApi';
import { AuthSession } from '../services/mockAuthService';
import { socketService } from '../services/socket/socketService';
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

type PrimaryHRBottomKey =
  | 'Dashboard'
  | 'Attendance'
  | 'Leave Management'
  | 'Employee Attendance'
  | 'More';

interface HRNavigatorProps {
  session: AuthSession;
  onLogout: () => void;
}

const PRIMARY_TABS: { key: PrimaryHRBottomKey; label: string }[] = [
  { key: 'Dashboard', label: 'Dashboard' },
  { key: 'Attendance', label: 'Attendance' },
  { key: 'Employee Attendance', label: 'Org Att.' },
  { key: 'Leave Management', label: 'Leaves' },
  { key: 'More', label: 'More' },
];

const MORE_HR_SUBTITLES: Partial<Record<HRWorkspaceRoute, string>> = {
  'Employee Management': 'Employees, Team Leads, Tech Leads & reporting hierarchy.',
  'Work Activity Logs': 'Read-only daily employee work activity timeline.',
  'Salary Management': 'LOP/PF/TDS/bonus calculation, credits & payslips.',
  'Generate Letter': 'Full-Time & Intern letters, preview & export.',
  Hiring: 'Candidate pipeline, resume parsing, panels & emails.',
  'Profile Verification': 'Verify, reject & unverify employee/leader documents.',
  Profile: 'Personal info, financial profile & 9 KYC documents.',
};

const renderPrimaryIcon = (key: PrimaryHRBottomKey, active: boolean) => {
  const iconColor = active ? colors.primary : colors.textMuted;
  switch (key) {
    case 'Dashboard':
      return <HomeIcon size={18} color={iconColor} />;
    case 'Attendance':
      return <CalendarIcon size={18} color={iconColor} />;
    case 'Employee Attendance':
      return <ClockIcon size={18} color={iconColor} />;
    case 'Leave Management':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'More':
      return <MoreGridIcon size={18} color={iconColor} />;
  }
};

const renderMoreIcon = (id: HRWorkspaceRoute, active: boolean) => {
  const iconColor = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'Employee Management':
      return <UsersIcon size={18} color={iconColor} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={iconColor} />;
    case 'Salary Management':
      return <BanknoteIcon size={18} color={iconColor} />;
    case 'Generate Letter':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'Hiring':
      return <UserCheckIcon size={18} color={iconColor} />;
    case 'Profile Verification':
      return <ShieldCheckIcon size={18} color={iconColor} />;
    case 'Profile':
    default:
      return <UserIcon size={18} color={iconColor} />;
  }
};

export const HRNavigator: React.FC<HRNavigatorProps> = ({
  session,
  onLogout,
}) => {
  const styles = getStyles();
  const [activeTab, setActiveTab] = useState<HRWorkspaceRoute>('Dashboard');
  const [leaveSection, setLeaveSection] = useState<'personal' | 'employees'>(
    'personal',
  );
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState('');
  const [empPosFilter, setEmpPosFilter] = useState('');
  const [verifStatusFilter, setVerifStatusFilter] = useState('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [notifications, setNotifications] = useState<EmployeeNotification[]>(
    [],
  );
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
    (tab: HRWorkspaceRoute, filter?: HRNavFilter) => {
      if (tab === 'Leave Management') {
        setLeaveSection(filter?.leaveSection || 'personal');
        setLeaveStatusFilter(filter?.leaveStatus || '');
      }
      if (tab === 'Employee Management') {
        setEmpDeptFilter(filter?.department || '');
        setEmpPosFilter(filter?.position || '');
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

  // HR deep links matching frontend/src/utils/notificationNavigation.js
  const handleNotificationNavigate = useCallback(
    (notif: EmployeeNotification) => {
      const msg = (notif.message || '').toLowerCase();
      if (/\b(check(?:ed)?\s*(?:in|out)|attendance)\b/.test(msg)) {
        handleNavigateTab('Employee Attendance');
      } else if (/\bleave\b/.test(msg)) {
        const isPersonal = /\byour leave\b/.test(msg);
        handleNavigateTab('Leave Management', {
          leaveSection: isPersonal ? 'personal' : 'employees',
          leaveStatus: isPersonal ? '' : 'Pending',
        });
      } else if (/\b(document|profile|verification)\b/.test(msg)) {
        handleNavigateTab('Profile Verification', {
          verificationStatus: 'pending',
        });
      } else if (/\bbreak\b/.test(msg)) {
        handleNavigateTab('Work Activity Logs');
      } else if (/\b(hiring|vacancy|candidate)\b/.test(msg)) {
        handleNavigateTab('Hiring');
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

  const isMoreActive =
    activeTab !== 'Dashboard' &&
    activeTab !== 'Attendance' &&
    activeTab !== 'Employee Attendance' &&
    activeTab !== 'Leave Management';

  const moreItems = HR_DRAWER_ITEMS.filter(
    item =>
      item.id !== 'Dashboard' &&
      item.id !== 'Attendance' &&
      item.id !== 'Employee Attendance' &&
      item.id !== 'Leave Management',
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return (
          <HRDashboardScreen
            userName={session.name}
            onNavigateTab={handleNavigateTab}
            onShowToast={showToast}
          />
        );
      case 'Attendance':
        return <HRAttendanceScreen onShowToast={showToast} />;
      case 'Employee Attendance':
        return <HRManageAttendanceScreen onShowToast={showToast} />;
      case 'Leave Management':
        return (
          <HRLeavesScreen
            initialSection={leaveSection}
            initialStatus={leaveStatusFilter}
            onClearFilter={() => setLeaveStatusFilter('')}
            onShowToast={showToast}
          />
        );
      case 'Employee Management':
        return (
          <HREmployeeManagementScreen
            initialDepartment={empDeptFilter}
            initialPosition={empPosFilter}
            onClearFilter={() => {
              setEmpDeptFilter('');
              setEmpPosFilter('');
            }}
            onShowToast={showToast}
          />
        );
      case 'Work Activity Logs':
        return <HRWorkLogsScreen onShowToast={showToast} />;
      case 'Salary Management':
        return <HRSalaryScreen onShowToast={showToast} />;
      case 'Generate Letter':
        return <HRGenerateLetterScreen onShowToast={showToast} />;
      case 'Hiring':
        return <HRHiringScreen onShowToast={showToast} />;
      case 'Profile Verification':
        return (
          <HRProfileVerificationScreen
            initialStatus={verifStatusFilter}
            onShowToast={showToast}
          />
        );
      case 'Profile':
        return <HRProfileScreen onShowToast={showToast} />;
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

      <HRDrawer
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
              testID={`hr-bottom-tab-${tab.key}`}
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

      {/* More Sheet */}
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
            <Text style={styles.sheetTitle}>HR Modules</Text>
            <ScrollView>
              {moreItems.map(item => {
                const selected = activeTab === item.id;
                const subText = MORE_HR_SUBTITLES[item.id];
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleNavigateTab(item.id)}
                    testID={`hr-more-${item.id}`}
                    style={[styles.moreRow, selected && styles.moreRowActive]}
                  >
                    <View
                      style={[
                        styles.moreIconBox,
                        selected && styles.moreIconBoxActive,
                      ]}
                    >
                      {renderMoreIcon(item.id, selected)}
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
  sheetTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
    marginBottom: 10,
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
  moreRowActive: { backgroundColor: colors.primary },
  moreIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreIconBoxActive: { backgroundColor: 'rgba(255,255,255,0.2)' },
  moreTextWrap: { flex: 1 },
  moreTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  moreTitleActive: { color: '#FFFFFF' },
  moreSub: { fontSize: 11.5, color: colors.textSecondary, marginTop: 1 },
  moreSubActive: { color: 'rgba(255,255,255,0.86)' },
}));
