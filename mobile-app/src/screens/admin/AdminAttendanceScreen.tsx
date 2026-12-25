import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CloseIcon, SearchIcon } from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import {
  AdminPresenceReportWithDetails,
  getAdminAttendanceByDateApi,
  getAdminPresenceReportApi,
} from '../../services/api/adminApi';
import {
  AdminAttendanceRow,
  AdminPresenceReport,
} from '../../services/mockAdminService';
import { colors } from '../../theme/colors';
import {
  formatDMY,
  formatTime12h,
  getTodayISTKey,
  parseDMY,
  toYMD,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminAttendanceScreenProps {
  initialStatus?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getAttendanceFn?: (dateStr?: string) => Promise<AdminAttendanceRow[]>;
  getPresenceReportFn?: (
    startDate?: string,
    endDate?: string,
  ) => Promise<AdminPresenceReport | AdminPresenceReportWithDetails>;
}

const STATUS_FILTERS = ['All', 'Present', 'Late', 'Leave', 'Absent'] as const;

export const AdminAttendanceScreen: React.FC<AdminAttendanceScreenProps> = ({
  initialStatus = '',
  onShowToast,
  getAttendanceFn = getAdminAttendanceByDateApi,
  getPresenceReportFn = getAdminPresenceReportApi,
}) => {
  const styles = getStyles();
  const [viewMode, setViewMode] = useState<'roster' | 'report'>('roster');
  const [selectedDate, setSelectedDate] = useState(getTodayISTKey());
  const [reportStartDate, setReportStartDate] = useState(getTodayISTKey());
  const [reportEndDate, setReportEndDate] = useState(getTodayISTKey());
  const [statusFilter, setStatusFilter] = useState(initialStatus || 'All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [rows, setRows] = useState<AdminAttendanceRow[]>([]);
  const [report, setReport] = useState<
    (AdminPresenceReport & Partial<AdminPresenceReportWithDetails>) | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialStatus) setStatusFilter(initialStatus);
  }, [initialStatus]);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const rangeStart = reportStartDate || selectedDate;
        const rangeEnd = reportEndDate || rangeStart;
        const [rList, rep] = await Promise.all([
          getAttendanceFn(selectedDate),
          getPresenceReportFn(rangeStart, rangeEnd),
        ]);
        setRows(rList);
        setReport(rep);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load attendance';
        setError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      selectedDate,
      reportStartDate,
      reportEndDate,
      getAttendanceFn,
      getPresenceReportFn,
      onShowToast,
    ],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toPickerDMY = (ymd: string) => {
    const dt = new Date(`${ymd}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? '' : formatDMY(dt);
  };

  const dmyValue = toPickerDMY(selectedDate);
  const reportStartDMY = toPickerDMY(reportStartDate);
  const reportEndDMY = toPickerDMY(reportEndDate);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(r => {
      if (q) {
        const match =
          r.user.name.toLowerCase().includes(q) ||
          (r.user.department || '').toLowerCase().includes(q) ||
          (r.user.employeeId || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter !== 'All') {
        if (statusFilter === 'Present') {
          if (r.status !== 'Present' && r.status !== 'Late') return false;
        } else if (r.status !== statusFilter) {
          return false;
        }
      }
      if (roleFilter !== 'All' && r.user.role !== roleFilter) return false;
      return true;
    });
  }, [rows, search, statusFilter, roleFilter]);

  return (
    <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadData(true)}
          tintColor={colors.primary}
        />
      }
    >
      {/* Toggle */}
      <View style={styles.segmented}>
        {(['roster', 'report'] as const).map(mode => (
          <TouchableOpacity
            key={mode}
            onPress={() => setViewMode(mode)}
            testID={`admin-att-mode-${mode}`}
            style={[styles.segBtn, viewMode === mode && styles.segBtnActive]}
          >
            <Text style={[styles.segText, viewMode === mode && styles.segTextActive]}>
              {mode === 'roster' ? 'Daily Roster' : 'Presence Report'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {viewMode === 'roster' ? (
        <DatePickerModal
          value={dmyValue}
          onChange={dmy => {
            const parsed = parseDMY(dmy);
            if (parsed) {
              const nextYmd = toYMD(parsed);
              setSelectedDate(nextYmd);
              setReportStartDate(nextYmd);
              setReportEndDate(nextYmd);
            }
          }}
          placeholder="Select Attendance Date"
        />
      ) : (
        <View style={styles.rangeRow}>
          <View style={styles.rangeField}>
            <Text style={styles.rangeLabel}>Start Date</Text>
            <DatePickerModal
              value={reportStartDMY}
              onChange={dmy => {
                const parsed = parseDMY(dmy);
                if (parsed) {
                  const next = toYMD(parsed);
                  setReportStartDate(next);
                  if (reportEndDate && next > reportEndDate) {
                    setReportEndDate(next);
                  }
                }
              }}
              placeholder="Start Date"
            />
          </View>
          <View style={styles.rangeField}>
            <Text style={styles.rangeLabel}>End Date</Text>
            <DatePickerModal
              value={reportEndDMY}
              onChange={dmy => {
                const parsed = parseDMY(dmy);
                if (parsed) {
                  const next = toYMD(parsed);
                  setReportEndDate(next);
                  if (reportStartDate && next < reportStartDate) {
                    setReportStartDate(next);
                  }
                }
              }}
              placeholder="End Date"
            />
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading attendance...</Text>
        </View>
      ) : error && rows.length === 0 && !report ? (
        <View style={styles.stateBox} testID="admin-att-error">
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => loadData()}
            testID="admin-att-retry"
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : viewMode === 'roster' ? (
        <>
          <View style={styles.searchBox}>
            <SearchIcon size={16} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search employee name, ID or department..."
              placeholderTextColor={colors.textMuted}
              style={styles.searchInput}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')}>
                <CloseIcon size={16} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {STATUS_FILTERS.map(st => (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.chip, statusFilter === st && styles.chipActive]}
              >
                <Text style={[styles.chipText, statusFilter === st && styles.chipTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {(['All', 'manager', 'hr', 'team_lead', 'tech_lead', 'employee'] as const).map(role => (
              <TouchableOpacity
                key={role}
                onPress={() => setRoleFilter(role)}
                style={[styles.chip, roleFilter === role && styles.chipSecondary]}
              >
                <Text style={[styles.chipText, roleFilter === role && styles.chipSecondaryText]}>
                  {role === 'All' ? 'All Roles' : role.replace('_', ' ')}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {filtered.length === 0 ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateText}>No attendance records match.</Text>
            </View>
          ) : (
            filtered.map(r => (
              <View key={r._id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.cardMain}>
                    <Text style={styles.cardTitle}>{r.user.name}</Text>
                    <Text style={styles.cardSub}>
                      {r.user.position} • {r.user.department}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      r.status === 'Present'
                        ? styles.badgeGreen
                        : r.status === 'Late'
                        ? styles.badgeAmber
                        : r.status === 'Absent'
                        ? styles.badgeRed
                        : styles.badgeBlue,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        r.status === 'Present'
                          ? styles.textGreen
                          : r.status === 'Late'
                          ? styles.textAmber
                          : r.status === 'Absent'
                          ? styles.textRed
                          : styles.textBlue,
                      ]}
                    >
                      {r.status}
                    </Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    In: {r.checkIn ? formatTime12h(r.checkIn) : '—'}
                  </Text>
                  <Text style={styles.metaText}>
                    Break: {r.total_break_minutes}m
                  </Text>
                  <Text style={styles.metaText}>ID: {r.user.employeeId}</Text>
                </View>
              </View>
            ))
          )}
        </>
      ) : (
        report && (
          <>
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{report.totalHeadcount}</Text>
                <Text style={styles.kpiLabel}>Headcount</Text>
              </View>
              <View style={[styles.kpiCard, styles.badgeGreen]}>
                <Text style={[styles.kpiVal, styles.textGreen]}>{report.presentCount}</Text>
                <Text style={[styles.kpiLabel, styles.textGreen]}>Present</Text>
              </View>
              <View style={[styles.kpiCard, styles.badgeAmber]}>
                <Text style={[styles.kpiVal, styles.textAmber]}>{report.leaveCount}</Text>
                <Text style={[styles.kpiLabel, styles.textAmber]}>Leave</Text>
              </View>
              <View style={[styles.kpiCard, styles.badgeRed]}>
                <Text style={[styles.kpiVal, styles.textRed]}>{report.absentCount}</Text>
                <Text style={[styles.kpiLabel, styles.textRed]}>Absent</Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                By Role ({report.attendanceRatePct}% Attendance Rate)
              </Text>
              {report.byRole.map(item => (
                <View key={item.roleLabel} style={styles.reportRow}>
                  <Text style={styles.reportLabel}>{item.roleLabel}</Text>
                  <Text style={styles.reportVal}>
                    {item.present}/{item.total} Present • {item.leave} Leave • {item.absent} Abs
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>By Department</Text>
              {report.byDepartment.map(item => (
                <View key={item.department} style={styles.reportRow}>
                  <Text style={styles.reportLabel}>{item.department}</Text>
                  <Text style={styles.reportVal}>
                    {item.present}/{item.total} Present • {item.leave} Leave • {item.absent} Abs
                  </Text>
                </View>
              ))}
            </View>

            {Array.isArray(report.employeeBreakdown) &&
              report.employeeBreakdown.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    Employee Hours & Deductions
                  </Text>
                  {report.employeeBreakdown.map(emp => (
                    <View key={emp._id} style={styles.reportRow}>
                      <View style={styles.cardMain}>
                        <Text style={styles.reportLabel}>{emp.name}</Text>
                        <Text style={styles.metaText}>
                          {emp.roleLabel} • {emp.department}
                        </Text>
                      </View>
                      <Text style={styles.reportVal}>
                        {Math.round((emp.completedMinutes / 60) * 10) / 10}h /{' '}
                        {Math.round((emp.requiredMinutes / 60) * 10) / 10}h • ₹
                        {emp.salaryDeduction}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
          </>
        )
      )}
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 12.5, fontWeight: '800', color: colors.textSecondary },
  segTextActive: { color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: colors.textPrimary },
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSecondary: { backgroundColor: colors.tealBadgeBg, borderColor: colors.tealBadgeBorder },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary, textTransform: 'capitalize' },
  chipTextActive: { color: '#FFFFFF' },
  chipSecondaryText: { color: colors.primary },
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateText: { fontSize: 13, color: colors.textSecondary },
  errorText: { fontSize: 13, fontWeight: '700', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    marginTop: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  rangeRow: { flexDirection: 'row', gap: 8 },
  rangeField: { flex: 1, gap: 4 },
  rangeLabel: { fontSize: 11.5, fontWeight: '800', color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.background, paddingTop: 7 },
  metaText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeRed: { backgroundColor: colors.dangerBg },
  badgeBlue: { backgroundColor: colors.infoBg },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textRed: { color: colors.dangerText },
  textBlue: { color: colors.primary },
  kpiRow: { flexDirection: 'row', gap: 6 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  kpiVal: { fontSize: 18, fontWeight: '900', color: colors.textPrimary },
  kpiLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textSecondary },
  sectionTitle: { fontSize: 14.5, fontWeight: '900', color: colors.textPrimary },
  reportRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: colors.background },
  reportLabel: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary },
  reportVal: { fontSize: 12, color: colors.textSecondary, fontWeight: '600' },
}));
