import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BriefcaseIcon,
  CalendarIcon,
  FileTextIcon,
  LogInIcon,
  LogOutIcon,
  ShieldCheckIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { TimingConfirmModal } from '../../components/employee/TimingConfirmModal';
import { HRWorkspaceRoute } from '../../components/hr/HRDrawer';
import {
  getHRAttendanceByDateApi,
  getHRDashboardSummaryApi,
  hrCheckInApi,
  hrCheckOutApi,
} from '../../services/api/hrApi';
import { AttendanceRecord } from '../../services/mockEmployeeService';
import { HRDashboardSummary } from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import {
  formatHeroDate,
  formatTime12h,
  getISTDate,
  getTodayISTKey,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

export interface HRNavFilter {
  leaveSection?: 'personal' | 'employees';
  leaveStatus?: string;
  department?: string;
  position?: string;
  verificationStatus?: string;
}

interface HRDashboardScreenProps {
  userName: string;
  onNavigateTab: (tab: HRWorkspaceRoute, filter?: HRNavFilter) => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const getGreeting = (hour: number) => {
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export const HRDashboardScreen: React.FC<HRDashboardScreenProps> = ({
  userName,
  onNavigateTab,
  onShowToast,
}) => {
  const styles = getStyles();
  const [summary, setSummary] = useState<HRDashboardSummary | null>(null);
  const [todayRec, setTodayRec] = useState<AttendanceRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [nowIst, setNowIst] = useState<Date>(getISTDate());
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    type: 'late' | 'early' | null;
    title: string;
    message: string;
  }>({ visible: false, type: null, title: '', message: '' });

  useEffect(() => {
    const timer = setInterval(() => {
      setNowIst(getISTDate());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoadError('');
    try {
      const todayKey = getTodayISTKey();
      const [sumRes, attRes] = await Promise.all([
        getHRDashboardSummaryApi(),
        getHRAttendanceByDateApi(todayKey),
      ]);
      setSummary(sumRes);
      setTodayRec(attRes);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load HR dashboard';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const executeCheckIn = async () => {
    setActionBusy(true);
    try {
      const att = await hrCheckInApi();
      setTodayRec(att);
      onShowToast('success', 'Checked in successfully');
    } catch (err) {
      onShowToast('error', err instanceof Error ? err.message : 'Check-in failed');
    } finally {
      setActionBusy(false);
    }
  };

  const executeCheckOut = async () => {
    setActionBusy(true);
    try {
      const att = await hrCheckOutApi();
      setTodayRec(att);
      onShowToast('success', 'Checked out successfully');
    } catch (err) {
      onShowToast('error', err instanceof Error ? err.message : 'Check-out failed');
    } finally {
      setActionBusy(false);
    }
  };

  const handleHeroAttendancePress = () => {
    if (actionBusy) return;
    const checkedIn = Boolean(todayRec?.checkIn);
    const checkedOut = Boolean(todayRec?.checkOut);
    if (checkedIn && checkedOut) return;

    const currentIst = getISTDate();
    const mins = currentIst.getHours() * 60 + currentIst.getMinutes();

    if (!checkedIn) {
      if (mins > 10 * 60) {
        setConfirmModal({
          visible: true,
          type: 'late',
          title: 'Late Check-In Notice',
          message:
            'Standard office shift starts at 10:00 AM IST. Your check-in will be logged as Late.',
        });
        return;
      }
      executeCheckIn();
      return;
    }

    if (mins < 19 * 60) {
      setConfirmModal({
        visible: true,
        type: 'early',
        title: 'Early Check-Out Confirmation',
        message:
          'Standard shift completes at 7:00 PM IST. Checking out now will record an early checkout.',
      });
      return;
    }
    executeCheckOut();
  };

  const checkedIn = Boolean(todayRec?.checkIn);
  const checkedOut = Boolean(todayRec?.checkOut);

  const kpiCards = [
    {
      id: 'total-employees',
      label: 'Total Employees',
      value: summary?.employeesCount ?? 0,
      targetTab: 'Employee Management' as HRWorkspaceRoute,
      filter: {},
      icon: <UsersIcon size={18} color={colors.primary} />,
    },
    {
      id: 'technical-employees',
      label: 'Technical Employees',
      value: summary?.technicalEmployeesCount ?? 0,
      targetTab: 'Employee Management' as HRWorkspaceRoute,
      filter: { department: 'Technical' },
      icon: <UsersIcon size={18} color={colors.primary} />,
    },
    {
      id: 'sales-employees',
      label: 'Sales Employees',
      value: summary?.salesEmployeesCount ?? 0,
      targetTab: 'Employee Management' as HRWorkspaceRoute,
      filter: { department: 'Sales' },
      icon: <BriefcaseIcon size={18} color={colors.primary} />,
    },
    {
      id: 'team-leads',
      label: 'Team Leads',
      value: summary?.teamLeadsCount ?? 0,
      targetTab: 'Employee Management' as HRWorkspaceRoute,
      filter: { position: 'Team Lead' },
      icon: <UsersIcon size={18} color={colors.primary} />,
    },
    {
      id: 'tech-leads',
      label: 'Tech Leads',
      value: summary?.techLeadsCount ?? 0,
      targetTab: 'Employee Management' as HRWorkspaceRoute,
      filter: { position: 'Tech Lead' },
      icon: <UsersIcon size={18} color={colors.primary} />,
    },
    {
      id: 'pending-leaves',
      label: 'Pending Leave Requests',
      value: summary?.pendingLeaveRequestsCount ?? 0,
      targetTab: 'Leave Management' as HRWorkspaceRoute,
      filter: { leaveSection: 'employees' as const, leaveStatus: 'Pending' },
      icon: <FileTextIcon size={18} color={colors.primary} />,
    },
    {
      id: 'pending-verifications',
      label: 'Pending Profile Verification',
      value: summary?.pendingProfileVerificationCount ?? 0,
      targetTab: 'Profile Verification' as HRWorkspaceRoute,
      filter: { verificationStatus: 'pending' },
      icon: <ShieldCheckIcon size={18} color={colors.primary} />,
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>Loading HR dashboard...</Text>
      </View>
    );
  }

  if (loadError && !summary) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>{loadError}</Text>
        <TouchableOpacity
          onPress={() => {
            setLoading(true);
            loadDashboard();
          }}
          style={[styles.hubPrimaryBtn, styles.retryBtn]}
        >
          <Text style={styles.hubPrimaryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadDashboard();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Hero Banner */}
      <View style={styles.heroCard}>
        <View style={styles.heroBlobRight} />
        <View style={styles.heroBlobBottom} />
        <View style={styles.heroRow}>
          <View style={styles.heroLeft}>
            <Text style={styles.heroGreeting}>
              {getGreeting(nowIst.getHours())}, {userName || 'HR Manager'}
            </Text>
            <View style={styles.heroMetaRow}>
              <CalendarIcon size={13} color="#E0F2FE" />
              <Text style={styles.heroMetaText}>
                {formatHeroDate(nowIst)} • {formatTime12h(nowIst.toISOString())} IST
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleHeroAttendancePress}
            disabled={actionBusy || (checkedIn && checkedOut)}
            activeOpacity={0.85}
            testID="hr-hero-attendance-btn"
            style={[
              styles.heroActionBtn,
              checkedIn && !checkedOut && styles.heroCheckoutBtn,
              checkedIn && checkedOut && styles.heroDoneBtn,
            ]}
          >
            {checkedIn ? (
              <LogOutIcon size={15} color={colors.primary} />
            ) : (
              <LogInIcon size={15} color={colors.primary} />
            )}
            <Text style={styles.heroActionText}>
              {actionBusy
                ? 'Please wait…'
                : checkedIn && checkedOut
                  ? 'Shift Complete'
                  : checkedIn
                    ? 'Check Out'
                    : 'Check In'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 7 HR KPI Cards matching hr-dashboard.jsx */}
      <View style={styles.kpiGrid}>
        {kpiCards.map(card => (
          <TouchableOpacity
            key={card.id}
            activeOpacity={0.84}
            onPress={() => onNavigateTab(card.targetTab, card.filter)}
            testID={`hr-kpi-${card.id}`}
            style={styles.kpiCard}
          >
            <View style={styles.kpiWave} />
            <View style={styles.kpiTopRow}>
              <View style={styles.kpiIconBox}>{card.icon}</View>
              <Text style={styles.kpiArrow}>→</Text>
            </View>
            <Text style={styles.kpiValue}>{card.value}</Text>
            <Text style={styles.kpiLabel} numberOfLines={2}>
              {card.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* HR Management Hub Card matching hr-dashboard.jsx */}
      <View style={styles.hubCard}>
        <Text style={styles.hubTitle}>HR Management Hub</Text>
        <Text style={styles.hubSubtitle}>
          Streamline your organizational workflow. Manage attendance, process
          leave requests, and monitor employee performance from a single unified
          interface.
        </Text>
        <View style={styles.hubActions}>
          <TouchableOpacity
            onPress={() =>
              onNavigateTab('Leave Management', {
                leaveSection: 'employees',
                leaveStatus: 'Pending',
              })
            }
            activeOpacity={0.85}
            testID="hr-hub-pending-leaves-btn"
            style={styles.hubPrimaryBtn}
          >
            <Text style={styles.hubPrimaryText}>Review Pending Leaves</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onNavigateTab('Hiring')}
            activeOpacity={0.85}
            testID="hr-hub-recruitment-btn"
            style={styles.hubSecondaryBtn}
          >
            <Text style={styles.hubSecondaryText}>Recruitment Pipeline</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TimingConfirmModal
        visible={confirmModal.visible}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={
          confirmModal.type === 'late' ? 'Continue Check-In' : 'Proceed Check-Out'
        }
        onCancel={() =>
          setConfirmModal({ visible: false, type: null, title: '', message: '' })
        }
        onConfirm={() => {
          const t = confirmModal.type;
          setConfirmModal({ visible: false, type: null, title: '', message: '' });
          if (t === 'late') executeCheckIn();
          if (t === 'early') executeCheckOut();
        }}
      />
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
    paddingBottom: 26,
    gap: 14,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  heroCard: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  heroBlobRight: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    right: -32,
    top: -36,
    backgroundColor: 'rgba(255,255,255,0.09)',
  },
  heroBlobBottom: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    left: '38%',
    bottom: -48,
    backgroundColor: 'rgba(26,157,194,0.28)',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroLeft: {
    flex: 1,
    gap: 5,
  },
  heroGreeting: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroMetaText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#E0F2FE',
  },
  heroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
  },
  heroCheckoutBtn: {
    backgroundColor: '#F0F9FF',
  },
  heroDoneBtn: {
    backgroundColor: '#E2E8F0',
    opacity: 0.9,
  },
  heroActionText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    overflow: 'hidden',
    position: 'relative',
    gap: 6,
  },
  kpiWave: {
    position: 'absolute',
    right: -12,
    bottom: -14,
    width: 64,
    height: 44,
    borderTopLeftRadius: 34,
    backgroundColor: 'rgba(26,157,194,0.12)',
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiArrow: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  hubCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  hubTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  hubSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  hubActions: {
    width: '100%',
    gap: 9,
    marginTop: 4,
  },
  hubPrimaryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  hubPrimaryText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  hubSecondaryBtn: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    alignItems: 'center',
  },
  hubSecondaryText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.primary,
  },
  retryBtn: {
    marginTop: 12,
    paddingHorizontal: 22,
  },
}));
