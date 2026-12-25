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
  CheckSquareIcon,
  ClockIcon,
  LogInIcon,
  LogOutIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { SummaryDonutCard } from '../../components/employee/SummaryDonutCard';
import { TimingConfirmModal } from '../../components/employee/TimingConfirmModal';
import { LeaderWorkspaceRoute } from '../../components/leader/LeaderDrawer';
import {
  getLeaderAttendanceByDateApi,
  getLeaderDashboardAnalyticsApi,
  getLeaderDashboardSummaryApi,
  getLeaderTeamAttendanceApi,
  leaderCheckInApi,
  leaderCheckOutApi,
} from '../../services/api/leaderApi';
import { AttendanceRecord } from '../../services/mockEmployeeService';
import {
  LeaderAnalyticsData,
  LeaderAnalyticsPeriod,
  LeaderDashboardSummary,
  TeamMemberAttendanceItem,
  TeamLeavePeriodFilter,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import {
  formatHeroDate,
  formatISTDMY,
  formatTime12h,
  getISTDate,
  getTodayISTKey,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

export interface LeaderNavFilter {
  attendanceMode?: 'self' | 'team';
  attendanceStatus?: string;
  leaveSection?: 'personal' | 'team';
  leavePeriod?: TeamLeavePeriodFilter;
  projectStatus?: string;
  hiringTab?: 'vacancies' | 'interviews';
  contactPosition?: string;
}

interface LeaderDashboardScreenProps {
  userName: string;
  roleLabel: string;
  onNavigateTab: (tab: LeaderWorkspaceRoute, filter?: LeaderNavFilter) => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const PERIOD_OPTIONS: SelectOption<LeaderAnalyticsPeriod>[] = [
  { label: 'Daily', value: 'daily' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'All', value: 'all' },
];

const ATTENDANCE_CHART_COLORS = ['#12637E', '#94A3B8', '#1A9DC2', '#64748B'];
const POSITION_COLORS = [
  '#12637E',
  '#1A9DC2',
  '#22A06B',
  '#F59E0B',
  '#8B5CF6',
  '#EF4444',
  '#0EA5E9',
  '#64748B',
];

const getGreeting = (hour: number) => {
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

export const LeaderDashboardScreen: React.FC<LeaderDashboardScreenProps> = ({
  userName,
  roleLabel,
  onNavigateTab,
  onShowToast,
}) => {
  const styles = getStyles();
  const [summary, setSummary] = useState<LeaderDashboardSummary | null>(null);
  const [analytics, setAnalytics] = useState<LeaderAnalyticsData | null>(null);
  const [teamAttendance, setTeamAttendance] = useState<TeamMemberAttendanceItem[]>([]);
  const [todayRec, setTodayRec] = useState<AttendanceRecord | null>(null);
  const [period, setPeriod] = useState<LeaderAnalyticsPeriod>('daily');
  const [loading, setLoading] = useState(true);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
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

  const loadInitialData = useCallback(
    async (selectedPeriod: LeaderAnalyticsPeriod) => {
      setLoadError('');
      try {
        const todayKey = getTodayISTKey();
        const [sumRes, attRes, teamAttRes, analyticsRes] = await Promise.all([
          getLeaderDashboardSummaryApi(),
          getLeaderAttendanceByDateApi(todayKey),
          getLeaderTeamAttendanceApi(todayKey),
          getLeaderDashboardAnalyticsApi(selectedPeriod),
        ]);
        setSummary(sumRes);
        setTodayRec(attRes);
        setTeamAttendance(teamAttRes.employees);
        setAnalytics(analyticsRes);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to load leader dashboard.';
        setLoadError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onShowToast],
  );

  useEffect(() => {
    loadInitialData(period);
  }, [loadInitialData, period]);

  const handlePeriodChange = async (nextPeriod: LeaderAnalyticsPeriod) => {
    setPeriod(nextPeriod);
    setAnalyticsLoading(true);
    try {
      const next = await getLeaderDashboardAnalyticsApi(nextPeriod);
      setAnalytics(next);
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Unable to load dashboard analytics.',
      );
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const executeCheckIn = async () => {
    setActionBusy(true);
    try {
      const att = await leaderCheckInApi();
      setTodayRec(att);
      onShowToast('success', 'Checked in successfully');
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Check-in failed');
    } finally {
      setActionBusy(false);
    }
  };

  const executeCheckOut = async () => {
    setActionBusy(true);
    try {
      const att = await leaderCheckOutApi();
      setTodayRec(att);
      onShowToast('success', 'Checked out successfully');
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Check-out failed');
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
            'Standard office shift begins at 10:00 AM IST. Your check-in will be logged as Late.',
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
          'Standard office hours end at 7:00 PM IST. Checking out now will record an early checkout.',
      });
      return;
    }
    executeCheckOut();
  };

  const checkedIn = Boolean(todayRec?.checkIn);
  const checkedOut = Boolean(todayRec?.checkOut);
  const onLeaveToday = teamAttendance.filter(m => m.status === 'Leave');

  const kpiCards = [
    {
      id: 'members',
      label: 'Total Members',
      value: summary?.teamMembers ?? 0,
      targetTab: 'My Teams' as LeaderWorkspaceRoute,
      icon: <UsersIcon size={18} color={colors.primary} />,
    },
    {
      id: 'tasks',
      label: 'Tasks Assigned',
      value: summary?.tasksAssigned ?? 0,
      targetTab: 'Assign Task' as LeaderWorkspaceRoute,
      icon: <CheckSquareIcon size={18} color={colors.primary} />,
    },
    {
      id: 'projects-total',
      label: 'Total Projects',
      value: analytics?.projects.total ?? 0,
      targetTab: 'My Projects' as LeaderWorkspaceRoute,
      filter: { projectStatus: 'All' },
      icon: <BriefcaseIcon size={18} color={colors.primary} />,
    },
    {
      id: 'projects-done',
      label: 'Completed Projects',
      value: analytics?.projects.completed ?? 0,
      targetTab: 'My Projects' as LeaderWorkspaceRoute,
      filter: { projectStatus: 'Completed' },
      icon: <CheckSquareIcon size={18} color={colors.primary} />,
    },
    {
      id: 'projects-ongoing',
      label: 'Working Projects',
      value: analytics?.projects.ongoing ?? 0,
      targetTab: 'My Projects' as LeaderWorkspaceRoute,
      filter: { projectStatus: 'Ongoing' },
      icon: <ClockIcon size={18} color={colors.primary} />,
    },
    {
      id: 'interviews',
      label: 'Scheduled Interviews',
      value: summary?.scheduledInterviewCount ?? 0,
      targetTab: 'Hiring Requirements' as LeaderWorkspaceRoute,
      filter: { hiringTab: 'interviews' as const },
      icon: <CalendarIcon size={18} color={colors.primary} />,
    },
  ];

  const projectBars = [
    {
      name: 'Total Projects',
      count: analytics?.projects.total ?? 0,
      color: '#12637E',
      filterStatus: 'All',
    },
    {
      name: 'Completed',
      count: analytics?.projects.completed ?? 0,
      color: '#0E7490',
      filterStatus: 'Completed',
    },
    {
      name: 'Ongoing',
      count: analytics?.projects.ongoing ?? 0,
      color: '#1A9DC2',
      filterStatus: 'Ongoing',
    },
  ];
  const maxProjectBar = Math.max(1, ...projectBars.map(b => b.count));

  const attendanceBars = analytics?.attendance ?? [];
  const maxAttBar = Math.max(1, ...attendanceBars.map(b => b.count));

  const positionSlices = (analytics?.positions ?? [])
    .filter(p => p.count > 0)
    .map((p, idx) => ({
      name: p.name,
      value: p.count,
      color: POSITION_COLORS[idx % POSITION_COLORS.length],
    }));
  const totalPositions = positionSlices.reduce((acc, s) => acc + s.value, 0);

  if (loading) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>Loading team dashboard…</Text>
      </View>
    );
  }

  if (loadError && !summary && !analytics) {
    return (
      <View style={styles.loadingWrap}>
        <Text style={styles.loadingText}>{loadError}</Text>
        <TouchableOpacity
          onPress={() => {
            setLoading(true);
            loadInitialData(period);
          }}
          style={styles.retryBtn}
        >
          <Text style={styles.retryBtnText}>Retry</Text>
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
            loadInitialData(period);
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
            <View style={styles.roleChip}>
              <Text style={styles.roleChipText}>{roleLabel} Workspace</Text>
            </View>
            <Text style={styles.heroGreeting}>
              {getGreeting(nowIst.getHours())}, {userName || 'Leader'}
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
            testID="leader-hero-attendance-btn"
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

      {/* 6 KPI Cards */}
      <View style={styles.kpiGrid}>
        {kpiCards.map(card => (
          <TouchableOpacity
            key={card.id}
            activeOpacity={0.84}
            onPress={() => onNavigateTab(card.targetTab, card.filter)}
            testID={`leader-kpi-${card.id}`}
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

      {/* Employees on Holiday / Leave Today Banner */}
      {onLeaveToday.length > 0 && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            onNavigateTab('Leaves', { leaveSection: 'team', leavePeriod: 'current' })
          }
          testID="leader-leave-today-banner"
          style={styles.leaveBanner}
        >
          <View style={styles.leaveBannerIcon}>
            <CalendarIcon size={17} color={colors.primary} />
          </View>
          <View style={styles.leaveBannerBody}>
            <Text style={styles.leaveBannerTitle}>
              Employees on Holiday / Leave Today
            </Text>
            <Text style={styles.leaveBannerSub}>
              {onLeaveToday.map(m => m.name).join(', ')}
            </Text>
          </View>
          <Text style={styles.leaveBannerLink}>View →</Text>
        </TouchableOpacity>
      )}

      {/* Project Overview — Completed vs Ongoing */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionTitleGroup}>
            <View style={styles.sectionIconBox}>
              <BriefcaseIcon size={15} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>
              Project Overview — Completed vs Ongoing
            </Text>
          </View>
          {analyticsLoading && (
            <Text style={styles.refreshingNote}>Refreshing…</Text>
          )}
        </View>

        <View style={styles.barChartRow}>
          {projectBars.map(bar => {
            const pct = Math.max(14, Math.round((bar.count / maxProjectBar) * 100));
            return (
              <TouchableOpacity
                key={bar.name}
                activeOpacity={0.82}
                onPress={() =>
                  onNavigateTab('My Projects', { projectStatus: bar.filterStatus })
                }
                style={styles.barColumn}
              >
                <Text style={styles.barCountText}>{bar.count}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${pct}%`, backgroundColor: bar.color },
                    ]}
                  />
                </View>
                <Text style={styles.barLabelText} numberOfLines={2}>
                  {bar.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.projectListWrap}>
          {(analytics?.projects.details || []).length === 0 ? (
            <Text style={styles.emptySectionText}>
              No projects are assigned to your teams.
            </Text>
          ) : (
            (analytics?.projects.details || []).map(project => {
              const isCompleted = project.status === 'Completed';
              return (
                <TouchableOpacity
                  key={project._id}
                  activeOpacity={0.84}
                  onPress={() =>
                    onNavigateTab('My Projects', { projectStatus: project.status })
                  }
                  style={styles.projectItemRow}
                >
                  <View style={styles.projectItemTop}>
                    <Text style={styles.projectItemName} numberOfLines={1}>
                      {project.name}
                    </Text>
                    <View
                      style={[
                        styles.statusPill,
                        isCompleted ? styles.statusPillDone : styles.statusPillOngoing,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          isCompleted
                            ? styles.statusPillDoneText
                            : styles.statusPillOngoingText,
                        ]}
                      >
                        {project.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.projectMetaText} numberOfLines={1}>
                    Assigned: {project.assignedEmployees.join(', ') || '—'}
                  </Text>
                  <View style={styles.projectDatesRow}>
                    <Text style={styles.projectDateItem}>
                      Start: {formatISTDMY(project.startDate)}
                    </Text>
                    <Text style={styles.projectDateItem}>
                      Target: {formatISTDMY(project.expectedCompletionDate)}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </View>

      {/* Employee Attendance Analytics */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeaderBetween}>
          <View style={styles.sectionTitleGroup}>
            <View style={styles.sectionIconBox}>
              <CalendarIcon size={15} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>Employee Attendance Analytics</Text>
          </View>
          <View style={styles.periodPickerWrap}>
            <SelectModal
              value={period}
              options={PERIOD_OPTIONS}
              onChange={handlePeriodChange}
              title="Attendance Period"
              compact
            />
          </View>
        </View>

        <View style={styles.barChartRow}>
          {attendanceBars.map((item, idx) => {
            const pct = Math.max(12, Math.round((item.count / maxAttBar) * 100));
            const barColor = ATTENDANCE_CHART_COLORS[idx % ATTENDANCE_CHART_COLORS.length];
            return (
              <TouchableOpacity
                key={item.name}
                activeOpacity={0.82}
                onPress={() =>
                  onNavigateTab('Attendance', {
                    attendanceMode: 'team',
                    attendanceStatus: item.name,
                  })
                }
                style={styles.barColumn}
              >
                <Text style={styles.barCountText}>{item.count}</Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${pct}%`, backgroundColor: barColor },
                    ]}
                  />
                </View>
                <Text style={styles.barLabelText}>{item.name}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.attCategoryGrid}>
          {attendanceBars.map((item, idx) => {
            const dotColor =
              ATTENDANCE_CHART_COLORS[idx % ATTENDANCE_CHART_COLORS.length];
            return (
              <TouchableOpacity
                key={item.name}
                activeOpacity={0.82}
                onPress={() =>
                  onNavigateTab('Attendance', {
                    attendanceMode: 'team',
                    attendanceStatus: item.name,
                  })
                }
                testID={`leader-att-chip-${item.name}`}
                style={styles.attCategoryTile}
              >
                <View style={[styles.attDot, { backgroundColor: dotColor }]} />
                <Text style={styles.attCatName}>{item.name}</Text>
                <Text style={styles.attCatCount}>{item.count}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Recent Tasks */}
      <View style={styles.sectionCard}>
        <View style={styles.sectionHeaderBetween}>
          <View style={styles.sectionTitleGroup}>
            <View style={styles.sectionIconBox}>
              <CheckSquareIcon size={15} color={colors.primary} />
            </View>
            <Text style={styles.sectionTitle}>Recent Tasks</Text>
          </View>
          <TouchableOpacity
            onPress={() => onNavigateTab('Assign Task')}
            activeOpacity={0.75}
          >
            <Text style={styles.viewAllLink}>View All →</Text>
          </TouchableOpacity>
        </View>

        {(summary?.recentTasks || []).length === 0 ? (
          <Text style={styles.emptySectionText}>No recent tasks.</Text>
        ) : (
          (summary?.recentTasks || []).slice(0, 5).map((task, idx) => (
            <View
              key={task._id}
              style={[styles.taskRow, idx > 0 && styles.taskRowBorder]}
            >
              <View style={styles.taskLeft}>
                <Text style={styles.taskAssignee}>
                  {task.assignedTo?.name || 'Team Member'}
                </Text>
                <Text style={styles.taskDesc} numberOfLines={1}>
                  {task.description}
                </Text>
                <Text style={styles.taskStatus}>{task.status}</Text>
              </View>
              <Text style={styles.taskDate}>{formatISTDMY(task.assignedAt)}</Text>
            </View>
          ))
        )}
      </View>

      {/* Position Distribution Card */}
      <SummaryDonutCard
        title="Employee Distribution by Position"
        slices={positionSlices}
        totalCount={totalPositions}
        centerLabel="Active Personnel"
        onSlicePress={slice =>
          onNavigateTab('Contact Employee', { contactPosition: slice.name })
        }
      />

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
    paddingBottom: 24,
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
  roleChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  roleChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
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
  leaveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(18,99,126,0.22)',
    padding: 13,
  },
  leaveBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveBannerBody: {
    flex: 1,
  },
  leaveBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  leaveBannerSub: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
    marginTop: 2,
  },
  leaveBannerLink: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  sectionIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  refreshingNote: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  periodPickerWrap: {
    width: 112,
  },
  barChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingTop: 6,
    paddingBottom: 2,
    gap: 10,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  barCountText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  barTrack: {
    width: 34,
    height: 82,
    borderRadius: 10,
    backgroundColor: colors.background,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    padding: 2,
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabelText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    textAlign: 'center',
  },
  projectListWrap: {
    gap: 8,
  },
  projectItemRow: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    gap: 4,
  },
  projectItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  projectItemName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusPillDone: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusPillOngoing: {
    backgroundColor: colors.infoBg,
    borderColor: colors.infoBorder,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  statusPillDoneText: {
    color: '#15803D',
  },
  statusPillOngoingText: {
    color: colors.primary,
  },
  projectMetaText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  projectDatesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  projectDateItem: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  attCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  attCategoryTile: {
    width: '48.3%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.background,
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  attDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  attCatName: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  attCatCount: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  emptySectionText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 14,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
  },
  taskRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  taskLeft: {
    flex: 1,
    gap: 2,
  },
  taskAssignee: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  taskDesc: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  taskStatus: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: colors.primary,
  },
  taskDate: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
}));
