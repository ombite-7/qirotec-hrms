import React from 'react';
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  EmployeeProfile,
  EmployeeSalaryRecord,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { FileTextIcon } from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeePayslipModalProps {
  visible: boolean;
  profile: EmployeeProfile | null;
  salaryRecord: EmployeeSalaryRecord | null;
  onClose: () => void;
  onDownloadNotice: () => void;
}

const formatINR = (amount: number) =>
  amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatPayDate = (dateStr?: string) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '-';
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const dd = String(d.getDate()).padStart(2, '0');
  return `${dd} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

export const EmployeePayslipModal: React.FC<EmployeePayslipModalProps> = ({
  visible,
  profile,
  salaryRecord,
  onClose,
  onDownloadNotice,
}) => {
  const styles = getStyles();
  if (!visible || !salaryRecord || !profile) return null;

  const p = salaryRecord.payslip;
  const displayMonth =
    (salaryRecord.month || '').charAt(0).toUpperCase() +
    (salaryRecord.month || '').slice(1);
  const empId =
    profile.employeeId ||
    (profile._id ? `QT-${profile._id.slice(-6).toUpperCase()}` : 'N/A');

  const employeeLeftRows: [string, string][] = [
    ['Name:', profile.name || '-'],
    ['Employee ID:', empId],
    ['Designation:', profile.position || '-'],
    ['Department:', profile.department || '-'],
    ['Location:', profile.location || 'Pune'],
    ['Employee Bank:', profile.bankName || profile.documents?.bankName || '-'],
    [
      'Bank Account No:',
      profile.bankAccount || profile.documents?.bankAccountNumber || '-',
    ],
    ['Pay Date:', formatPayDate(salaryRecord.paymentDate || salaryRecord.creditedOn)],
  ];

  const employeeRightRows: [string, string][] = [
    ['PAN Number:', profile.panNumber || profile.documents?.panNumber || '-'],
    ['Emp Effective Workdays:', String(p.effectiveWorkDays)],
    ['DAYS IN MONTH:', String(p.daysInMonth)],
    ['PF No:', profile.pfNumber || '-'],
    ['PF UAN:', profile.uanNumber || '-'],
    ['LOP:', String(p.lopDays)],
    ['Gross Salary:', formatINR(p.grossSalary)],
  ];

  const earningsRows: [string, number][] = [
    ['Basic Salary', p.basic],
    ['House Rent Allowance', p.hra],
    ['Special Allowance', p.specialAllowance],
    ['Leave Travel Allowance', p.lta],
    ['Statutory Bonus', p.statutoryBonus],
    ...(p.bonusAllocation > 0
      ? ([['Bonus Allocation', p.bonusAllocation]] as [string, number][])
      : []),
  ];

  const deductionsRows: [string, number][] = [
    ['TDS / Income Tax', p.tds],
    ['Provident Fund', p.pf],
    ['Professional Tax', p.pt],
    ['Lop / Absence Deduction', p.lopDeduction],
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Top Bar */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <FileTextIcon size={20} color={colors.secondary} />
              <Text style={styles.modalTitle}>Payslip Preview</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            {/* Company Title Block (exact salarySlipGenerator.js wording) */}
            <View style={styles.companyBox}>
              <Text style={styles.companyName}>
                Qiro Tech Innovation Pvt. Ltd.
              </Text>
              <Text style={styles.companyAddr}>
                Unit 602, Floor 6th, The Business, AdvantEDGE, Hinjewadi Phase
                1, Pune - 411057
              </Text>
              <Text style={styles.slipSubtitle}>
                Payslip for the month of {displayMonth} {salaryRecord.year}
              </Text>
            </View>

            {/* Employee Metadata Box */}
            <View style={styles.docBox}>
              {employeeLeftRows.map(([label, val]) => (
                <View key={label} style={styles.kvRow}>
                  <Text style={styles.kvLabel}>{label}</Text>
                  <Text style={styles.kvVal}>{val}</Text>
                </View>
              ))}
              <View style={styles.splitDivider} />
              {employeeRightRows.map(([label, val]) => (
                <View key={label} style={styles.kvRow}>
                  <Text style={styles.kvLabel}>{label}</Text>
                  <Text
                    style={[
                      styles.kvVal,
                      label === 'Gross Salary:' && styles.kvBold,
                    ]}
                  >
                    {val}
                  </Text>
                </View>
              ))}
            </View>

            {/* Earnings Box */}
            <View style={styles.docBox}>
              <View style={styles.tableHeadRow}>
                <Text style={styles.tableHeadText}>Earnings</Text>
                <Text style={styles.tableHeadText}>Rs.</Text>
              </View>
              {earningsRows.map(([label, val]) => (
                <View key={label} style={styles.tableRow}>
                  <Text style={styles.tableCellLabel}>{label}</Text>
                  <Text style={styles.tableCellAmt}>{formatINR(val)}</Text>
                </View>
              ))}
              <View style={styles.tableTotalRow}>
                <Text style={styles.tableTotalLabel}>Total Earnings:</Text>
                <Text style={styles.tableTotalAmt}>
                  {formatINR(p.totalEarnings)}
                </Text>
              </View>
            </View>

            {/* Deductions Box */}
            <View style={styles.docBox}>
              <View style={styles.tableHeadRow}>
                <Text style={styles.tableHeadText}>Deductions</Text>
                <Text style={styles.tableHeadText}>Rs.</Text>
              </View>
              {deductionsRows.map(([label, val]) => (
                <View key={label} style={styles.tableRow}>
                  <Text style={styles.tableCellLabel}>{label}</Text>
                  <Text style={styles.tableCellAmt}>
                    {val > 0 ? formatINR(val) : '-'}
                  </Text>
                </View>
              ))}
              <View style={styles.tableTotalRow}>
                <Text style={styles.tableTotalLabel}>Total Deductions:</Text>
                <Text style={styles.tableTotalAmt}>
                  {p.totalDeductions > 0 ? formatINR(p.totalDeductions) : '-'}
                </Text>
              </View>
            </View>

            {/* Net Salary Box */}
            <View style={styles.netBox}>
              <Text style={styles.netLabel}>
                Net Salary: {p.netSalaryWords}
              </Text>
              <Text style={styles.netAmount}>₹ {formatINR(p.netSalary)}</Text>
            </View>

            <Text style={styles.disclaimer}>
              This is a computer-generated payslip and does not require a
              signature.
            </Text>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity onPress={onClose} style={styles.closeActionBtn}>
              <Text style={styles.closeActionText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onDownloadNotice}
              style={styles.downloadBtn}
            >
              <Text style={styles.downloadBtnText}>Download PDF</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 14,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '92%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  closeBtn: {
    padding: 6,
  },
  closeGlyph: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  body: {
    padding: 16,
    gap: 12,
  },
  companyBox: {
    alignItems: 'center',
    gap: 4,
    paddingBottom: 6,
  },
  companyName: {
    fontSize: 16,
    fontWeight: '900',
    color: '#000000',
    textAlign: 'center',
  },
  companyAddr: {
    fontSize: 10.5,
    color: '#374151',
    textAlign: 'center',
    lineHeight: 15,
  },
  slipSubtitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#111827',
    marginTop: 4,
  },
  docBox: {
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 8,
    padding: 10,
    gap: 5,
    backgroundColor: '#FFFFFF',
  },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  kvLabel: {
    fontSize: 11.5,
    color: '#374151',
  },
  kvVal: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#111827',
    textAlign: 'right',
    flexShrink: 1,
  },
  kvBold: {
    fontWeight: '800',
  },
  splitDivider: {
    height: 1,
    backgroundColor: '#D1D5DB',
    marginVertical: 4,
  },
  tableHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
    paddingBottom: 5,
    marginBottom: 3,
  },
  tableHeadText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  tableCellLabel: {
    fontSize: 11.5,
    color: '#111827',
  },
  tableCellAmt: {
    fontSize: 11.5,
    color: '#111827',
    fontWeight: '600',
  },
  tableTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
    paddingTop: 6,
    marginTop: 4,
  },
  tableTotalLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },
  tableTotalAmt: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },
  netBox: {
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#F8FAFC',
    gap: 4,
  },
  netLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#000000',
  },
  netAmount: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  disclaimer: {
    fontSize: 10,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#F8FAFC',
  },
  closeActionBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  closeActionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  downloadBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  downloadBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
}));
