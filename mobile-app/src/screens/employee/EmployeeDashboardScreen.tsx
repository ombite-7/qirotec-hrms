import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AttendanceRecord,
  EmployeeProjectSummary,
  EmployeeTaskSummary,
  HolidayRecord,
  LeaveRecord,
} from '../../services/mockEmployeeService';
import {
  employeeCheckInApi,
  employeeCheckOutApi,
  getEmployeeAttendanceByDateApi,
  getEmployeeAttendanceRangeApi,
  getEmployeeDashboardApi,
  getEmployeeHolidaysRangeApi,
} from '../../services/api/employeeApi';
import { colors } from '../../theme/colors';
import {
  formatHeroDate,
  formatISTDMY,
  formatTime12h,
  getISTDate,
  getTodayISTKey,
  pad2,
  SHORT_WEEKDAYS,
  toYMD,
} from '../../utils/dateUtils';
import {
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  LogInIcon,
  LogOutIcon,
} from '../../components/common/AppIcons';
import { SummaryDonutCard } from '../../components/employee/SummaryDonutCard';
import { TimingConfirmModal } from '../../components/employee/TimingConfirmModal';
import { EmployeeWorkspaceRoute } from '../../components/common/EmployeeDrawer';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeDashboardScreenProps {
  userName: string;
  onNavigateTab: (
    tab: EmployeeWorkspaceRoute,
    filter?: { attendanceStatus?: string; taskStatus?: string },
  ) => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const EmployeeDashboardScreen: React.FC<EmployeeDashboardScreenProps> = ({
  userName,
  onNavigateTab,
  onShowToast,
}) => {
  const styles = getStyles();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  const [presentDays, setPresentDays] = useState(0);
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [tasks, setTasks] = useState<EmployeeTaskSummary[]>([]);
  const [projects, setProjects] = useState<EmployeeProjectSummary[]>([]);
  const [upcomingHolidays, setUpcomingHolidays] = useState<HolidayRecord[]>([]);

  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    confirmLabel: 'OK',
    onConfirm: () => {},
  });

  useEffect(() => {
    const id = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const nowIST = getISTDate();
      const year = nowIST.getFullYear();
      const month = nowIST.getMonth();
      const monthStart = `${year}-${pad2(month + 1)}-01`;
      const monthEnd = `${year}-${pad2(month + 1)}-${pad2(
        new Date(year, month + 1, 0).getDate(),
      )}`;
      const todayKey = getTodayISTKey();
      const holEnd = toYMD(new Date(year, month + 3, 0));

      const [dash, todayAtt, monthAtt, hols] = await Promise.all([
        getEmployeeDashboardApi(userName),
        getEmployeeAttendanceByDateApi(todayKey),
        getEmployeeAttendanceRangeApi(monthStart, monthEnd),
        getEmployeeHolidaysRangeApi(todayKey, holEnd),
      ]);

      setTodayAttendance(todayAtt);
      setPresentDays(
        Object.values(monthAtt).filter(r => Boolean(r?.checkIn)).length,
      );
      setLeaves(dash.leaves);
      setTasks(dash.tasks);
      setProjects(dash.projects);
      setUpcomingHolidays(hols.filter(h => h.type !== 'WEEKEND').slice(0, 5));
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load dashboard data',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast, userName]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const executeAttendanceAction = async (type: 'checkin' | 'checkout') => {
    setConfirmModal(prev => ({ ...prev, visible: false }));
    setActionLoading(true);
    try {
      if (type === 'checkin') {
        await employeeCheckInApi();
        onShowToast('success', 'Successfully checked in!');
      } else {
        await employeeCheckOutApi();
        onShowToast('success', 'Successfully checked out!');
      }
      await loadDashboard();
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Attendance action failed',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickAttendance = (type: 'checkin' | 'checkout') => {
    const todayKey = getTodayISTKey();
    const todayLeave = leaves.find(
      lv =>
        lv.status === 'Approved' &&
        lv.fromDate <= todayKey &&
        lv.toDate >= todayKey,
    );
    const halfDayType = todayLeave?.halfDay ? todayLeave.halfDayType : null;
    const nowIST = getISTDate();
    const totalMinutes = nowIST.getHours() * 60 + nowIST.getMinutes();

    if (type === 'checkin') {
      const threshold = halfDayType === 'first_half' ? 14 * 60 + 30 : 10 * 60;
      if (totalMinutes > threshold) {
        const diff = totalMinutes - threshold;
        setConfirmModal({
          visible: true,
          title: 'Late Check-In Alert',
          message: `You are checking in late by ${diff} minutes. Salary deduction may apply.`,
          confirmLabel: 'Continue Check-In',
          onConfirm: () => executeAttendanceAction('checkin'),
        });
        return;
      }
    } else {
      const threshold = halfDayType === 'second_half' ? 14 * 60 : 18 * 60 + 30;
      if (totalMinutes < threshold) {
        const diff = threshold - totalMinutes;
        setConfirmModal({
          visible: true,
          title: 'Early Check-Out Alert',
          message: `You are checking out ${diff} minutes early. Salary deduction may apply.`,
          confirmLabel: 'Check Out Anyway',
          onConfirm: () => executeAttendanceAction('checkout'),
        });
        return;
      }
    }

    executeAttendanceAction(type);
  };

  const hasCheckedIn = Boolean(todayAttendance?.checkIn);
  const hasCheckedOut = Boolean(todayAttendance?.checkOut);
  const pendingLeaves = leaves.filter(l => l.status === 'Pending').length;
  const completedTasks = tasks.filter(t => t.status === 'Completed').length;

  const taskSlices = [
    {
      name: 'Pending',
      value: tasks.filter(t => t.status === 'Pending').length,
      color: '#94A3B8',
    },
    {
      name: 'In Progress',
      value: tasks.filter(t => t.status === 'In Progress').length,
      color: '#1A9DC2',
    },
    {
      name: 'Completed',
      value: completedTasks,
      color: '#12637E',
    },
  ];

  const kpiCards = [
    {
      label: 'Present Days This Month',
      val: loading ? '--' : presentDays,
      icon: <CalendarIcon size={17} color={colors.primary} />,
      onPress: () => onNavigateTab('attendance', { attendanceStatus: 'Present' }),
    },
    {
      label: 'Pending Leave Applications',
      val: loading ? '--' : pendingLeaves,
      icon: <ClockIcon size={17} color={colors.primary} />,
      onPress: () => onNavigateTab('leaves'),
    },
    {
      label: 'Completed Tasks',
      val: loading ? '--' : completedTasks,
      icon: <CheckSquareIcon size={17} color={colors.primary} />,
      onPress: () => onNavigateTab('tasks'),
    },
    {
      label: 'Assigned Projects',
      val: loading ? '--' : projects.length,
      icon: <BriefcaseIcon size={17} color={colors.primary} />,
      onPress: () => onNavigateTab('projects'),
    },
  ];

  const statusPillStyle = (status: string) => {
    if (status === 'Completed' || status === 'Approved') {
      return { bg: '#E6F4F7', text: '#12637E' };
    }
    if (status === 'In Progress' || status === 'Pending') {
      return { bg: '#E6F4F7', text: '#1A9DC2' };
    }
    return { bg: '#F1F5F9', text: '#64748B' };
  };

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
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
        {/* Hero Banner (matches DashboardHeroBanner.jsx) */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.accentBar} />
            <View style={styles.heroGreetingCol}>
              <Text style={styles.heroGreeting}>
                Welcome back,{' '}
                <Text style={styles.heroName}>{userName || 'Employee'}</Text>! 👋
              </Text>
              <Text style={styles.heroQuote}>
                “Great teams build great achievements”
              </Text>
            </View>
          </View>

          <View style={styles.heroBottomRow}>
            <View style={styles.dateTimeBox}>
              <View style={styles.dateRow}>
                <CalendarIcon size={12} color={colors.primary} />
                <Text style={styles.dateText}>{formatHeroDate(currentTime)}</Text>
              </View>
              <Text style={styles.timeText}>
                {formatTime12h(currentTime.toISOString())}
              </Text>
            </View>

            {!hasCheckedIn ? (
              <TouchableOpacity
                onPress={() => handleQuickAttendance('checkin')}
                disabled={actionLoading}
                activeOpacity={0.85}
                style={[styles.quickBtn, actionLoading && styles.disabledBtn]}
              >
                <LogInIcon size={16} color="#FFFFFF" />
                <Text style={styles.quickBtnText}>Check In</Text>
              </TouchableOpacity>
            ) : !hasCheckedOut ? (
              <TouchableOpacity
                onPress={() => handleQuickAttendance('checkout')}
                disabled={actionLoading}
                activeOpacity={0.85}
                style={[styles.quickBtn, actionLoading && styles.disabledBtn]}
              >
                <LogOutIcon size={16} color="#FFFFFF" />
                <Text style={styles.quickBtnText}>Check Out</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.completedBadge}>
                <Text style={styles.completedBadgeText}>✓ Completed</Text>
              </View>
            )}
          </View>
        </View>

        {/* KPI Cards Grid (matches DashboardKpiGrid.jsx) */}
        <View style={styles.kpiGrid}>
          {kpiCards.map(card => (
            <TouchableOpacity
              key={card.label}
              onPress={card.onPress}
              activeOpacity={0.82}
              style={styles.kpiCard}
            >
              <View style={styles.kpiCornerWave} />
              <View style={styles.kpiTop}>
                <View style={styles.kpiIconBox}>{card.icon}</View>
                <Text style={styles.kpiMore}>⋮</Text>
              </View>
              <View style={styles.kpiMid}>
                <Text style={styles.kpiVal}>{card.val}</Text>
                <Text numberOfLines={2} style={styles.kpiLabel}>
                  {card.label}
                </Text>
              </View>
              <Text style={styles.kpiAction}>View Details →</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Task Summary Donut Card */}
        <SummaryDonutCard
          title="My Task Summary"
          actionLabel="View All"
          onAction={() => onNavigateTab('tasks')}
          slices={taskSlices}
          totalCount={tasks.length}
          centerLabel="Assigned Tasks"
          onSlicePress={slice =>
            onNavigateTab('tasks', { taskStatus: slice.name })
          }
        />

        {/* My Recent Leave Applications */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.sectionBadge}>
                <CalendarIcon size={16} color={colors.primary} />
              </View>
              <Text style={styles.sectionTitle}>My Recent Leave Applications</Text>
            </View>
            <TouchableOpacity onPress={() => onNavigateTab('leaves')}>
              <Text style={styles.viewAllLink}>View All</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <Text style={styles.emptyText}>Loading leave applications...</Text>
          ) : leaves.length === 0 ? (
            <Text style={styles.emptyText}>No leave applications yet.</Text>
          ) : (
            <View style={styles.listGap}>
              {leaves.slice(0, 5).map(leave => {
                const pill = statusPillStyle(leave.status);
                return (
                  <TouchableOpacity
                    key={leave._id}
                    onPress={() => onNavigateTab('leaves')}
                    activeOpacity={0.75}
                    style={styles.listRow}
                  >
                    <View style={styles.listRowMain}>
                      <Text style={styles.listPrimary}>
                        {leave.leaveType || 'Other'} · {leave.totalDays} day(s)
                      </Text>
                      <Text style={styles.listSecondary}>
                        {formatISTDMY(leave.fromDate)} → {formatISTDMY(leave.toDate)}
                      </Text>
                    </View>
                    <View style={[styles.pillBadge, { backgroundColor: pill.bg }]}>
                      <Text style={[styles.pillText, { color: pill.text }]}>
                        {leave.status}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* My Recent Tasks */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.sectionBadge}>
                <CheckSquareIcon size={16} color={colors.primary} />
              </View>
              <Text style={styles.sectionTitle}>My Recent Tasks</Text>
            </View>
            <TouchableOpacity onPress={() => onNavigateTab('tasks')}>
              <Text style={styles.viewAllLink}>View All</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <Text style={styles.emptyText}>Loading tasks...</Text>
          ) : tasks.length === 0 ? (
            <Text style={styles.emptyText}>No tasks assigned.</Text>
          ) : (
            <View style={styles.listGap}>
              {tasks.slice(0, 5).map(task => {
                const pill = statusPillStyle(task.status);
                return (
                  <TouchableOpacity
                    key={task._id}
                    onPress={() => onNavigateTab('tasks')}
                    activeOpacity={0.75}
                    style={styles.listRow}
                  >
                    <View style={styles.listRowMain}>
                      <Text numberOfLines={2} style={styles.listPrimary}>
                        {task.description}
                      </Text>
                      <Text style={styles.listSecondary}>
                        {task.project?.name || '—'}
                      </Text>
                    </View>
                    <View style={[styles.pillBadge, { backgroundColor: pill.bg }]}>
                      <Text style={[styles.pillText, { color: pill.text }]}>
                        {task.status}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {/* Upcoming Holidays */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.sectionBadge}>
                <CalendarIcon size={16} color={colors.primary} />
              </View>
              <Text style={styles.sectionTitle}>Upcoming Holidays</Text>
            </View>
            <TouchableOpacity onPress={() => onNavigateTab('holidays')}>
              <Text style={styles.viewAllLink}>View All</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <Text style={styles.emptyText}>Loading holidays...</Text>
          ) : upcomingHolidays.length === 0 ? (
            <Text style={styles.emptyText}>No upcoming public holidays.</Text>
          ) : (
            <View style={styles.listGap}>
              {upcomingHolidays.map(holiday => {
                const [y, m, d] = holiday.date.split('-').map(Number);
                const weekday = SHORT_WEEKDAYS[new Date(y, m - 1, d).getDay()];
                return (
                  <TouchableOpacity
                    key={`${holiday.date}-${holiday.description}`}
                    onPress={() => onNavigateTab('holidays')}
                    activeOpacity={0.75}
                    style={styles.listRow}
                  >
                    <View style={styles.listRowMain}>
                      <Text style={styles.listPrimary}>{holiday.description}</Text>
                      <Text style={styles.listSecondary}>
                        {formatISTDMY(`${holiday.date}T00:00:00`)}
                      </Text>
                    </View>
                    <View style={styles.dayBadge}>
                      <Text style={styles.dayBadgeText}>{weekday}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <TimingConfirmModal
        visible={confirmModal.visible}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, visible: false }))}
      />
    </>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  heroCard: {
    backgroundColor: '#E6F4F8',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#D2E6EE',
    padding: 16,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  accentBar: {
    width: 5,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.primary,
  },
  heroGreetingCol: {
    flex: 1,
    gap: 3,
  },
  heroGreeting: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  heroName: {
    color: '#0E7490',
  },
  heroQuote: {
    fontSize: 12.5,
    fontWeight: '600',
    fontStyle: 'italic',
    color: '#475569',
  },
  heroBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  dateTimeBox: {
    flex: 1,
    backgroundColor: '#FBFBF8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  timeText: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
  quickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 44,
    minWidth: 126,
  },
  quickBtnText: {
    color: colors.surface,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  completedBadge: {
    height: 44,
    minWidth: 126,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    backgroundColor: 'rgba(18, 99, 126, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  completedBadgeText: {
    color: colors.primary,
    fontSize: 12.5,
    fontWeight: '800',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    width: '48.4%',
    minHeight: 132,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  kpiCornerWave: {
    position: 'absolute',
    right: -18,
    bottom: -18,
    width: 72,
    height: 52,
    borderTopLeftRadius: 48,
    backgroundColor: 'rgba(26, 157, 194, 0.14)',
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E6F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiMore: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  kpiMid: {
    gap: 4,
    marginVertical: 6,
  },
  kpiVal: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  kpiAction: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  sectionCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sectionBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E6F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  viewAllLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyText: {
    paddingVertical: 18,
    textAlign: 'center',
    fontSize: 13,
    color: colors.textSecondary,
  },
  listGap: {
    gap: 8,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  listRowMain: {
    flex: 1,
    gap: 2,
  },
  listPrimary: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  listSecondary: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  pillBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dayBadge: {
    borderRadius: 8,
    backgroundColor: '#E6F4F7',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dayBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
}));
