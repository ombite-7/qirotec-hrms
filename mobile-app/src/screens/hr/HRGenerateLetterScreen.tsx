import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CloseIcon,
  DownloadIcon,
  FileTextIcon,
  SendIcon,
} from '../../components/common/AppIcons';
import {
  exportHRLetterDocApi,
  exportHRLetterPdfApi,
  getHRLetterUsersApi,
  getHRSentLettersApi,
  sendHRLetterApi,
} from '../../services/api/hrApi';
import {
  FULL_TIME_LETTER_CATEGORIES,
  FULL_TIME_LETTER_POSITIONS,
  HRSentLetterLog,
  INTERN_LETTER_CATEGORIES,
  INTERN_LETTER_POSITIONS,
} from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import { getTodayISTKey } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRGenerateLetterScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getUsersFn?: () => Promise<{ _id: string; name: string; email: string; salary: number }[]>;
  getSentLettersFn?: () => Promise<HRSentLetterLog[]>;
  sendLetterFn?: (payload: {
    recipientName: string;
    recipientEmail: string;
    employeeType: 'Full-Time' | 'Intern';
    category: string;
    position: string;
    previewText?: string;
  }) => Promise<HRSentLetterLog>;
  exportLetterPdfFn?: (payload: {
    recipientName: string;
    employeeType: 'Full-Time' | 'Intern';
    category: string;
    position: string;
    previewText?: string;
  }) => Promise<{ filePath: string; shared: boolean } | void>;
  exportLetterDocFn?: (payload: {
    recipientName: string;
    employeeType: 'Full-Time' | 'Intern';
    category: string;
    position: string;
    previewText?: string;
  }) => Promise<{ filePath: string; shared: boolean } | void>;
}

