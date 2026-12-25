import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  applyEmployeeLeaveApi,
  getEmployeeLeavesApi,
  updateEmployeeLeaveApi,
} from '../../services/api/employeeApi';
import {
  HalfDayType,
  LEAVE_TYPES,
  LeaveRecord,
  LeaveType,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import {
  calcTotalDays,
  convertDMYToYMD,
  formatDMY,
  formatFullHeaderDate,
  getISTDate,
} from '../../utils/dateUtils';
import {
  AlertTriangleIcon,
  CalendarIcon,
  FileTextIcon,
  HistoryIcon,
  InfoIcon,
  PlusIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal } from '../../components/common/SelectModal';
import { createThemedStyles } from '../../theme/themedStyles';

const calcAppliedLeaveDays = (leaves: LeaveRecord[]) =>
  leaves.reduce((total, leave) => {
    if (leave.status === 'Cancelled') return total;
    const days = Number(leave.totalDays);
    if (Number.isFinite(days) && days > 0) return total + days;
    return total + (leave.halfDay ? 0.5 : calcTotalDays(leave.fromDate, leave.toDate));
  }, 0);

const calcApprovedDaysThisYear = (leaves: LeaveRecord[]) => {
  const year = getISTDate().getFullYear();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  let total = 0;
  leaves.forEach(l => {
    if (l.status !== 'Approved') return;
    if (l.fromDate > yearEnd || l.toDate < yearStart) return;
    total += l.halfDay ? 0.5 : calcTotalDays(l.fromDate, l.toDate);
  });
  return total;
};

export const EmployeeLeavesScreen: React.FC = () => {
  const styles = getStyles();
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [leaveAllowance, setLeaveAllowance] = useState(12);
  const [remainingPaid, setRemainingPaid] = useState(12);
  const [approvedUsedDays, setApprovedUsedDays] = useState<number | null>(null);
  const [unpaidUsedDays, setUnpaidUsedDays] = useState<number | null>(null);
  const [salaryPaymentStatus, setSalaryPaymentStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState<{
    fromDate: string;
    toDate: string;
    leaveType: LeaveType;
    reason: string;
    halfDay: boolean;
    halfDayType: HalfDayType;
  }>({
    fromDate: '',
    toDate: '',
    leaveType: 'Other',
    reason: '',
    halfDay: false,
    halfDayType: 'first_half',
  });

  const [editing, setEditing] = useState<LeaveRecord | null>(null);
  const [editForm, setEditForm] = useState<{
    id: string;
    fromDate: string;
    toDate: string;
    leaveType: LeaveType;
    reason: string;
    halfDay: boolean;
    halfDayType: HalfDayType;
  }>({
    id: '',
    fromDate: '',
    toDate: '',
    leaveType: 'Other',
    reason: '',
    halfDay: false,
    halfDayType: 'first_half',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const [modal, setModal] = useState<{
    show: boolean;
    type: 'success' | 'error' | 'info' | '';
    message: string;
    onConfirm: (() => void) | null;
  }>({
    show: false,
    type: '',
    message: '',
    onConfirm: null,
  });

  const fetchMyLeaves = useCallback(async () => {
    setLoadError('');
    try {
      const res = await getEmployeeLeavesApi();
      setLeaves(res.leaves);
      setLeaveAllowance(res.leaveAllowance);
      setSalaryPaymentStatus(res.salaryPaymentStatus);
      setApprovedUsedDays(res.approvedUsedDays);
      setUnpaidUsedDays(res.unpaidUsedDays);
      setRemainingPaid(Math.max(0, res.leaveAllowance - res.approvedUsedDays));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch leaves';
      setLoadError(msg);
      setModal({
        show: true,
        type: 'error',
        message: msg,
        onConfirm: null,
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchMyLeaves();
  }, [fetchMyLeaves]);

  const applyLeave = async () => {
    const { fromDate, toDate, reason, leaveType, halfDay, halfDayType } = form;
    if (!fromDate || (!halfDay && !toDate) || !reason.trim()) {
      setModal({
        show: true,
        type: 'error',
        message: 'Please complete all fields.',
        onConfirm: null,
      });
      return;
    }

    const fromDateYMD = convertDMYToYMD(fromDate);
    const toDateYMD = halfDay ? fromDateYMD : convertDMYToYMD(toDate);
    if (!fromDateYMD || !toDateYMD || (!halfDay && toDateYMD < fromDateYMD)) {
      setModal({
        show: true,
        type: 'error',
        message: 'Invalid date range.',
        onConfirm: null,
      });
      return;
    }

    const requestedDays = halfDay ? 0.5 : calcTotalDays(fromDateYMD, toDateYMD);

    const submit = async () => {
      try {
        await applyEmployeeLeaveApi({
          fromDate: fromDateYMD,
          toDate: toDateYMD,
          leaveType,
          reason,
          halfDay,
          halfDayType: halfDay ? halfDayType : undefined,
        });
        setForm({
          fromDate: '',
          toDate: '',
          leaveType: 'Other',
          reason: '',
          halfDay: false,
          halfDayType: 'first_half',
        });
        await fetchMyLeaves();
        setModal({
          show: true,
          type: 'success',
          message: 'Application submitted successfully.',
          onConfirm: null,
        });
      } catch (err) {
        setModal({
          show: true,
          type: 'error',
          message: err instanceof Error ? err.message : 'Error applying leave',
          onConfirm: null,
        });
      }
    };

    if (remainingPaid < requestedDays) {
      setModal({
        show: true,
        type: 'info',
        message: `Requested: ${requestedDays} days\nAvailable: ${remainingPaid} paid days\n\n${requestedDays - remainingPaid} days will be UNPAID.`,
        onConfirm: submit,
      });
    } else {
      await submit();
    }
  };

  const openEdit = (l: LeaveRecord) => {
    setEditing(l);
    setEditForm({
      id: l._id,
      fromDate: formatDMY(`${l.fromDate}T00:00:00`),
      toDate: formatDMY(`${l.toDate}T00:00:00`),
      leaveType: l.leaveType || 'Other',
      reason: l.reason || '',
      halfDay: Boolean(l.halfDay),
      halfDayType: l.halfDayType || 'first_half',
    });
  };

  const saveEdit = async () => {
    setSavingEdit(true);
    try {
      const fromDateYMD = convertDMYToYMD(editForm.fromDate);
      const toDateYMD = editForm.halfDay
        ? fromDateYMD
        : convertDMYToYMD(editForm.toDate);
      if (!fromDateYMD || !toDateYMD || (!editForm.halfDay && toDateYMD < fromDateYMD)) {
        throw new Error('Invalid date range.');
      }
      await updateEmployeeLeaveApi(editForm.id, {
        fromDate: fromDateYMD,
        toDate: toDateYMD,
        leaveType: editForm.leaveType,
        reason: editForm.reason,
      });
      await fetchMyLeaves();
      setEditing(null);
      setModal({
        show: true,
        type: 'success',
        message: 'Application updated.',
        onConfirm: null,
      });
    } catch (err) {
      setModal({
        show: true,
        type: 'error',
        message: err instanceof Error ? err.message : 'Error updating leave',
        onConfirm: null,
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const approvedUsed = approvedUsedDays ?? calcApprovedDaysThisYear(leaves);
  const paidUsed = Math.min(approvedUsed, leaveAllowance);
  const unpaidUsed = unpaidUsedDays ?? Math.max(0, approvedUsed - leaveAllowance);
  const isUnpaidEmployee =
    String(salaryPaymentStatus).trim().toLowerCase() === 'unpaid';

  const summaryCards = isUnpaidEmployee
    ? [
        {
          label: 'Total Applied Leave',
          val: calcAppliedLeaveDays(leaves),
          desc: 'Total leave days applied',
          icon: <CalendarIcon size={17} color={colors.primary} />,
        },
      ]
    : [
        {
          label: 'Annual Allowance',
          val: leaveAllowance,
          desc: 'Total paid days per year',
          icon: <CalendarIcon size={17} color={colors.primary} />,
        },
        {
          label: 'Utilized Days',
          val: paidUsed,
          desc: 'Approved paid leave',
          icon: <CalendarIcon size={17} color={colors.primary} />,
        },
        {
          label: 'Remaining Balance',
          val: remainingPaid,
          desc: 'Paid days available',
          icon: <CalendarIcon size={17} color={colors.primary} />,
        },
        {
          label: 'Unpaid Days',
          val: unpaidUsed,
          desc: 'Exceeded allowance',
          icon: <AlertTriangleIcon size={16} color={colors.primary} />,
        },
      ];

  const liveTotalDuration = form.halfDay
    ? '0.5'
    : String(
        calcTotalDays(
          convertDMYToYMD(form.fromDate),
          convertDMYToYMD(form.toDate),
        ) || 0,
      );

  const statusBadgeColors = (status: string) => {
    if (status === 'Approved') {
      return { bg: '#F0FDF4', border: '#BBF7D0', text: '#16A34A' };
    }
    if (status === 'Pending') {
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#D97706' };
    }
    if (status === 'Cancelled') {
      return { bg: '#F9FAFB', border: '#E5E7EB', text: '#6B7280' };
    }
    return { bg: '#FEF2F2', border: '#FECACA', text: '#EF4444' };
  };

  return (
    <>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchMyLeaves();
            }}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.dateBadge}>
          <CalendarIcon size={13} color={colors.primary} />
          <Text style={styles.dateBadgeText}>
            {formatFullHeaderDate(new Date())}
          </Text>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryGrid}>
          {loading ? (
            <View style={styles.loadingCard}>
              <Text style={styles.loadingText}>Loading leave summary...</Text>
            </View>
          ) : (
            summaryCards.map(card => (
              <View
                key={card.label}
                style={[
                  styles.summaryCard,
                  isUnpaidEmployee && styles.summaryCardFull,
                ]}
              >
                <View style={styles.kpiCornerWave} />
                <View style={styles.summaryIconBox}>{card.icon}</View>
                <Text style={styles.summaryVal}>{card.val}</Text>
                <Text style={styles.summaryLabel}>{card.label}</Text>
                <Text style={styles.summaryDesc}>{card.desc}</Text>
              </View>
            ))
          )}
        </View>

        {/* Apply for Leave Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.plusTile}>
              <PlusIcon size={18} color={colors.primary} />
            </View>
            <Text style={styles.cardTitle}>Apply for Leave</Text>
          </View>

          <View style={styles.formGap}>
            <View style={styles.dateRow}>
              <View style={styles.dateField}>
                <Text style={styles.fieldLabel}>START DATE</Text>
                <DatePickerModal
                  value={form.fromDate}
                  onChange={val =>
                    setForm(f => ({
                      ...f,
                      fromDate: val,
                      toDate: f.halfDay ? val : f.toDate,
                    }))
                  }
                  placeholder="DD/MM/YYYY"
                />
              </View>
              <View style={styles.dateField}>
                <Text style={styles.fieldLabel}>END DATE</Text>
                <DatePickerModal
                  value={form.halfDay ? form.fromDate : form.toDate}
                  onChange={val => setForm(f => ({ ...f, toDate: val }))}
                  placeholder="DD/MM/YYYY"
                  disabled={form.halfDay}
                />
              </View>
            </View>

            {/* Half Day Checkbox */}
            <TouchableOpacity
              onPress={() =>
                setForm(f => ({
                  ...f,
                  halfDay: !f.halfDay,
                  toDate: !f.halfDay ? f.fromDate : '',
                }))
              }
              activeOpacity={0.75}
              style={styles.checkboxRow}
            >
              <View
                style={[
                  styles.checkbox,
                  form.halfDay && styles.checkboxChecked,
                ]}
              >
                {form.halfDay && <Text style={styles.checkGlyph}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>APPLY FOR HALF DAY</Text>
            </TouchableOpacity>

            {form.halfDay && (
              <View style={styles.radioRow}>
                {[
                  { value: 'first_half' as const, label: 'First Half' },
                  { value: 'second_half' as const, label: 'Second Half' },
                ].map(opt => {
                  const selected = form.halfDayType === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() =>
                        setForm(f => ({ ...f, halfDayType: opt.value }))
                      }
                      style={styles.radioItem}
                    >
                      <View
                        style={[
                          styles.radioOuter,
                          selected && styles.radioOuterSelected,
                        ]}
                      >
                        {selected && <View style={styles.radioInner} />}
                      </View>
                      <Text style={styles.radioText}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
              <SelectModal
                title="Leave Type"
                value={form.leaveType}
                options={LEAVE_TYPES.map(t => ({ label: t, value: t }))}
                onChange={val => setForm(f => ({ ...f, leaveType: val }))}
              />
            </View>

            <View style={styles.durationBar}>
              <View style={styles.durationLeft}>
                <InfoIcon size={15} color={colors.secondary} />
                <Text style={styles.durationLabel}>TOTAL DURATION</Text>
              </View>
              <Text style={styles.durationVal}>
                {liveTotalDuration}{' '}
                <Text style={styles.durationDays}>DAYS</Text>
              </Text>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>PURPOSE OF LEAVE</Text>
              <TextInput
                value={form.reason}
                onChangeText={val => setForm(f => ({ ...f, reason: val }))}
                placeholder="Tell us why you need this time..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                style={styles.textarea}
              />
            </View>

            <View style={styles.submitRow}>
              <TouchableOpacity
                onPress={applyLeave}
                activeOpacity={0.85}
                style={styles.submitBtn}
              >
                <Text style={styles.submitText}>SUBMIT APPLICATION</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  setForm({
                    fromDate: '',
                    toDate: '',
                    leaveType: 'Other',
                    reason: '',
                    halfDay: false,
                    halfDayType: 'first_half',
                  })
                }
                activeOpacity={0.8}
                style={styles.resetBtn}
              >
                <Text style={styles.resetText}>RESET</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Recent Logs */}
        <View style={styles.card}>
          <View style={styles.logsHeader}>
            <View style={styles.cardHeader}>
              <View style={styles.historyTile}>
                <HistoryIcon size={18} color={colors.secondary} />
              </View>
              <Text style={styles.cardTitle}>Recent Logs</Text>
            </View>
            <Text style={styles.logsCount}>{leaves.length} APPLICATIONS</Text>
          </View>

          {loading ? (
            <Text style={styles.emptyLogs}>Loading leave applications...</Text>
          ) : loadError ? (
            <View style={styles.retryBox}>
              <Text style={styles.emptyLogs}>{loadError}</Text>
              <TouchableOpacity
                onPress={() => {
                  setLoading(true);
                  fetchMyLeaves();
                }}
                style={styles.editBtn}
              >
                <Text style={styles.editBtnText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : leaves.length === 0 ? (
            <Text style={styles.emptyLogs}>No leave applications found</Text>
          ) : (
            <View style={styles.logsList}>
              {leaves.map(l => {
                const badge = statusBadgeColors(l.status);
                return (
                  <View key={l._id} style={styles.logItem}>
                    <View style={styles.logTop}>
                      <View style={styles.logMain}>
                        <Text style={styles.logDates}>
                          {formatDMY(`${l.fromDate}T00:00:00`)} →{' '}
                          {formatDMY(`${l.toDate}T00:00:00`)}
                        </Text>
                        <Text style={styles.logType}>
                          {l.leaveType || 'Other'} · {l.totalDays || 0} Days Requested
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: badge.bg,
                            borderColor: badge.border,
                          },
                        ]}
                      >
                        <Text style={[styles.statusText, { color: badge.text }]}>
                          {l.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.logReason}>{l.reason}</Text>

                    {l.halfDay && (
                      <View style={styles.halfDayTag}>
                        <Text style={styles.halfDayTagText}>
                          {l.halfDayType === 'first_half'
                            ? 'FIRST HALF'
                            : 'SECOND HALF'}
                        </Text>
                      </View>
                    )}

                    {Boolean(l.approvalRemarks) && (
                      <Text style={styles.remarksText}>
                        Remarks: {l.approvalRemarks}
                      </Text>
                    )}

                    <View style={styles.logFooter}>
                      {l.status === 'Pending' ? (
                        <TouchableOpacity
                          onPress={() => openEdit(l)}
                          style={styles.editBtn}
                        >
                          <FileTextIcon size={14} color={colors.primary} />
                          <Text style={styles.editBtnText}>Edit Pending</Text>
                        </TouchableOpacity>
                      ) : (
                        <Text style={styles.lockedText}>Locked</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Refine Application (Edit Modal) */}
      <Modal
        visible={Boolean(editing)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditing(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.editModalCard}>
            <Text style={styles.editModalTitle}>Refine Application</Text>

            <View style={styles.formGap}>
              <View style={styles.dateRow}>
                <View style={styles.dateField}>
                  <Text style={styles.fieldLabel}>START DATE</Text>
                  <DatePickerModal
                    value={editForm.fromDate}
                    onChange={val =>
                      setEditForm(f => ({
                        ...f,
                        fromDate: val,
                        toDate: f.halfDay ? val : f.toDate,
                      }))
                    }
                  />
                </View>
                <View style={styles.dateField}>
                  <Text style={styles.fieldLabel}>END DATE</Text>
                  <DatePickerModal
                    value={editForm.halfDay ? editForm.fromDate : editForm.toDate}
                    onChange={val => setEditForm(f => ({ ...f, toDate: val }))}
                    disabled={editForm.halfDay}
                  />
                </View>
              </View>

              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
                <SelectModal
                  title="Leave Type"
                  value={editForm.leaveType}
                  options={LEAVE_TYPES.map(t => ({ label: t, value: t }))}
                  onChange={val => setEditForm(f => ({ ...f, leaveType: val }))}
                />
              </View>

              <TouchableOpacity
                onPress={() =>
                  setEditForm(f => ({
                    ...f,
                    halfDay: !f.halfDay,
                    toDate: !f.halfDay ? f.fromDate : '',
                  }))
                }
                style={styles.checkboxRow}
              >
                <View
                  style={[
                    styles.checkbox,
                    editForm.halfDay && styles.checkboxChecked,
                  ]}
                >
                  {editForm.halfDay && <Text style={styles.checkGlyph}>✓</Text>}
                </View>
                <Text style={styles.checkboxLabel}>APPLY FOR HALF DAY</Text>
              </TouchableOpacity>

              {editForm.halfDay && (
                <View style={styles.radioRow}>
                  {[
                    { value: 'first_half' as const, label: 'First Half' },
                    { value: 'second_half' as const, label: 'Second Half' },
                  ].map(opt => {
                    const selected = editForm.halfDayType === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        onPress={() =>
                          setEditForm(f => ({ ...f, halfDayType: opt.value }))
                        }
                        style={styles.radioItem}
                      >
                        <View
                          style={[
                            styles.radioOuter,
                            selected && styles.radioOuterSelected,
                          ]}
                        >
                          {selected && <View style={styles.radioInner} />}
                        </View>
                        <Text style={styles.radioText}>{opt.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <View style={styles.fieldBlock}>
                <Text style={styles.fieldLabel}>REASON</Text>
                <TextInput
                  value={editForm.reason}
                  onChangeText={val => setEditForm(f => ({ ...f, reason: val }))}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={styles.textarea}
                />
              </View>

              <View style={styles.submitRow}>
                <TouchableOpacity
                  onPress={saveEdit}
                  disabled={savingEdit}
                  style={[styles.submitBtn, savingEdit && styles.disabledBtn]}
                >
                  <Text style={styles.submitText}>
                    {savingEdit ? 'SAVING...' : 'UPDATE APPLICATION'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setEditing(null)}
                  style={styles.resetBtn}
                >
                  <Text style={styles.resetText}>CANCEL</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Status / Allocation Modal */}
      <Modal
        visible={modal.show}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setModal({ show: false, type: '', message: '', onConfirm: null })
        }
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.statusModalCard}>
            <View
              style={[
                styles.statusModalIcon,
                modal.type === 'success'
                  ? styles.statusSuccessBg
                  : modal.type === 'error'
                    ? styles.statusErrorBg
                    : styles.statusInfoBg,
              ]}
            >
              <Text
                style={[
                  styles.statusGlyph,
                  modal.type === 'success'
                    ? styles.statusSuccessText
                    : modal.type === 'error'
                      ? styles.statusErrorText
                      : styles.statusInfoText,
                ]}
              >
                {modal.type === 'success'
                  ? '✓'
                  : modal.type === 'error'
                    ? '✕'
                    : 'i'}
              </Text>
            </View>
            <Text style={styles.statusModalTitle}>
              {modal.type === 'success'
                ? 'ALL SET!'
                : modal.type === 'error'
                  ? 'NOTICE'
                  : 'ALLOCATION NOTE'}
            </Text>
            <Text style={styles.statusModalMsg}>{modal.message}</Text>
            <View style={styles.modalActionRow}>
              {modal.onConfirm && (
                <TouchableOpacity
                  onPress={() => {
                    const cb = modal.onConfirm;
                    setModal({
                      show: false,
                      type: '',
                      message: '',
                      onConfirm: null,
                    });
                    cb?.();
                  }}
                  style={styles.proceedBtn}
                >
                  <Text style={styles.proceedText}>PROCEED</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() =>
                  setModal({
                    show: false,
                    type: '',
                    message: '',
                    onConfirm: null,
                  })
                }
                style={
                  modal.onConfirm ? styles.cancelModalBtn : styles.ackBtn
                }
              >
                <Text
                  style={
                    modal.onConfirm ? styles.resetText : styles.proceedText
                  }
                >
                  {modal.onConfirm ? 'CANCEL' : 'ACKNOWLEDGE'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 12,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
    gap: 6,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  dateBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  dateBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  loadingCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  summaryCard: {
    width: '48.4%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  summaryCardFull: {
    width: '100%',
  },
  kpiCornerWave: {
    position: 'absolute',
    right: -18,
    bottom: -18,
    width: 68,
    height: 48,
    borderTopLeftRadius: 44,
    backgroundColor: 'rgba(26, 157, 194, 0.14)',
  },
  summaryIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E6F4F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryVal: {
    fontSize: 23,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 4,
  },
  summaryLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  summaryDesc: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(18, 99, 126, 0.8)',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  plusTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(26, 157, 194, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  formGap: {
    gap: 12,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateField: {
    flex: 1,
    gap: 5,
  },
  fieldBlock: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 1.2,
    marginLeft: 2,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  checkboxChecked: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkGlyph: {
    color: colors.surface,
    fontSize: 11,
    fontWeight: '900',
  },
  checkboxLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.4,
  },
  radioRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.6,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.primary,
  },
  radioText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  durationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  durationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  durationLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.secondary,
  },
  durationVal: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  durationDays: {
    fontSize: 10,
    color: colors.textMuted,
  },
  textarea: {
    minHeight: 84,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
  },
  submitRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 2,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  submitText: {
    color: colors.surface,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  resetBtn: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: {
    color: colors.secondary,
    fontSize: 12,
    fontWeight: '800',
  },
  logsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logsCount: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 1,
  },
  emptyLogs: {
    paddingVertical: 24,
    textAlign: 'center',
    fontSize: 13,
    fontStyle: 'italic',
    color: colors.textMuted,
  },
  logsList: {
    gap: 10,
  },
  logItem: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EEF2F6',
    backgroundColor: colors.background,
    padding: 12,
    gap: 6,
  },
  logTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  logMain: {
    flex: 1,
    gap: 2,
  },
  logDates: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  logType: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  statusBadge: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusText: {
    fontSize: 9.5,
    fontWeight: '800',
  },
  logReason: {
    fontSize: 12.5,
    color: colors.textPrimary,
  },
  halfDayTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  halfDayTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#2563EB',
  },
  remarksText: {
    fontSize: 11,
    fontStyle: 'italic',
    color: colors.textSecondary,
  },
  logFooter: {
    alignItems: 'flex-end',
    paddingTop: 2,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  lockedText: {
    fontSize: 10.5,
    fontStyle: 'italic',
    color: colors.textMuted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  editModalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 14,
  },
  editModalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  statusModalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  statusModalIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusSuccessBg: {
    backgroundColor: '#F0FDF4',
  },
  statusErrorBg: {
    backgroundColor: '#FEF2F2',
  },
  statusInfoBg: {
    backgroundColor: colors.tealBadgeBg,
  },
  statusGlyph: {
    fontSize: 28,
    fontWeight: '900',
  },
  statusSuccessText: {
    color: '#16A34A',
  },
  statusErrorText: {
    color: '#EF4444',
  },
  statusInfoText: {
    color: colors.primary,
  },
  statusModalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: 0.4,
  },
  statusModalMsg: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalActionRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 6,
  },
  proceedBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  ackBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelModalBtn: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
  },
  proceedText: {
    color: colors.surface,
    fontSize: 12.5,
    fontWeight: '800',
  },
  retryBox: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
}));
