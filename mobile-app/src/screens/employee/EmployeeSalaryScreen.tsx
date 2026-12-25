import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { FileTextIcon } from '../../components/common/AppIcons';
import { EmployeePayslipModal } from '../../components/employee/EmployeePayslipModal';
import { getEmployeeSalariesApi } from '../../services/api/employeeApi';
import {
  EmployeeProfile,
  EmployeeSalaryRecord,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeSalaryScreenProps {
  userName?: string;
  userEmail?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const formatCurrency = (val?: number) =>
  `₹ ${(Number(val) || 0).toLocaleString('en-IN')}`;

const formatMonthTitle = (month: string, year: number) => {
  const m = (month || '').charAt(0).toUpperCase() + (month || '').slice(1);
  return `${m} ${year}`;
};

export const EmployeeSalaryScreen: React.FC<EmployeeSalaryScreenProps> = ({
  userName: _userName,
  userEmail: _userEmail,
  onShowToast,
}) => {
  const styles = getStyles();
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [salaries, setSalaries] = useState<EmployeeSalaryRecord[]>([]);
  const [salaryHistorySupported, setSalaryHistorySupported] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedSlip, setSelectedSlip] = useState<EmployeeSalaryRecord | null>(
    null,
  );

  const loadSalaries = useCallback(async () => {
    setError('');
    try {
      const res = await getEmployeeSalariesApi();
      setProfile(res.profile);
      setSalaries(res.salaries);
      setSalaryHistorySupported(res.salaryHistorySupported ?? true);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load salary history';
      setProfile(null);
      setSalaries([]);
      setError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadSalaries();
  }, [loadSalaries]);

  const latestRecord = salaries[0] || null;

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
              loadSalaries();
            }}
            colors={[colors.primary]}
          />
        }
      >
        {/* Annual CTC Summary Card (matches UserViewModal.jsx Salary tab) */}
        <View style={styles.ctcCard}>
          <View>
            <Text style={styles.ctcCaption}>ANNUAL CTC</Text>
            <Text style={styles.ctcAmount}>
              {formatCurrency(profile?.salary)}
            </Text>
          </View>
          <View style={styles.paymentBadge}>
            <Text style={styles.paymentBadgeText}>
              {profile?.salaryPaymentStatus || 'Paid'}
            </Text>
          </View>
        </View>

        {Boolean(error) && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => {
                setLoading(true);
                loadSalaries();
              }}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Loading salary records...</Text>
          </View>
        ) : salaries.length === 0 ? (
          <View style={styles.emptyCard}>
            <FileTextIcon size={28} color={colors.textMuted} />
            <Text style={styles.emptyText}>
              {salaryHistorySupported
                ? 'No salary disbursement records found'
                : 'Monthly payslip history is not exposed by the employee backend API yet. Your Annual CTC and payment status above are synced from your live profile.'}
            </Text>
          </View>
        ) : (
          <>
            {/* Latest Payslip Highlight */}
            {latestRecord && (
              <View style={styles.latestCard}>
                <View style={styles.latestTop}>
                  <View>
                    <Text style={styles.latestCaption}>
                      LATEST CREDITED PAYROLL
                    </Text>
                    <Text style={styles.latestMonth}>
                      {formatMonthTitle(latestRecord.month, latestRecord.year)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      latestRecord.isCredited
                        ? styles.statusCreditedBg
                        : styles.statusPendingBg,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        latestRecord.isCredited
                          ? styles.statusCreditedText
                          : styles.statusPendingText,
                      ]}
                    >
                      {latestRecord.isCredited ? 'Credited' : 'Pending'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.latestNet}>
                  {formatCurrency(latestRecord.totalCredited)}
                </Text>

                <View style={styles.breakdownGrid}>
                  <View style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>Base Amount</Text>
                    <Text style={styles.breakdownVal}>
                      {formatCurrency(latestRecord.baseSalary)}
                    </Text>
                  </View>
                  <View style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>Bonus Applied</Text>
                    <Text style={styles.bonusVal}>
                      + {formatCurrency(latestRecord.bonus)}
                    </Text>
                  </View>
                  <View style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>Total Deductions</Text>
                    <Text style={styles.deductionVal}>
                      - {formatCurrency(latestRecord.payslip.totalDeductions)}
                    </Text>
                  </View>
                  <View style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>
                      Effective Workdays / Days
                    </Text>
                    <Text style={styles.breakdownVal}>
                      {latestRecord.presentDays} / {latestRecord.daysInMonth}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setSelectedSlip(latestRecord)}
                  activeOpacity={0.85}
                  testID="view-latest-payslip-btn"
                  style={styles.viewSlipBtn}
                >
                  <FileTextIcon size={16} color="#FFFFFF" />
                  <Text style={styles.viewSlipBtnText}>View Payslip →</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Salary History Table/List */}
            <View style={styles.historyCard}>
              <Text style={styles.historyTitle}>Salary History</Text>
              <View style={styles.historyGap}>
                {salaries.map(sal => (
                  <View key={sal._id} style={styles.historyRow}>
                    <View style={styles.historyTop}>
                      <Text style={styles.historyMonth}>
                        {formatMonthTitle(sal.month, sal.year)}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          sal.isCredited
                            ? styles.statusCreditedBg
                            : styles.statusPendingBg,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            sal.isCredited
                              ? styles.statusCreditedText
                              : styles.statusPendingText,
                          ]}
                        >
                          {sal.isCredited ? 'Credited' : 'Pending'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.historyMetrics}>
                      <View>
                        <Text style={styles.metricLabel}>BASE AMOUNT</Text>
                        <Text style={styles.metricVal}>
                          {formatCurrency(sal.baseSalary)}
                        </Text>
                      </View>
                      <View>
                        <Text style={styles.metricLabel}>BONUS APPLIED</Text>
                        <Text style={styles.metricBonus}>
                          + {formatCurrency(sal.bonus)}
                        </Text>
                      </View>
                      <View style={styles.metricRight}>
                        <Text style={styles.metricLabel}>TOTAL PAID</Text>
                        <Text style={styles.metricTotal}>
                          {formatCurrency(sal.totalCredited)}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      onPress={() => setSelectedSlip(sal)}
                      activeOpacity={0.8}
                      testID={`preview-slip-${sal._id}`}
                      style={styles.slipRowBtn}
                    >
                      <FileTextIcon size={14} color={colors.primary} />
                      <Text style={styles.slipRowBtnText}>
                        Payslip Preview
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <EmployeePayslipModal
        visible={Boolean(selectedSlip)}
        profile={profile}
        salaryRecord={selectedSlip}
        onClose={() => setSelectedSlip(null)}
        onDownloadNotice={() =>
          onShowToast(
            'info',
            'PDF export connects to GET /salary/slip/:id when backend is wired.',
          )
        }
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  pageSub: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  ctcCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  ctcCaption: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  ctcAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.primary,
    marginTop: 2,
  },
  paymentBadge: {
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  paymentBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.dangerText,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 32,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  latestCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  latestTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  latestCaption: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.7,
  },
  latestMonth: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 2,
  },
  statusPill: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  statusCreditedBg: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  statusCreditedText: { color: '#15803D' },
  statusPendingBg: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusPendingText: { color: '#DC2626' },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  latestNet: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.primary,
  },
  breakdownGrid: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  breakdownLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  breakdownVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  bonusVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#16A34A',
  },
  deductionVal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.dangerText,
  },
  viewSlipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  viewSlipBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  historyGap: {
    gap: 10,
  },
  historyRow: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 10,
  },
  historyTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyMonth: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.primary,
  },
  historyMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  metricRight: {
    alignItems: 'flex-end',
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  metricVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
    marginTop: 2,
  },
  metricBonus: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#16A34A',
    marginTop: 2,
  },
  metricTotal: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.primary,
    marginTop: 2,
  },
  slipRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    backgroundColor: 'rgba(18, 99, 126, 0.05)',
    paddingVertical: 8,
  },
  slipRowBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  retryBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
}));