export const HRGenerateLetterScreen: React.FC<HRGenerateLetterScreenProps> = ({
  onShowToast,
  getUsersFn = getHRLetterUsersApi,
  getSentLettersFn = getHRSentLettersApi,
  sendLetterFn = sendHRLetterApi,
  exportLetterPdfFn = exportHRLetterPdfApi,
  exportLetterDocFn = exportHRLetterDocApi,
}) => {
  const styles = getStyles();
  const [employeeType, setEmployeeType] = useState<'Full-Time' | 'Intern'>(
    'Full-Time',
  );
  const [category, setCategory] = useState<string>(
    FULL_TIME_LETTER_CATEGORIES[0],
  );
  const [position, setPosition] = useState<string>(
    FULL_TIME_LETTER_POSITIONS[0],
  );
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');

  const [users, setUsers] = useState<
    { _id: string; name: string; email: string; salary: number }[]
  >([]);
  const [sentLogs, setSentLogs] = useState<HRSentLetterLog[]>([]);

  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [startDate, setStartDate] = useState(getTodayISTKey());
  const [endDate, setEndDate] = useState(getTodayISTKey());
  const [reason, setReason] = useState('');
  const [ctc, setCtc] = useState('600000');
  const [ctcInWords, setCtcInWords] = useState('Six Lakh Rupees Only');
  const [fixedSalary, setFixedSalary] = useState('540000');
  const [variableSalary, setVariableSalary] = useState('60000');
  const [variablePerQuarter, setVariablePerQuarter] = useState('15000');

  const [sending, setSending] = useState(false);
  const [exportingType, setExportingType] = useState<'pdf' | 'doc' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const loadInitial = useCallback(async () => {
    try {
      const [uList, logs] = await Promise.all([
        getUsersFn(),
        getSentLettersFn(),
      ]);
      setUsers(uList);
      setSentLogs(logs);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to load letter recipients');
    }
  }, [getSentLettersFn, getUsersFn, onShowToast]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const categories =
    employeeType === 'Full-Time'
      ? FULL_TIME_LETTER_CATEGORIES
      : INTERN_LETTER_CATEGORIES;
  const positions =
    employeeType === 'Full-Time'
      ? FULL_TIME_LETTER_POSITIONS
      : INTERN_LETTER_POSITIONS;

  const handleSwitchType = (next: 'Full-Time' | 'Intern') => {
    setEmployeeType(next);
    setCategory(
      next === 'Full-Time'
        ? FULL_TIME_LETTER_CATEGORIES[0]
        : INTERN_LETTER_CATEGORIES[0],
    );
    setPosition(
      next === 'Full-Time'
        ? FULL_TIME_LETTER_POSITIONS[0]
        : INTERN_LETTER_POSITIONS[0],
    );
  };

  const handleSelectRecipient = (u: {
    _id: string;
    name: string;
    email: string;
    salary: number;
  }) => {
    setRecipientName(u.name);
    setRecipientEmail(u.email);
    if (u.salary > 0) setCtc(String(u.salary));
  };

  const isOfferLetter =
    category === 'Offer Letter' || category === 'Internship Offer Letter';
  const isTermination = category === 'Termination Letter';
  const needsDateRange =
    category === 'Experience Letter' ||
    category === 'Relieving Letter' ||
    category === 'Internship Completion Certificate';

  const previewText = useMemo(() => {
    const name = recipientName.trim() || '[Recipient Name]';
    const pronoun = gender === 'Female' ? 'her' : 'his';
    const dateLine = `Date: ${getTodayISTKey()}`;
    const salutation = `Dear ${name},`;

    if (category === 'Offer Letter') {
      return `${dateLine}\n\nSubject: Offer of Employment — ${position}\n\n${salutation}\n\nWe are pleased to offer you the position of ${position} at QiroTech Innovation Pvt. Ltd., effective from ${startDate}.\n\nCompensation Summary:\n• Annual CTC: ₹${ctc || '0'} (${ctcInWords || '—'})\n• Fixed Component: ₹${fixedSalary || '0'}\n• Variable Component: ₹${variableSalary || '0'} (₹${variablePerQuarter || '0'}/quarter)\n\nWe look forward to welcoming you to our team.\n\nWarm regards,\nHR Department\nQiroTech Innovation Pvt. Ltd.`;
    }
    if (category === 'Internship Offer Letter') {
      return `${dateLine}\n\nSubject: Internship Offer — ${position}\n\n${salutation}\n\nWe are pleased to offer you an internship as ${position} starting ${startDate} through ${endDate}.\n\nYou will work under the mentorship of our leadership team.\n\nWarm regards,\nHR Department\nQiroTech Innovation Pvt. Ltd.`;
    }
    if (category === 'Joining Letter') {
      return `${dateLine}\n\nSubject: Joining Confirmation — ${position}\n\n${salutation}\n\nThis letter confirms that you have joined QiroTech Innovation Pvt. Ltd. as ${position} effective ${startDate}.\n\nWe wish you a successful journey with us.\n\nHR Department\nQiroTech Innovation Pvt. Ltd.`;
    }
    if (category === 'Experience Letter' || category === 'Relieving Letter') {
      return `${dateLine}\n\nSubject: ${category} — ${position}\n\nTo Whom It May Concern,\n\nThis is to certify that ${name} worked with QiroTech Innovation Pvt. Ltd. as ${position} from ${startDate} to ${endDate}. During ${pronoun} tenure, ${pronoun} conduct and performance were found to be sincere and professional.\n\nWe wish ${pronoun === 'her' ? 'her' : 'him'} all the best for future endeavors.\n\nHR Department\nQiroTech Innovation Pvt. Ltd.`;
    }
    if (category === 'Internship Completion Certificate') {
      return `${dateLine}\n\nSubject: Internship Completion Certificate\n\nThis certifies that ${name} successfully completed ${pronoun} internship as ${position} at QiroTech Innovation Pvt. Ltd. from ${startDate} to ${endDate}.\n\nWe appreciate ${pronoun} contributions and wish success ahead.\n\nHR Department\nQiroTech Innovation Pvt. Ltd.`;
    }
    return `${dateLine}\n\nSubject: Notice of Termination — ${position}\n\n${salutation}\n\nThis letter serves as formal notice that your association as ${position} with QiroTech Innovation Pvt. Ltd. is terminated effective ${endDate}.\n\nReason: ${reason.trim() || 'Policy violation / performance review'}.\n\nPlease coordinate with HR for exit formalities.\n\nHR Department\nQiroTech Innovation Pvt. Ltd.`;
  }, [
    category,
    ctc,
    ctcInWords,
    endDate,
    fixedSalary,
    gender,
    position,
    reason,
    recipientName,
    startDate,
    variablePerQuarter,
    variableSalary,
  ]);

  const handleSendLetter = async () => {
    setFormError('');
    if (!recipientName.trim() || !recipientEmail.trim()) {
      setFormError('Recipient name and email address are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail.trim())) {
      setFormError('Enter a valid recipient email.');
      return;
    }
    setSending(true);
    try {
      const sent = await sendLetterFn({
        recipientName: recipientName.trim(),
        recipientEmail: recipientEmail.trim(),
        employeeType,
        category,
        position,
        previewText,
      });
      setSentLogs(prev => [sent, ...prev]);
      onShowToast('success', `${category} sent to ${sent.recipientEmail}`);
    } catch (err: any) {
      setFormError(err?.message || 'Unable to send letter.');
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>
        {/* Employee Type Switcher */}
        <View style={styles.segmented}>
          {(['Full-Time', 'Intern'] as const).map(type => {
            const active = employeeType === type;
            return (
              <TouchableOpacity
                key={type}
                onPress={() => handleSwitchType(type)}
                testID={`hr-letter-type-${type}`}
                style={[styles.segBtn, active && styles.segBtnActive]}
              >
                <Text style={[styles.segText, active && styles.segTextActive]}>
                  {type}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Template & Position */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Letter Template</Text>
          <Text style={styles.label}>Category</Text>
          <View style={styles.wrap}>
            {categories.map(cat => {
              const active = category === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setCategory(cat)}
                  testID={`hr-letter-cat-${cat}`}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Position / Role</Text>
          <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
            {positions.map(pos => {
              const active = position === pos;
              return (
                <TouchableOpacity
                  key={pos}
                  onPress={() => setPosition(pos)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {pos}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>Pronoun / Gender</Text>
          <View style={styles.wrap}>
            {(['Male', 'Female'] as const).map(g => (
              <TouchableOpacity
                key={g}
                onPress={() => setGender(g)}
                style={[styles.chip, gender === g && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    gender === g && styles.chipTextActive,
                  ]}
                >
                  {g}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recipient Details */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recipient Details</Text>
          {formError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{formError}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Quick Fill from Directory</Text>
          <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.hRow}
          >
            {users.map(u => (
              <TouchableOpacity
                key={u._id}
                onPress={() => handleSelectRecipient(u)}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{u.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={styles.label}>Recipient Name *</Text>
          <TextInput
            value={recipientName}
            onChangeText={setRecipientName}
            placeholder="Enter recipient full name"
            placeholderTextColor={colors.textMuted}
            testID="hr-letter-name"
            style={styles.input}
          />

          <Text style={styles.label}>Recipient Email *</Text>
          <TextInput
            value={recipientEmail}
            onChangeText={setRecipientEmail}
            placeholder="recipient@example.com"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            keyboardType="email-address"
            testID="hr-letter-email"
            style={styles.input}
          />

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={styles.label}>Start Date</Text>
              <TextInput
                value={startDate}
                onChangeText={setStartDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />
            </View>
            {(needsDateRange || isTermination || employeeType === 'Intern') && (
              <View style={styles.col}>
                <Text style={styles.label}>End Date</Text>
                <TextInput
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
                  style={styles.input}
                />
              </View>
            )}
          </View>

          {isOfferLetter && employeeType === 'Full-Time' && (
            <>
              <Text style={styles.label}>Annual CTC (INR)</Text>
              <TextInput
                value={ctc}
                onChangeText={setCtc}
                keyboardType="numeric"
                style={styles.input}
              />
              <Text style={styles.label}>CTC in Words</Text>
              <TextInput
                value={ctcInWords}
                onChangeText={setCtcInWords}
                style={styles.input}
              />
              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={styles.label}>Fixed Salary</Text>
                  <TextInput
                    value={fixedSalary}
                    onChangeText={setFixedSalary}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.label}>Variable Salary</Text>
                  <TextInput
                    value={variableSalary}
                    onChangeText={setVariableSalary}
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
              </View>
              <Text style={styles.label}>Variable Per Quarter</Text>
              <TextInput
                value={variablePerQuarter}
                onChangeText={setVariablePerQuarter}
                keyboardType="numeric"
                style={styles.input}
              />
            </>
          )}

          {isTermination && (
            <>
              <Text style={styles.label}>Reason for Termination</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Enter termination reason"
                placeholderTextColor={colors.textMuted}
                multiline
                style={[styles.input, styles.textArea]}
              />
            </>
          )}
        </View>

        {/* Actions */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Preview, Export & Send</Text>
          <TouchableOpacity
            onPress={() => setPreviewOpen(true)}
            testID="hr-letter-preview-btn"
            style={styles.previewBtn}
          >
            <FileTextIcon size={16} color={colors.primary} />
            <Text style={styles.previewBtnText}>Open Live Letter Preview</Text>
          </TouchableOpacity>

          <View style={styles.actionRow}>
            <TouchableOpacity
              onPress={async () => {
                if (!exportLetterPdfFn) {
                  onShowToast('error', 'Export PDF is unavailable');
                  return;
                }
                setExportingType('pdf');
                try {
                  await exportLetterPdfFn({
                    recipientName: recipientName.trim() || 'Recipient',
                    employeeType,
                    category,
                    position,
                    previewText,
                  });
                  onShowToast('success', `${category} PDF ready`);
                } catch (err: any) {
                  onShowToast('error', err?.message || 'Failed to export letter PDF');
                } finally {
                  setExportingType(null);
                }
              }}
              disabled={exportingType !== null}
              testID="hr-letter-export-pdf-btn"
              style={styles.secondaryBtn}
            >
              <DownloadIcon size={14} color={colors.primary} />
              <Text style={styles.secondaryBtnText}>
                {exportingType === 'pdf' ? 'Exporting...' : 'Export PDF'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                if (!exportLetterDocFn) {
                  onShowToast('error', 'Export DOCX is unavailable');
                  return;
                }
                setExportingType('doc');
                try {
                  await exportLetterDocFn({
                    recipientName: recipientName.trim() || 'Recipient',
                    employeeType,
                    category,
                    position,
                    previewText,
                  });
                  onShowToast('success', `${category} Word document ready`);
                } catch (err: any) {
                  onShowToast('error', err?.message || 'Failed to export Word document');
                } finally {
                  setExportingType(null);
                }
              }}
              disabled={exportingType !== null}
              testID="hr-letter-export-doc-btn"
              style={styles.secondaryBtn}
            >
              <DownloadIcon size={14} color={colors.primary} />
              <Text style={styles.secondaryBtnText}>
                {exportingType === 'doc' ? 'Exporting...' : 'Export DOC'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={handleSendLetter}
            disabled={sending}
            testID="hr-letter-send-btn"
            style={styles.sendBtn}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <SendIcon size={16} color="#FFFFFF" />
                <Text style={styles.sendBtnText}>Send Letter</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Sent Letters Log */}
        {sentLogs.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Recently Sent ({sentLogs.length})
            </Text>
            {sentLogs.map(log => (
              <View key={log._id} style={styles.logRow}>
                <View style={styles.logMain}>
                  <Text style={styles.logTitle}>
                    {log.category} — {log.recipientName}
                  </Text>
                  <Text style={styles.logSub}>
                    {log.recipientEmail} • {log.employeeType}
                  </Text>
                </View>
                <View style={styles.sentBadge}>
                  <Text style={styles.sentBadgeText}>Sent</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Live Preview Modal */}
      <Modal
        visible={previewOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Letter Preview</Text>
              <TouchableOpacity onPress={() => setPreviewOpen(false)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
              <View style={styles.letterHead}>
                <Text style={styles.letterBrand}>
                  QIRO TECH Innovation Pvt. Ltd.
                </Text>
                <Text style={styles.letterCat}>{category}</Text>
              </View>
              <Text style={styles.letterBody}>{previewText}</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 12 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 13, fontWeight: '800', color: colors.textSecondary },
  segTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary },
  label: { fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: 10, padding: 9 },
  errorText: { fontSize: 12, fontWeight: '700', color: colors.dangerText },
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
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  twoCol: { flexDirection: 'row', gap: 8 },
  col: { flex: 1 },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 12,
    paddingVertical: 11,
  },
  previewBtnText: { fontSize: 13, fontWeight: '800', color: colors.primary },
  actionRow: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingVertical: 10,
  },
  secondaryBtnText: { fontSize: 12.5, fontWeight: '800', color: colors.primary },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 2,
  },
  sendBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 10,
    gap: 8,
  },
  logMain: { flex: 1 },
  logTitle: { fontSize: 13, fontWeight: '800', color: colors.textPrimary },
  logSub: { fontSize: 11.5, color: colors.textSecondary },
  sentBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  sentBadgeText: { fontSize: 11, fontWeight: '800', color: '#15803D' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    maxHeight: '85%',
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
  modalBody: { padding: 18 },
  letterHead: {
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
    paddingBottom: 10,
    marginBottom: 14,
  },
  letterBrand: { fontSize: 15, fontWeight: '900', color: colors.textPrimary },
  letterCat: { fontSize: 12.5, fontWeight: '800', color: colors.primary, marginTop: 2 },
  letterBody: {
    fontSize: 13.5,
    color: colors.textPrimary,
    lineHeight: 20,
    paddingBottom: 20,
  },
}));
