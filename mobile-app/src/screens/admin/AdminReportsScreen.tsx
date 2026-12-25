import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { DownloadIcon, FileTextIcon } from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import {
  AdminManagedUser,
  AdminReportKind,
  AdminReportPayload,
} from '../../services/mockAdminService';
import {
  exportAdminReportCsvApi,
  exportAdminReportPdfApi,
  getAdminReportApi,
  getAdminReportUsersApi,
} from '../../services/api/adminApi';
import { colors } from '../../theme/colors';
import { parseDMY, toYMD } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminReportsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getUsersFn?: () => Promise<AdminManagedUser[]>;
  getReportFn?: typeof getAdminReportApi;
  exportCsvFn?: typeof exportAdminReportCsvApi;
  exportPdfFn?: typeof exportAdminReportPdfApi;
}

const REPORT_TABS: { kind: AdminReportKind; label: string }[] = [
  { kind: 'attendance', label: 'Attendance' },
  { kind: 'tasks', label: 'Tasks' },
  { kind: 'delays', label: 'Delays' },
  { kind: 'user-data', label: 'User Data' },
];

const ROLE_FILTERS = [
  { value: 'All', label: 'All Roles' },
  { value: 'employee', label: 'Employees' },
  { value: 'team_lead', label: 'Team Lead' },
  { value: 'tech_lead', label: 'Tech Lead' },
  { value: 'hr', label: 'HR' },
];

