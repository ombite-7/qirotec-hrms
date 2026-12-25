import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CoffeeIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { BreakHistoryModal } from '../../components/employee/BreakHistoryModal';
import { BreakSession } from '../../services/mockEmployeeService';
import {
  buildHRPresenceReportFromRows,
  getHROrgAttendanceApi,
} from '../../services/api/hrApi';
import {
  HRAttendanceRoleCategory,
  HROrgAttendanceRow,
  HRPresenceReportSummary,
} from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import {
  convertDMYToYMD,
  formatDMY,
  formatTime12h,
  getTodayISTKey,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRManageAttendanceScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ROLE_CATEGORY_OPTIONS: SelectOption<string>[] = [
  { label: 'All Roles', value: '' },
  { label: 'Employee', value: 'employee' },
  { label: 'Team Lead', value: 'team-lead' },
  { label: 'Tech Lead', value: 'tech-lead' },
];

const STATUS_OPTIONS: SelectOption<string>[] = [
  { label: 'All Statuses', value: '' },
  { label: 'Present', value: 'Present' },
  { label: 'Absent', value: 'Absent' },
  { label: 'Leave', value: 'Leave' },
  { label: 'Late', value: 'Late' },
];

const getRowCategory = (row: HROrgAttendanceRow): HRAttendanceRoleCategory => {
  if (row.user.role === 'team_lead') return 'team-lead';
  if (row.user.role === 'tech_lead') return 'tech-lead';
  return 'employee';
};

const formatCategoryLabel = (cat: HRAttendanceRoleCategory) => {
  if (cat === 'team-lead') return 'Team Lead';
  if (cat === 'tech-lead') return 'Tech Lead';
  return 'Employee';
};

const isPresentRow = (row: HROrgAttendanceRow) =>
  row.status === 'Present' ||
  row.status === 'Late' ||
  row.status === 'Early Checkout' ||
  row.status === 'Half Day' ||
  Boolean(row.checkIn);

const formatDuration = (mins: number) => {
  if (!mins || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export const HRManageAttendanceScreen: React.FC<
  HRManageAttendanceScreenProps
> = ({ onShowToast }) => {
  const styles = getStyles();
  const [viewMode, setViewMode] = useState<'roster' | 'report'>('roster');
  const [dateDMY, setDateDMY] = useState<string>(() =>
    formatDMY(getTodayISTKey()),
  );
  const [rows, setRows] = useState<HROrgAttendanceRow[]>([]);
  const [report, setReport] = useState<HRPresenceReportSummary | null>(null);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [breakModal, setBreakModal] = useState<{
    visible: boolean;
    date: string;
    breaks: BreakSession[];
    totalMinutes: number;
  }>({ visible: false, date: '', breaks: [], totalMinutes: 0 });

  const targetYMD = convertDMYToYMD(dateDMY) || getTodayISTKey();

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const attRes = await getHROrgAttendanceApi(targetYMD);
      setRows(attRes);
      setReport(buildHRPresenceReportFromRows(targetYMD, attRes));
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load attendance';
      setRows([]);
      setReport(null);
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast, targetYMD]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredRows = rows.filter(row => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [row.user.name, row.user.employeeId, row.user.department, row.user.position]
        .some(val => String(val || '').toLowerCase().includes(q));
    const matchesRole = !roleFilter || getRowCategory(row) === roleFilter;
    const matchesStatus =
      !statusFilter ||
      (statusFilter === 'Present'
        ? isPresentRow(row)
        : row.status.toLowerCase() === statusFilter.toLowerCase());
    return matchesSearch && matchesRole && matchesStatus;
  });

  const presentCount = filteredRows.filter(isPresentRow).length;
  const absentCount = filteredRows.filter(r => r.status === 'Absent').length;
  const leaveCount = filteredRows.filter(r => r.status === 'Leave').length;

  return (
    <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Switcher: Daily Roster vs Presence Report */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          onPress={() => setViewMode('roster')}
          testID="hr-org-att-tab-roster"
          style={[
            styles.segmentBtn,
            viewMode === 'roster' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentLabel,
              viewMode === 'roster' && styles.segmentLabelActive,
            ]}
          >
            Daily Roster
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setViewMode('report')}
          testID="hr-org-att-tab-report"
          style={[
            styles.segmentBtn,
            viewMode === 'report' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentLabel,
              viewMode === 'report' && styles.segmentLabelActive,
            ]}
          >
            Presence Report
          </Text>
        </TouchableOpacity>
      </View>

      {/* Date Picker */}
      <View style={styles.filterCard}>
        <Text style={styles.fieldLabel}>ATTENDANCE DATE</Text>
        <DatePickerModal
          value={dateDMY}
          onChange={setDateDMY}
          placeholder="DD/MM/YYYY"
        />

        {viewMode === 'roster' && (
          <>
            <View style={styles.searchBox}>
              <SearchIcon size={15} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search name, ID, position..."
                placeholderTextColor={colors.textMuted}
                testID="hr-org-att-search"
                style={styles.searchInput}
              />
            </View>

            <View style={styles.rowGap}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>ROLE CATEGORY</Text>
                <SelectModal
                  value={roleFilter}
                  options={ROLE_CATEGORY_OPTIONS}
                  onChange={setRoleFilter}
                  title="Filter Role Category"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>STATUS</Text>
                <SelectModal
                  value={statusFilter}
                  options={STATUS_OPTIONS}
                  onChange={setStatusFilter}
                  title="Filter Status"
                />
              </View>
            </View>
          </>
        )}
      </View>

      {viewMode === 'roster' ? (
        <>
          <View style={styles.summaryStrip}>
            {[
              { label: 'Present', count: presentCount, color: '#15803D' },
              { label: 'Absent', count: absentCount, color: colors.dangerText },
              { label: 'On Leave', count: leaveCount, color: '#B45309' },
            ].map(item => (
              <View key={item.label} style={styles.summaryTile}>
                <Text style={[styles.summaryNum, { color: item.color }]}>
                  {item.count}
                </Text>
                <Text style={styles.summaryLabel}>{item.label}</Text>
              </View>
            ))}
          </View>

          {loading ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>Loading attendance roster...</Text>
            </View>
          ) : loadError ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>{loadError}</Text>
              <TouchableOpacity
                onPress={() => {
                  setLoading(true);
                  loadData();
                }}
                style={styles.retryBtn}
              >
                <Text style={styles.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : filteredRows.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>
                No attendance records match your filters.
              </Text>
            </View>
          ) : (
            filteredRows.map(row => {
              const cat = getRowCategory(row);
              const statusTheme =
                row.status === 'Present'
                  ? { bg: '#ECFDF5', border: '#A7F3D0', text: '#15803D' }
                  : row.status === 'Late'
                    ? { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' }
                    : row.status === 'Leave'
                      ? { bg: '#ECFEFF', border: '#A5F3FC', text: '#0E7490' }
                      : { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };

              return (
                <View
                  key={row._id}
                  testID={`hr-org-att-row-${row._id}`}
                  style={styles.card}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.empInfoCol}>
                      <Text style={styles.empName}>{row.user.name}</Text>
                      <Text style={styles.empMeta}>
                        {row.user.employeeId} • {row.user.department}
                      </Text>
                    </View>
                    <View style={styles.badgeStack}>
                      <View style={styles.catChip}>
                        <Text style={styles.catChipText}>
                          {formatCategoryLabel(cat)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: statusTheme.bg,
                            borderColor: statusTheme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: statusTheme.text },
                          ]}
                        >
                          {row.status}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.metricsStrip}>
                    <View style={styles.metricCol}>
                      <Text style={styles.metricLabel}>CHECK-IN</Text>
                      <Text style={styles.metricVal}>
                        {row.checkIn ? formatTime12h(row.checkIn) : '—'}
                      </Text>
                    </View>
                    <View style={styles.metricCol}>
                      <Text style={styles.metricLabel}>CHECK-OUT</Text>
                      <Text style={styles.metricVal}>
                        {row.checkOut ? formatTime12h(row.checkOut) : '—'}
                      </Text>
                    </View>
                    <View style={styles.metricCol}>
                      <Text style={styles.metricLabel}>HOURS</Text>
                      <Text style={styles.metricVal}>
                        {formatDuration(row.total_working_minutes)}
                      </Text>
                    </View>
                  </View>

                  {row.breaks.length > 0 && (
                    <TouchableOpacity
                      onPress={() =>
                        setBreakModal({
                          visible: true,
                          date: row.date,
                          breaks: row.breaks,
                          totalMinutes: row.total_break_minutes,
                        })
                      }
                      style={styles.breakLink}
                    >
                      <CoffeeIcon size={13} color={colors.primary} />
                      <Text style={styles.breakLinkText}>
                        View Breaks ({row.total_break_minutes} min)
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </>
      ) : (
        <>
          {/* Presence Report Summary */}
          {report ? (
            <>
              <View style={styles.reportHero}>
                <Text style={styles.reportHeroLabel}>
                  Overall Presence Rate ({report.date})
                </Text>
                <Text style={styles.reportHeroPct}>
                  {report.attendanceRatePct}%
                </Text>
                <Text style={styles.reportHeroSub}>
                  {report.presentCount} of {report.totalHeadcount} present •{' '}
                  {report.lateCount} late • {report.leaveCount} on leave •{' '}
                  {report.absentCount} absent
                </Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  Breakdown by Role Category
                </Text>
                {report.byCategory.map(cat => (
                  <View key={cat.category} style={styles.reportRow}>
                    <Text style={styles.reportRowTitle}>{cat.label}</Text>
                    <Text style={styles.reportRowMeta}>
                      Present {cat.present}/{cat.total} • Leave {cat.leave} •
                      Absent {cat.absent}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Breakdown by Department</Text>
                {report.byDepartment.map(dept => (
                  <View key={dept.department} style={styles.reportRow}>
                    <Text style={styles.reportRowTitle}>{dept.department}</Text>
                    <Text style={styles.reportRowMeta}>
                      Present {dept.present}/{dept.total} • Leave {dept.leave} •
                      Absent {dept.absent}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <View style={styles.card}>
              <Text style={styles.emptyText}>Loading presence report...</Text>
            </View>
          )}
        </>
      )}

      <BreakHistoryModal
        visible={breakModal.visible}
        date={breakModal.date}
        breaks={breakModal.breaks}
        totalMinutes={breakModal.totalMinutes}
        onClose={() =>
          setBreakModal({ visible: false, date: '', breaks: [], totalMinutes: 0 })
        }
      />
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 26, gap: 12 },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: { backgroundColor: colors.primary },
  segmentLabel: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  segmentLabelActive: { color: '#FFFFFF' },
  filterCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 13, color: colors.textPrimary, paddingVertical: 0 },
  rowGap: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 4 },
  summaryStrip: { flexDirection: 'row', gap: 8 },
  summaryTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 2,
  },
  summaryNum: { fontSize: 20, fontWeight: '900' },
  summaryLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 9,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 14,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  empInfoCol: { flex: 1, gap: 2 },
  empName: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  empMeta: { fontSize: 11.5, color: colors.textSecondary },
  badgeStack: { alignItems: 'flex-end', gap: 4 },
  catChip: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  catChipText: { fontSize: 10, fontWeight: '800', color: colors.primary },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusBadgeText: { fontSize: 10.5, fontWeight: '800' },
  metricsStrip: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  metricCol: { flex: 1, gap: 2 },
  metricLabel: { fontSize: 9.5, fontWeight: '800', color: colors.textMuted },
  metricVal: { fontSize: 12, fontWeight: '800', color: colors.textPrimary },
  breakLink: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
  },
  breakLinkText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  reportHero: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    gap: 4,
  },
  reportHeroLabel: { fontSize: 12, fontWeight: '700', color: '#E0F2FE' },
  reportHeroPct: { fontSize: 34, fontWeight: '900', color: '#FFFFFF' },
  reportHeroSub: { fontSize: 12, fontWeight: '600', color: '#E0F2FE', textAlign: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  reportRow: {
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 11,
    gap: 2,
  },
  reportRowTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  reportRowMeta: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  retryBtn: {
    marginTop: 10,
    alignSelf: 'center',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
}));
