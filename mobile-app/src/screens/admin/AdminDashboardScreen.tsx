import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BriefcaseIcon,
  CalendarIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { AdminWorkspaceRoute } from '../../components/admin/AdminDrawer';
import {
  DonutSlice,
  SummaryDonutCard,
} from '../../components/employee/SummaryDonutCard';
import { AdminDashboardSummary } from '../../services/mockAdminService';
import { getAdminDashboardSummaryApi } from '../../services/api/adminApi';
import { colors } from '../../theme/colors';
import { formatHeroDate, getISTDate } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

export interface AdminNavFilter {
  role?: string;
  position?: string;
  attendanceStatus?: string;
  leaveStatus?: string;
  projectStatus?: string;
  taskStatus?: string;
  verificationStatus?: string;
}

interface AdminDashboardScreenProps {
  userName: string;
  onNavigateTab: (tab: AdminWorkspaceRoute, filter?: AdminNavFilter) => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getSummaryFn?: () => Promise<AdminDashboardSummary>;
}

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

export const AdminDashboardScreen: React.FC<AdminDashboardScreenProps> = ({
  userName,
  onNavigateTab,
  onShowToast,
  getSummaryFn = getAdminDashboardSummaryApi,
}) => {
  const styles = getStyles();
  const [summary, setSummary] = useState<AdminDashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [leaveStatusFilter, setLeaveStatusFilter] = useState('All');

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const res = await getSummaryFn();
        setSummary(res);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load dashboard';
        setError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getSummaryFn, onShowToast],
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading && !summary) {
    return (
      <View style={styles.loaderWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loaderText}>Loading Admin dashboard...</Text>
      </View>
    );
  }

  if (error && !summary) {
    return (
      <View style={styles.loaderWrap} testID="admin-dashboard-error">
        <Text style={styles.errorTitle}>Unable to load Admin dashboard</Text>
        <Text style={styles.emptyText}>{error}</Text>
        <TouchableOpacity
          onPress={() => loadDashboard()}
          testID="admin-dashboard-retry"
          style={styles.retryBtn}
        >
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!summary) {
    return null;
  }

  const now = getISTDate();

  const kpiCards: {
    label: string;
    val: number;
    icon: React.ReactNode;
    target: AdminWorkspaceRoute;
    filter?: AdminNavFilter;
    testID: string;
  }[] = [
    {
      label: 'Total Managers',
      val: summary.totalManagers,
      icon: <BriefcaseIcon size={16} color={colors.primary} />,
      target: 'Employee Management',
      filter: { role: 'manager' },
      testID: 'admin-kpi-managers',
    },
    {
      label: 'Total Team Leaders',
      val: summary.totalTeamLeads,
      icon: <UserCheckIcon size={16} color={colors.primary} />,
      target: 'Employee Management',
      filter: { role: 'team_lead' },
      testID: 'admin-kpi-team-leads',
    },
    {
      label: 'Total Tech Leaders',
      val: summary.totalTechLeads,
      icon: <UserCheckIcon size={16} color={colors.primary} />,
      target: 'Employee Management',
      filter: { role: 'tech_lead' },
      testID: 'admin-kpi-tech-leads',
    },
    {
      label: 'Total BA',
      val: summary.totalBA,
      icon: <UsersIcon size={16} color={colors.primary} />,
      target: 'Employee Management',
      filter: { position: 'BA' },
      testID: 'admin-kpi-ba',
    },
    {
      label: 'Total Sales Executives',
      val: summary.totalSalesExecutives,
      icon: <UsersIcon size={16} color={colors.primary} />,
      target: 'Employee Management',
      filter: { position: 'Sales Executive' },
      testID: 'admin-kpi-sales',
    },
    {
      label: 'Total Attendance',
      val: summary.todaysPresent,
      icon: <CalendarIcon size={16} color={colors.primary} />,
      target: 'Attendance',
      filter: { attendanceStatus: 'Present' },
      testID: 'admin-kpi-attendance',
    },
    {
      label: 'Employees on Leave Today',
      val: summary.todayLeaveCount,
      icon: <CalendarIcon size={16} color={colors.primary} />,
      target: 'Leaves',
      filter: { leaveStatus: 'Approved' },
      testID: 'admin-kpi-leaves',
    },
    {
      label: 'Total Projects',
      val: summary.totalProjects,
      icon: <BriefcaseIcon size={16} color={colors.primary} />,
      target: 'Projects',
      filter: { projectStatus: 'All' },
      testID: 'admin-kpi-projects',
    },
    {
      label: 'Pending Profiles',
      val: summary.pendingProfiles,
      icon: <ShieldCheckIcon size={16} color={colors.primary} />,
      target: 'Profile Verification',
      filter: { verificationStatus: 'pending' },
      testID: 'admin-kpi-profiles',
    },
  ];

  const positionSlices: DonutSlice[] = summary.positionDistribution.map(
    (item, idx) => ({
      name: item.position,
      value: item.count,
      color: POSITION_COLORS[idx % POSITION_COLORS.length],
    }),
  );
  const totalPositions = positionSlices.reduce((acc, s) => acc + s.value, 0);

  const filteredLeaves = summary.recentLeaves.filter(l =>
    leaveStatusFilter === 'All' ? true : l.status === leaveStatusFilter,
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadDashboard(true)}
          tintColor={colors.primary}
        />
      }
    >
      {/* Hero Banner */}
      <View style={styles.hero}>
        <Text style={styles.heroGreeting}>
          {getGreeting(now.getHours())}, {userName || 'Admin'}
        </Text>
        <Text style={styles.heroDate}>{formatHeroDate(now)}</Text>
      </View>

      {/* 9 KPI Cards */}
      <View style={styles.kpiGrid}>
        {kpiCards.map(card => (
          <TouchableOpacity
            key={card.label}
            activeOpacity={0.85}
            onPress={() => onNavigateTab(card.target, card.filter)}
            testID={card.testID}
            style={styles.kpiCard}
          >
            <View style={styles.kpiTop}>
              <View style={styles.kpiIcon}>{card.icon}</View>
              <Text style={styles.kpiValue}>{card.val}</Text>
            </View>
            <Text style={styles.kpiLabel} numberOfLines={2}>
              {card.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Project Summary Donut */}
      <SummaryDonutCard
        title="Project Summary"
        actionLabel="View All"
        onAction={() => onNavigateTab('Projects')}
        slices={summary.projectStatusCounts}
        totalCount={summary.totalProjects}
        centerLabel="Total Projects"
        onSlicePress={slice =>
          onNavigateTab('Projects', { projectStatus: slice.name })
        }
      />

      {/* Position Distribution Donut */}
      <SummaryDonutCard
        title="Position Distribution"
        actionLabel="Directory"
        onAction={() => onNavigateTab('Employee Management')}
        slices={positionSlices}
        totalCount={totalPositions}
        centerLabel="Employees"
        onSlicePress={slice =>
          onNavigateTab('Employee Management', { position: slice.name })
        }
      />

      {/* Leave Requests Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Leave Requests</Text>
          <TouchableOpacity
            onPress={() =>
              onNavigateTab('Leaves', {
                leaveStatus: leaveStatusFilter === 'All' ? '' : leaveStatusFilter,
              })
            }
          >
            <Text style={styles.viewAll}>View All →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.filterRow}>
          {(['All', 'Pending', 'Approved', 'Rejected'] as const).map(st => (
            <TouchableOpacity
              key={st}
              onPress={() => setLeaveStatusFilter(st)}
              style={[
                styles.chip,
                leaveStatusFilter === st && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  leaveStatusFilter === st && styles.chipTextActive,
                ]}
              >
                {st}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {filteredLeaves.length === 0 ? (
          <Text style={styles.emptyText}>No leave requests match this filter.</Text>
        ) : (
          filteredLeaves.map(item => (
            <View key={item._id} style={styles.leaveRow}>
              <View style={styles.leaveMain}>
                <Text style={styles.leaveName}>{item.userName}</Text>
                <Text style={styles.leaveSub}>
                  {item.leaveType} • {item.fromDate}
                </Text>
              </View>
              <View
                style={[
                  styles.badge,
                  item.status === 'Approved'
                    ? styles.badgeGreen
                    : item.status === 'Rejected'
                    ? styles.badgeRed
                    : styles.badgeAmber,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    item.status === 'Approved'
                      ? styles.textGreen
                      : item.status === 'Rejected'
                      ? styles.textRed
                      : styles.textAmber,
                  ]}
                >
                  {item.status}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 12 },
  loaderWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20 },
  loaderText: { fontSize: 13, color: colors.textSecondary, fontWeight: '600' },
  errorTitle: { fontSize: 15, fontWeight: '800', color: colors.dangerText },
  retryBtn: {
    marginTop: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 18,
    gap: 4,
  },
  heroGreeting: { fontSize: 20, fontWeight: '900', color: '#FFFFFF' },
  heroDate: { fontSize: 12.5, fontWeight: '600', color: 'rgba(255,255,255,0.86)' },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  kpiCard: {
    width: '31.5%',
    minWidth: 100,
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    gap: 7,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: { fontSize: 20, fontWeight: '900', color: colors.textPrimary },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    lineHeight: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary },
  viewAll: { fontSize: 12.5, fontWeight: '800', color: colors.primary },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  emptyText: { fontSize: 12.5, color: colors.textSecondary, textAlign: 'center', paddingVertical: 8 },
  leaveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 10,
  },
  leaveMain: { flex: 1 },
  leaveName: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  leaveSub: { fontSize: 11.5, color: colors.textSecondary },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeRed: { backgroundColor: colors.dangerBg },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textRed: { color: colors.dangerText },
}));
