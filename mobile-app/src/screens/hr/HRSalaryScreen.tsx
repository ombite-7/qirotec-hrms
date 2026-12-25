import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BanknoteIcon,
  CheckCircleIcon,
  CloseIcon,
  DownloadIcon,
  EditIcon,
  FileTextIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import {
  calculateHRSalaryApi,
  creditHRSalaryApi,
  downloadHRPayslipPdfApi,
  getHRSalariesApi,
} from '../../services/api/hrApi';
import {
  HRSalaryRecord,
  calculateHRPayslipData,
} from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRSalaryScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getSalariesFn?: () => Promise<HRSalaryRecord[]>;
  calculateSalaryFn?: (
    salaryId: string,
    payload: { absentDays: number; bonusAmount: number; pfEnabled: boolean },
  ) => Promise<HRSalaryRecord>;
  creditSalaryFn?: (salaryId: string) => Promise<HRSalaryRecord>;
  downloadPayslipFn?: (
    record: HRSalaryRecord,
  ) => Promise<{ filePath: string; shared: boolean } | void>;
}

const formatINR = (amount: number) =>
  `₹${Math.round(Number(amount) || 0).toLocaleString('en-IN')}`;

export const HRSalaryScreen: React.FC<HRSalaryScreenProps> = ({
  onShowToast,
  getSalariesFn = getHRSalariesApi,
  calculateSalaryFn = calculateHRSalaryApi,
  creditSalaryFn = creditHRSalaryApi,
  downloadPayslipFn = downloadHRPayslipPdfApi,
}) => {
  const styles = getStyles();
  const [records, setRecords] = useState<HRSalaryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [eligibilityFilter, setEligibilityFilter] = useState<'All' | 'Paid' | 'Unpaid'>('All');
  const [creditFilter, setCreditFilter] = useState<'All' | 'Credited' | 'Pending'>('All');

  const [calcTarget, setCalcTarget] = useState<HRSalaryRecord | null>(null);
  const [absentDaysInput, setAbsentDaysInput] = useState('0');
  const [bonusInput, setBonusInput] = useState('0');
  const [pfInput, setPfInput] = useState(true);
  const [savingCalc, setSavingCalc] = useState(false);

  const [payslipTarget, setPayslipTarget] = useState<HRSalaryRecord | null>(null);
  const [downloadingPayslip, setDownloadingPayslip] = useState(false);

  const handleDownloadPayslip = async (record: HRSalaryRecord) => {
    if (!downloadPayslipFn) {
      onShowToast('error', 'Payslip download is unavailable');
      return;
    }
    setDownloadingPayslip(true);
    try {
      await downloadPayslipFn(record);
      onShowToast('success', `Payslip ready for ${record.name}`);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to download payslip PDF');
    } finally {
      setDownloadingPayslip(false);
    }
  };

  const loadSalaries = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const list = await getSalariesFn();
        setRecords(list);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load salary records';
        setLoadError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getSalariesFn, onShowToast],
  );

  useEffect(() => {
    loadSalaries();
  }, [loadSalaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter(r => {
      if (q) {
        const match =
          r.name.toLowerCase().includes(q) ||
          r.employeeId.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (
        eligibilityFilter !== 'All' &&
        r.salaryPaymentStatus !== eligibilityFilter
      ) {
        return false;
      }
      if (creditFilter === 'Credited' && !r.isCredited) return false;
      if (creditFilter === 'Pending' && r.isCredited) return false;
      return true;
    });
  }, [records, search, eligibilityFilter, creditFilter]);

  const openCalcModal = (rec: HRSalaryRecord) => {
    setCalcTarget(rec);
    setAbsentDaysInput(String(rec.absentDays));
    setBonusInput(String(rec.bonusAmount));
    setPfInput(rec.pfEnabled);
  };

  const liveCalc = useMemo(() => {
    if (!calcTarget) return null;
    return calculateHRPayslipData(
      calcTarget.annualCtc,
      calcTarget.presentDays,
      Number(absentDaysInput) || 0,
      calcTarget.month,
      calcTarget.year,
      pfInput,
      Number(bonusInput) || 0,
    );
  }, [calcTarget, absentDaysInput, bonusInput, pfInput]);

  const handleSaveCalculation = async () => {
    if (!calcTarget) return;
    setSavingCalc(true);
    try {
      const updated = await calculateSalaryFn(calcTarget._id, {
        absentDays: Math.max(0, Number(absentDaysInput) || 0),
        bonusAmount: Math.max(0, Number(bonusInput) || 0),
        pfEnabled: pfInput,
      });
      setRecords(prev => prev.map(r => (r._id === updated._id ? updated : r)));
      setCalcTarget(null);
      onShowToast('success', `Salary recalculated for ${updated.name}`);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to save calculation');
    } finally {
      setSavingCalc(false);
    }
  };

  const handleCreditSalary = (rec: HRSalaryRecord) => {
    if (rec.salaryPaymentStatus === 'Unpaid') {
      onShowToast('error', 'Unpaid employees cannot be credited.');
      return;
    }
    Alert.alert(
      'Credit Salary',
      `Credit net salary of ${formatINR(rec.calc.netSalary)} to ${rec.name} for ${rec.month} ${rec.year}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Credit Now',
          onPress: async () => {
            try {
              const updated = await creditSalaryFn(rec._id);
              setRecords(prev =>
                prev.map(r => (r._id === updated._id ? updated : r)),
              );
              onShowToast(
                'success',
                `Salary credited for ${updated.name} (${formatINR(updated.calc.netSalary)})`,
              );
            } catch (err: any) {
              onShowToast('error', err?.message || 'Unable to credit salary');
            }
          },
        },
      ],
    );
  };

  const totalPayout = records
    .filter(r => r.salaryPaymentStatus === 'Paid')
    .reduce((acc, r) => acc + r.calc.netSalary, 0);
  const creditedCount = records.filter(r => r.isCredited).length;
  const paidCount = records.filter(r => r.salaryPaymentStatus === 'Paid').length;

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadSalaries(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* Summary KPIs */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Eligible Paid</Text>
            <Text style={styles.kpiValue}>{paidCount}</Text>
          </View>
          <View style={[styles.kpiCard, styles.kpiGreen]}>
            <Text style={[styles.kpiLabel, styles.textGreen]}>Credited</Text>
            <Text style={[styles.kpiValue, styles.textGreen]}>
              {creditedCount}
            </Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>Total Net</Text>
            <Text style={styles.kpiValueSmall}>{formatINR(totalPayout)}</Text>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search employee name, ID or department..."
            placeholderTextColor={colors.textMuted}
            testID="hr-salary-search"
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filters */}
        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {(['All', 'Paid', 'Unpaid'] as const).map(el => (
            <TouchableOpacity
              key={el}
              onPress={() => setEligibilityFilter(el)}
              style={[styles.chip, eligibilityFilter === el && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  eligibilityFilter === el && styles.chipTextActive,
                ]}
              >
                {el === 'All' ? 'All Eligibility' : el}
              </Text>
            </TouchableOpacity>
          ))}
          {(['Credited', 'Pending'] as const).map(st => {
            const active = creditFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setCreditFilter(active ? 'All' : st)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Salary list */}
        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading payroll records...</Text>
          </View>
        ) : loadError ? (
          <View style={styles.stateBox}>
            <Text style={styles.emptyTitle}>Unable to Load Payroll</Text>
            <Text style={styles.stateText}>{loadError}</Text>
            <TouchableOpacity
              onPress={() => loadSalaries(false)}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.stateBox}>
            <BanknoteIcon size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No salary records found</Text>
            <Text style={styles.stateText}>Adjust filters to view records.</Text>
          </View>
        ) : (
          filtered.map(rec => (
            <View
              key={rec._id}
              testID={`hr-salary-card-${rec._id}`}
              style={styles.card}
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardMain}>
                  <Text style={styles.cardTitle}>{rec.name}</Text>
                  <Text style={styles.cardSub}>
                    {rec.position} • {rec.employeeId}
                  </Text>
                  <Text style={styles.cardPeriod}>
                    {rec.month} {rec.year} • CTC {formatINR(rec.annualCtc)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusBadge,
                    rec.isCredited
                      ? styles.badgeGreen
                      : rec.salaryPaymentStatus === 'Unpaid'
                      ? styles.badgeGray
                      : styles.badgeAmber,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      rec.isCredited
                        ? styles.textGreen
                        : rec.salaryPaymentStatus === 'Unpaid'
                        ? styles.textGray
                        : styles.textAmber,
                    ]}
                  >
                    {rec.isCredited
                      ? 'Credited'
                      : rec.salaryPaymentStatus === 'Unpaid'
                      ? 'Unpaid'
                      : 'Pending'}
                  </Text>
                </View>
              </View>

              <View style={styles.breakdownRow}>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>Gross</Text>
                  <Text style={styles.metricVal}>
                    {formatINR(rec.calc.totalEarnings)}
                  </Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>Deductions</Text>
                  <Text style={[styles.metricVal, styles.textDanger]}>
                    -{formatINR(rec.calc.totalDeductions)}
                  </Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricLabel}>Net Salary</Text>
                  <Text style={[styles.metricVal, styles.textPrimaryBold]}>
                    {formatINR(rec.calc.netSalary)}
                  </Text>
                </View>
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={() => openCalcModal(rec)}
                  testID={`hr-salary-calc-${rec._id}`}
                  style={styles.secondaryBtn}
                >
                  <EditIcon size={13} color={colors.primary} />
                  <Text style={styles.secondaryBtnText}>Calculate</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setPayslipTarget(rec)}
                  testID={`hr-salary-payslip-${rec._id}`}
                  style={styles.secondaryBtn}
                >
                  <FileTextIcon size={13} color={colors.primary} />
                  <Text style={styles.secondaryBtnText}>Payslip</Text>
                </TouchableOpacity>
                {!rec.isCredited && rec.salaryPaymentStatus === 'Paid' && (
                  <TouchableOpacity
                    onPress={() => handleCreditSalary(rec)}
                    testID={`hr-salary-credit-${rec._id}`}
                    style={styles.primaryBtn}
                  >
                    <CheckCircleIcon size={13} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>Credit</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Calculate Modal */}
      <Modal
        visible={Boolean(calcTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setCalcTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Calculate Salary</Text>
              <TouchableOpacity onPress={() => setCalcTarget(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {calcTarget && liveCalc && (
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
                <Text style={styles.detailName}>{calcTarget.name}</Text>
                <Text style={styles.detailSub}>
                  {calcTarget.month} {calcTarget.year} • Annual CTC{' '}
                  {formatINR(calcTarget.annualCtc)}
                </Text>

                <Text style={styles.inputLabel}>Absent / LOP Days</Text>
                <TextInput
                  value={absentDaysInput}
                  onChangeText={val =>
                    setAbsentDaysInput(val.replace(/[^0-9.]/g, ''))
                  }
                  keyboardType="numeric"
                  testID="hr-salary-input-lop"
                  style={styles.input}
                />

                <Text style={styles.inputLabel}>Performance Bonus (INR)</Text>
                <TextInput
                  value={bonusInput}
                  onChangeText={val =>
                    setBonusInput(val.replace(/[^0-9]/g, ''))
                  }
                  keyboardType="numeric"
                  testID="hr-salary-input-bonus"
                  style={styles.input}
                />

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>
                    PF Deduction Enabled (12% of Basic)
                  </Text>
                  <Switch
                    value={pfInput}
                    onValueChange={setPfInput}
                    trackColor={{ false: colors.border, true: colors.primary }}
                  />
                </View>

                <View style={styles.liveBox}>
                  <Text style={styles.liveBoxTitle}>Live Calculation Preview</Text>
                  <View style={styles.slipRow}>
                    <Text style={styles.slipLabel}>Total Earnings</Text>
                    <Text style={styles.slipVal}>
                      {formatINR(liveCalc.totalEarnings)}
                    </Text>
                  </View>
                  <View style={styles.slipRow}>
                    <Text style={styles.slipLabel}>TDS (1%)</Text>
                    <Text style={styles.slipVal}>{formatINR(liveCalc.tds)}</Text>
                  </View>
                  <View style={styles.slipRow}>
                    <Text style={styles.slipLabel}>PF (12% of Basic)</Text>
                    <Text style={styles.slipVal}>{formatINR(liveCalc.pf)}</Text>
                  </View>
                  <View style={styles.slipRow}>
                    <Text style={styles.slipLabel}>
                      LOP ({liveCalc.lopDays}d)
                    </Text>
                    <Text style={styles.slipVal}>
                      {formatINR(liveCalc.lopDeduction)}
                    </Text>
                  </View>
                  <View style={[styles.slipRow, styles.slipNetRow]}>
                    <Text style={styles.slipNetLabel}>Net Payable</Text>
                    <Text style={styles.slipNetVal}>
                      {formatINR(liveCalc.netSalary)}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={handleSaveCalculation}
                  disabled={savingCalc}
                  testID="hr-salary-calc-save"
                  style={styles.saveBtn}
                >
                  {savingCalc ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save Calculation</Text>
                  )}
                </TouchableOpacity>
                <View style={styles.modalPad} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Payslip Preview Modal */}
      <Modal
        visible={Boolean(payslipTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setPayslipTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Payslip Preview</Text>
              <TouchableOpacity onPress={() => setPayslipTarget(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {payslipTarget && (
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
                <View style={styles.slipHeader}>
                  <Text style={styles.slipCompany}>QiroTech Innovation Pvt. Ltd.</Text>
                  <Text style={styles.slipPeriod}>
                    Salary Slip — {payslipTarget.month} {payslipTarget.year}
                  </Text>
                </View>

                <View style={styles.slipMeta}>
                  <Text style={styles.slipMetaText}>
                    {payslipTarget.name} ({payslipTarget.employeeId})
                  </Text>
                  <Text style={styles.slipMetaSub}>
                    {payslipTarget.position} • {payslipTarget.department}
                  </Text>
                  <Text style={styles.slipMetaSub}>
                    Effective Days: {payslipTarget.calc.effectiveWorkDays} /{' '}
                    {payslipTarget.calc.daysInMonth} (LOP: {payslipTarget.calc.lopDays})
                  </Text>
                </View>

                <Text style={styles.slipSectionTitle}>Earnings</Text>
                {[
                  ['Basic Salary (48%)', payslipTarget.calc.basic],
                  ['HRA (20%)', payslipTarget.calc.hra],
                  ['LTA (5%)', payslipTarget.calc.lta],
                  ['Statutory Bonus (4%)', payslipTarget.calc.bonus],
                  ['Special Allowance', payslipTarget.calc.specialAllowance],
                  ['Performance Bonus', payslipTarget.calc.bonusAmount],
                ].map(([label, val]) => (
                  <View key={String(label)} style={styles.slipRow}>
                    <Text style={styles.slipLabel}>{label}</Text>
                    <Text style={styles.slipVal}>{formatINR(Number(val))}</Text>
                  </View>
                ))}

                <Text style={styles.slipSectionTitle}>Deductions</Text>
                {[
                  ['TDS (1%)', payslipTarget.calc.tds],
                  ['Professional Tax (PT)', payslipTarget.calc.pt],
                  ['Provident Fund (PF)', payslipTarget.calc.pf],
                  ['LOP Deduction', payslipTarget.calc.lopDeduction],
                ].map(([label, val]) => (
                  <View key={String(label)} style={styles.slipRow}>
                    <Text style={styles.slipLabel}>{label}</Text>
                    <Text style={styles.slipVal}>{formatINR(Number(val))}</Text>
                  </View>
                ))}

                <View style={[styles.slipRow, styles.slipNetRow]}>
                  <Text style={styles.slipNetLabel}>Net Salary</Text>
                  <Text style={styles.slipNetVal}>
                    {formatINR(payslipTarget.calc.netSalary)}
                  </Text>
                </View>

                <View style={styles.exportRow}>
                  <TouchableOpacity
                    onPress={() => handleDownloadPayslip(payslipTarget)}
                    disabled={downloadingPayslip}
                    testID="hr-salary-print-btn"
                    style={styles.secondaryBtn}
                  >
                    <FileTextIcon size={14} color={colors.primary} />
                    <Text style={styles.secondaryBtnText}>
                      {downloadingPayslip ? 'Preparing...' : 'Print / Share'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleDownloadPayslip(payslipTarget)}
                    disabled={downloadingPayslip}
                    testID="hr-salary-download-btn"
                    style={styles.primaryBtn}
                  >
                    <DownloadIcon size={14} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {downloadingPayslip ? 'Preparing...' : 'Download PDF'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.modalPad} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 2,
  },
  kpiGreen: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  kpiValue: { fontSize: 20, fontWeight: '900', color: colors.textPrimary },
  kpiValueSmall: { fontSize: 14.5, fontWeight: '900', color: colors.textPrimary, marginTop: 4 },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textGray: { color: colors.textSecondary },
  textDanger: { color: colors.dangerText },
  textPrimaryBold: { color: colors.primary, fontWeight: '900' },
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
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: colors.textPrimary },
  stateText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  cardPeriod: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeGray: { backgroundColor: colors.background },
  statusText: { fontSize: 11, fontWeight: '800' },
  breakdownRow: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 10,
    gap: 8,
  },
  metric: { flex: 1 },
  metricLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textMuted },
  metricVal: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary, marginTop: 1 },
  actionsRow: { flexDirection: 'row', gap: 7 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 10,
    paddingVertical: 8,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
  },
  primaryBtnText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16.5, fontWeight: '900', color: colors.textPrimary },
  modalBody: { paddingHorizontal: 18, paddingTop: 12 },
  detailName: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailSub: { fontSize: 12.5, color: colors.textSecondary, marginBottom: 8 },
  inputLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
    marginTop: 10,
    marginBottom: 4,
  },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  switchLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  liveBox: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 6,
  },
  liveBoxTitle: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary, marginBottom: 2 },
  saveBtn: {
    marginTop: 14,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  slipHeader: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  slipCompany: { fontSize: 14.5, fontWeight: '900', color: colors.textPrimary },
  slipPeriod: { fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2 },
  slipMeta: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
    marginBottom: 10,
    gap: 2,
  },
  slipMetaText: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  slipMetaSub: { fontSize: 12, color: colors.textSecondary },
  slipSectionTitle: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.textPrimary,
    marginTop: 8,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  slipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  slipLabel: { fontSize: 12.5, color: colors.textSecondary },
  slipVal: { fontSize: 12.5, fontWeight: '700', color: colors.textPrimary },
  slipNetRow: {
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  slipNetLabel: { fontSize: 14, fontWeight: '900', color: colors.textPrimary },
  slipNetVal: { fontSize: 15, fontWeight: '900', color: colors.primary },
  exportRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  modalPad: { height: 22 },
  retryBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
}));