export const AdminReportsScreen: React.FC<AdminReportsScreenProps> = ({
  onShowToast,
  getUsersFn = getAdminReportUsersApi,
  getReportFn = getAdminReportApi,
  exportCsvFn = exportAdminReportCsvApi,
  exportPdfFn = exportAdminReportPdfApi,
}) => {
  const styles = getStyles();
  const [kind, setKind] = useState<AdminReportKind>('attendance');
  const [roleCategory, setRoleCategory] = useState('All');
  const [userId, setUserId] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [users, setUsers] = useState<AdminManagedUser[]>([]);
  const [report, setReport] = useState<AdminReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const loadReport = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const parsedStart = startDate ? parseDMY(startDate) : null;
        const parsedEnd = endDate ? parseDMY(endDate) : null;
        const startYmd = parsedStart ? toYMD(parsedStart) : startDate || undefined;
        const endYmd = parsedEnd ? toYMD(parsedEnd) : endDate || undefined;

        const [uList, rep] = await Promise.all([
          getUsersFn(),
          getReportFn({
            kind,
            roleCategory,
            userId,
            startDate: startYmd,
            endDate: endYmd,
          }),
        ]);
        setUsers(uList.filter(u => u.role !== 'admin'));
        setReport(rep);
      } catch (err: any) {
        const message = err?.message || 'Failed to generate report';
        setError(message);
        onShowToast('error', message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [kind, roleCategory, userId, startDate, endDate, getUsersFn, getReportFn, onShowToast],
  );

  const handleExportPdf = async () => {
    if (!report) {
      onShowToast('error', 'Load report data before exporting PDF.');
      return;
    }
    setExportingPdf(true);
    try {
      const parsedStart = startDate ? parseDMY(startDate) : null;
      const parsedEnd = endDate ? parseDMY(endDate) : null;
      await exportPdfFn(report, {
        kind,
        userId,
        startDate: parsedStart ? toYMD(parsedStart) : startDate || undefined,
        endDate: parsedEnd ? toYMD(parsedEnd) : endDate || undefined,
      });
      onShowToast('success', `${kind} PDF ready`);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to export PDF report');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportCsv = async () => {
    setExportingCsv(true);
    try {
      const parsedStart = startDate ? parseDMY(startDate) : null;
      const parsedEnd = endDate ? parseDMY(endDate) : null;
      const csv = await exportCsvFn({
        kind,
        userId,
        startDate: parsedStart ? toYMD(parsedStart) : startDate || undefined,
        endDate: parsedEnd ? toYMD(parsedEnd) : endDate || undefined,
      });
      const lineCount = csv ? csv.trim().split('\n').length : 0;
      onShowToast(
        'success',
        `Fetched ${kind} CSV (${Math.max(0, lineCount - 1)} data rows).`,
      );
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to export CSV report');
    } finally {
      setExportingCsv(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadReport(true)}
          tintColor={colors.primary}
        />
      }
    >
      {/* Report Type Tabs */}
      <View style={styles.segmented}>
        {REPORT_TABS.map(tab => (
          <TouchableOpacity
            key={tab.kind}
            onPress={() => setKind(tab.kind)}
            testID={`admin-report-tab-${tab.kind}`}
            style={[styles.segBtn, kind === tab.kind && styles.segBtnActive]}
          >
            <Text style={[styles.segText, kind === tab.kind && styles.segTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Filters */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Report Filters</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {ROLE_FILTERS.map(rf => (
            <TouchableOpacity
              key={rf.value}
              onPress={() => {
                setRoleCategory(rf.value);
                setUserId('All');
              }}
              style={[styles.chip, roleCategory === rf.value && styles.chipActive]}
            >
              <Text style={[styles.chipText, roleCategory === rf.value && styles.chipTextActive]}>
                {rf.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          <TouchableOpacity
            onPress={() => setUserId('All')}
            style={[styles.chip, userId === 'All' && styles.chipActive]}
          >
            <Text style={[styles.chipText, userId === 'All' && styles.chipTextActive]}>
              All Personnel
            </Text>
          </TouchableOpacity>
          {users.map(u => (
            <TouchableOpacity
              key={u._id}
              onPress={() => setUserId(u._id)}
              style={[styles.chip, userId === u._id && styles.chipActive]}
            >
              <Text style={[styles.chipText, userId === u._id && styles.chipTextActive]}>
                {u.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.dateRow}>
          <View style={styles.dateCol}>
            <DatePickerModal
              value={startDate}
              onChange={setStartDate}
              placeholder="Start Date"
              allowClear
            />
          </View>
          <View style={styles.dateCol}>
            <DatePickerModal
              value={endDate}
              onChange={setEndDate}
              placeholder="End Date"
              allowClear
            />
          </View>
        </View>

        <View style={styles.exportRow}>
          <TouchableOpacity
            onPress={handleExportPdf}
            disabled={exportingPdf || !report}
            testID="admin-report-export-pdf"
            style={styles.exportBtn}
          >
            <DownloadIcon size={14} color="#FFFFFF" />
            <Text style={styles.exportBtnText}>
              {exportingPdf ? 'Exporting...' : 'Export PDF'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleExportCsv}
            disabled={exportingCsv}
            testID="admin-report-export-csv"
            style={styles.exportSecondaryBtn}
          >
            <FileTextIcon size={14} color={colors.primary} />
            <Text style={styles.exportSecondaryText}>
              {exportingCsv ? 'Exporting...' : 'Export CSV'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Generating report...</Text>
        </View>
      ) : error && !report ? (
        <View style={styles.stateBox} testID="admin-reports-error">
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => loadReport()}
            testID="admin-reports-retry"
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : !report ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>No report data available.</Text>
        </View>
      ) : (
        <>
          <View style={styles.kpiRow}>
            {report.summaryMetrics.map(m => (
              <View key={m.label} style={styles.kpiCard}>
                <Text style={styles.kpiVal}>{m.value}</Text>
                <Text style={styles.kpiLabel}>{m.label}</Text>
              </View>
            ))}
          </View>

          {report.rows.length === 0 ? (
            <View style={styles.stateBox}>
              <Text style={styles.stateText}>No matching report records.</Text>
            </View>
          ) : (
            report.rows.map(row => (
              <View key={row.id} style={styles.rowCard}>
                <View style={styles.rowTop}>
                  <View style={styles.rowMain}>
                    <Text style={styles.rowTitle}>{row.title}</Text>
                    <Text style={styles.rowSub}>{row.subtitle}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{row.badge}</Text>
                  </View>
                </View>
                <View style={styles.metricsWrap}>
                  {row.metrics.map(metric => (
                    <Text key={metric} style={styles.metricText}>
                      {metric}
                    </Text>
                  ))}
                </View>
              </View>
            ))
          )}
        </>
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
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 11.5, fontWeight: '800', color: colors.textSecondary },
  segTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '900', color: colors.textPrimary },
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSecondary: { backgroundColor: colors.tealBadgeBg, borderColor: colors.tealBadgeBorder },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  chipSecondaryText: { color: colors.primary },
  dateRow: { flexDirection: 'row', gap: 8 },
  dateCol: { flex: 1 },
  exportRow: { flexDirection: 'row', gap: 8 },
  exportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 11,
    paddingVertical: 10,
  },
  exportBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  exportSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 11,
    paddingVertical: 10,
  },
  exportSecondaryText: { fontSize: 12.5, fontWeight: '800', color: colors.primary },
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
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  kpiVal: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  kpiLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textSecondary },
  rowCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 7,
  },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowMain: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  rowSub: { fontSize: 12, color: colors.textSecondary },
  badge: { backgroundColor: colors.tealBadgeBg, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 11, fontWeight: '800', color: colors.primary },
  metricsWrap: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.background, paddingTop: 6 },
  metricText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  errorText: { fontSize: 13, color: colors.dangerText, fontWeight: '600', textAlign: 'center' },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
}));
