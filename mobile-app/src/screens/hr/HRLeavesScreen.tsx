import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertTriangleIcon,
  CalendarIcon,
  HistoryIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  applyHRLeaveApi,
  getHRManagedLeavesApi,
  getHRMyLeavesApi,
  updateHRManagedLeaveStatusApi,
  updateHRMyLeaveApi,
} from '../../services/api/hrApi';
import {
  HalfDayType,
  LEAVE_TYPES,
  LeaveRecord,
  LeaveType,
} from '../../services/mockEmployeeService';
import { HRManagedLeaveItem } from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import {
  calcTotalDays,
  convertDMYToYMD,
  formatDMY,
} from '../../utils/dateUtils';
import { formatRoleLabel } from '../../utils/roleRouting';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRLeavesScreenProps {
  initialSection?: 'personal' | 'employees';
  initialStatus?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const LEAVE_TYPE_OPTIONS: SelectOption<LeaveType>[] = LEAVE_TYPES.map(t => ({
  label: t,
  value: t,
}));

const FILTER_LEAVE_TYPE_OPTIONS: SelectOption<string>[] = [
  { label: 'All leave types', value: '' },
  ...LEAVE_TYPES.map(t => ({ label: t, value: t })),
];

const STATUS_FILTER_OPTIONS: SelectOption<string>[] = [
  { label: 'All statuses', value: '' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Approved', value: 'Approved' },
  { label: 'Rejected', value: 'Rejected' },
];

const DEFAULT_DEPARTMENTS = ['Technical', 'Sales', 'HR'];

export const HRLeavesScreen: React.FC<HRLeavesScreenProps> = ({
  initialSection = 'personal',
  initialStatus = '',
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const [activeSection, setActiveSection] = useState<'personal' | 'employees'>(
    initialSection,
  );

  // Personal leave state
  const [myLeaves, setMyLeaves] = useState<LeaveRecord[]>([]);
  const [leaveAllowance, setLeaveAllowance] = useState(12);
  const [remainingPaid, setRemainingPaid] = useState(12);
  const [paidUsed, setPaidUsed] = useState(0);
  const [unpaidUsed, setUnpaidUsed] = useState(0);
  const [fromDMY, setFromDMY] = useState('');
  const [toDMY, setToDMY] = useState('');
  const [leaveType, setLeaveType] = useState<LeaveType>('Other');
  const [halfDay, setHalfDay] = useState(false);
  const [halfDayType, setHalfDayType] = useState<HalfDayType>('first_half');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Edit personal pending leave
  const [editing, setEditing] = useState<LeaveRecord | null>(null);
  const [editFromDMY, setEditFromDMY] = useState('');
  const [editToDMY, setEditToDMY] = useState('');
  const [editType, setEditType] = useState<LeaveType>('Other');
  const [editHalfDay, setEditHalfDay] = useState(false);
  const [editHalfDayType, setEditHalfDayType] =
    useState<HalfDayType>('first_half');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Employee Leaves (HR Approve/Reject)
  const [managedLeaves, setManagedLeaves] = useState<HRManagedLeaveItem[]>([]);
  const [search, setSearch] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus || '');
  const [actionModal, setActionModal] = useState<{
    leave: HRManagedLeaveItem;
    status: 'Approved' | 'Rejected';
    remarks: string;
  } | null>(null);
  const [savingAction, setSavingAction] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setStatusFilter(initialStatus || '');
  }, [initialStatus]);

  const loadAll = useCallback(async () => {
    setLoadError('');
    try {
      const [myRes, empRes] = await Promise.all([
        getHRMyLeavesApi(),
        getHRManagedLeavesApi(),
      ]);
      setMyLeaves(myRes.leaves);
      setLeaveAllowance(myRes.leaveAllowance);
      setRemainingPaid(myRes.remainingPaidLeaves);
      setPaidUsed(myRes.approvedUsedDays);
      setUnpaidUsed(myRes.unpaidUsedDays);
      setManagedLeaves(empRes);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load leave records';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const requestedDays = halfDay
    ? 0.5
    : calcTotalDays(convertDMYToYMD(fromDMY), convertDMYToYMD(toDMY)) || 0;

  const handleApplyPersonal = async () => {
    const fromYMD = convertDMYToYMD(fromDMY);
    const toYMD = halfDay ? fromYMD : convertDMYToYMD(toDMY);
    if (!fromYMD || !toYMD) {
      onShowToast('error', 'Select both start and end dates');
      return;
    }
    if (toYMD < fromYMD) {
      onShowToast('error', 'End date cannot be earlier than start date');
      return;
    }
    if (!reason.trim()) {
      onShowToast('error', 'Provide a brief purpose');
      return;
    }
    setSubmitting(true);
    try {
      await applyHRLeaveApi({
        fromDate: fromYMD,
        toDate: toYMD,
        leaveType,
        reason,
        halfDay,
        halfDayType: halfDay ? halfDayType : null,
      });
      setFromDMY('');
      setToDMY('');
      setLeaveType('Other');
      setHalfDay(false);
      setHalfDayType('first_half');
      setReason('');
      await loadAll();
      onShowToast('success', 'Leave application submitted');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Submission failed',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openEditPersonal = (leave: LeaveRecord) => {
    setEditing(leave);
    setEditFromDMY(formatDMY(leave.fromDate));
    setEditToDMY(formatDMY(leave.toDate));
    setEditType(leave.leaveType || 'Other');
    setEditHalfDay(Boolean(leave.halfDay));
    setEditHalfDayType(leave.halfDayType || 'first_half');
    setEditReason(leave.reason || '');
  };

  const saveEditPersonal = async () => {
    if (!editing) return;
    const fromYMD = convertDMYToYMD(editFromDMY);
    const toYMD = editHalfDay ? fromYMD : convertDMYToYMD(editToDMY);
    if (!fromYMD || !toYMD || !editReason.trim()) {
      onShowToast('error', 'Please fill in all fields');
      return;
    }
    setSavingEdit(true);
    try {
      await updateHRMyLeaveApi(editing._id, {
        fromDate: fromYMD,
        toDate: toYMD,
        leaveType: editType,
        reason: editReason,
        halfDay: editHalfDay,
        halfDayType: editHalfDay ? editHalfDayType : null,
      });
      setEditing(null);
      await loadAll();
      onShowToast('success', 'Application updated');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Update failed',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const submitDecision = async () => {
    if (!actionModal || savingAction) return;
    setSavingAction(true);
    try {
      await updateHRManagedLeaveStatusApi(
        actionModal.leave._id,
        actionModal.status,
        actionModal.remarks,
      );
      setActionModal(null);
      await loadAll();
      onShowToast('success', `Leave ${actionModal.status.toLowerCase()}`);
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Action failed',
      );
    } finally {
      setSavingAction(false);
    }
  };

  const employeeOptions: SelectOption<string>[] = [
    { label: 'All employees', value: '' },
    ...Array.from(
      new Map(managedLeaves.map(l => [l.user._id, l.user.name])).entries(),
    )
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => ({ label, value })),
  ];

  const deptOptions: SelectOption<string>[] = [
    { label: 'All departments', value: '' },
    ...Array.from(
      new Set([
        ...DEFAULT_DEPARTMENTS,
        ...managedLeaves.map(l => l.user.department).filter(Boolean),
      ]),
    )
      .sort()
      .map(d => ({ label: d, value: d })),
  ];

  const filteredManaged = managedLeaves.filter(leave => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [
        leave.user.name,
        leave.user.position,
        leave.user.department,
        leave.leaveType,
        leave.reason,
        leave.approvalRemarks,
      ].some(val => String(val || '').toLowerCase().includes(q));
    return (
      matchesSearch &&
      (!employeeFilter || leave.user._id === employeeFilter) &&
      (!deptFilter || leave.user.department === deptFilter) &&
      (!typeFilter || (leave.leaveType || 'Other') === typeFilter) &&
      (!statusFilter || leave.status === statusFilter)
    );
  });

  const getBadgeTheme = (status: string) => {
    if (status === 'Approved') {
      return { bg: '#ECFDF5', border: '#A7F3D0', text: '#15803D' };
    }
    if (status === 'Pending') {
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' };
    }
    return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };
  };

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
            loadAll();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Section Tabs: Personal vs Employee Leaves */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          onPress={() => setActiveSection('personal')}
          testID="hr-leave-tab-personal"
          style={[
            styles.segmentBtn,
            activeSection === 'personal' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentLabel,
              activeSection === 'personal' && styles.segmentLabelActive,
            ]}
          >
            My Leave
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveSection('employees')}
          testID="hr-leave-tab-employees"
          style={[
            styles.segmentBtn,
            activeSection === 'employees' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentLabel,
              activeSection === 'employees' && styles.segmentLabelActive,
            ]}
          >
            Employee Leaves
          </Text>
        </TouchableOpacity>
      </View>

      {activeSection === 'personal' ? (
        <>
          <View style={styles.statsGrid}>
            {[
              { label: 'Annual Allowance', val: leaveAllowance },
              { label: 'Utilized Days', val: paidUsed },
              { label: 'Remaining Balance', val: remainingPaid },
              { label: 'Unpaid Days', val: unpaidUsed },
            ].map(stat => (
              <View key={stat.label} style={styles.statCard}>
                <View style={styles.statIcon}>
                  {stat.label === 'Unpaid Days' ? (
                    <AlertTriangleIcon size={15} color={colors.primary} />
                  ) : (
                    <CalendarIcon size={15} color={colors.primary} />
                  )}
                </View>
                <Text style={styles.statVal}>{stat.val}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <PlusIcon size={16} color={colors.primary} />
              <Text style={styles.cardTitle}>Apply Leave</Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
              <SelectModal
                value={leaveType}
                options={LEAVE_TYPE_OPTIONS}
                onChange={setLeaveType}
                title="Leave Type"
              />
            </View>

            <View style={styles.rowGap}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>START DATE</Text>
                <DatePickerModal
                  value={fromDMY}
                  onChange={dmy => {
                    setFromDMY(dmy);
                    if (halfDay) setToDMY(dmy);
                  }}
                  placeholder="DD/MM/YYYY"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>END DATE</Text>
                <DatePickerModal
                  value={halfDay ? fromDMY : toDMY}
                  onChange={setToDMY}
                  disabled={halfDay}
                  placeholder="DD/MM/YYYY"
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                const next = !halfDay;
                setHalfDay(next);
                if (next) setToDMY(fromDMY);
              }}
              style={styles.checkboxRow}
            >
              <View
                style={[styles.checkbox, halfDay && styles.checkboxChecked]}
              >
                {halfDay && <Text style={styles.checkGlyph}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>Apply for Half Day</Text>
            </TouchableOpacity>

            {halfDay && (
              <View style={styles.radioRow}>
                {(
                  [
                    { label: 'First Half', value: 'first_half' },
                    { label: 'Second Half', value: 'second_half' },
                  ] as const
                ).map(opt => {
                  const selected = halfDayType === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setHalfDayType(opt.value)}
                      style={styles.radioItem}
                    >
                      <View
                        style={[
                          styles.radioOuter,
                          selected && styles.radioOuterActive,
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

            <View style={styles.durationBar}>
              <View style={styles.durationLeft}>
                <InfoIcon size={14} color={colors.textSecondary} />
                <Text style={styles.durationLabel}>TOTAL DURATION</Text>
              </View>
              <Text style={styles.durationVal}>{requestedDays} Days</Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>PURPOSE</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Reason for leave..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                testID="hr-leave-reason-input"
                style={styles.textArea}
              />
            </View>

            <TouchableOpacity
              onPress={handleApplyPersonal}
              disabled={submitting}
              testID="hr-leave-submit-btn"
              style={styles.submitBtn}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? 'Submitting...' : 'Submit Application'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeaderBetween}>
              <View style={styles.cardHeader}>
                <HistoryIcon size={16} color={colors.primary} />
                <Text style={styles.cardTitle}>My Leave History</Text>
              </View>
              <Text style={styles.countTag}>{myLeaves.length}</Text>
            </View>
            {loading ? (
              <Text style={styles.emptyText}>Loading leave history...</Text>
            ) : loadError ? (
              <View style={styles.retryBox}>
                <Text style={styles.emptyText}>{loadError}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setLoading(true);
                    loadAll();
                  }}
                  style={styles.saveBtn}
                >
                  <Text style={styles.saveBtnText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : myLeaves.length === 0 ? (
              <Text style={styles.emptyText}>No leave applications found</Text>
            ) : (
              myLeaves.map((leave, idx) => {
                const badge = getBadgeTheme(leave.status);
                return (
                  <View
                    key={leave._id}
                    style={[styles.historyRow, idx > 0 && styles.borderTop]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.historyDates}>
                        {formatDMY(leave.fromDate)} → {formatDMY(leave.toDate)}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: badge.bg,
                            borderColor: badge.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: badge.text },
                          ]}
                        >
                          {leave.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.historyReason}>{leave.reason}</Text>
                    <View style={styles.rowBetween}>
                      <Text style={styles.metaText}>
                        {leave.leaveType} • {leave.totalDays} day(s)
                        {leave.halfDay ? ' (Half day)' : ''}
                      </Text>
                      {leave.status === 'Pending' && (
                        <TouchableOpacity
                          onPress={() => openEditPersonal(leave)}
                          testID={`hr-edit-my-leave-${leave._id}`}
                          style={styles.editBtn}
                        >
                          <PencilIcon size={12} color={colors.primary} />
                          <Text style={styles.editBtnText}>Edit</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </>
      ) : (
        <>
          {/* Employee Leave Management (HR Approve / Reject) */}
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Employee Leave Management</Text>
              <Text style={styles.countTag}>
                {filteredManaged.length} applications
              </Text>
            </View>

            <View style={styles.searchBox}>
              <SearchIcon size={15} color={colors.textMuted} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search applications..."
                placeholderTextColor={colors.textMuted}
                testID="hr-emp-leave-search"
                style={styles.searchInput}
              />
            </View>

            <View style={styles.rowGap}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>EMPLOYEE</Text>
                <SelectModal
                  value={employeeFilter}
                  options={employeeOptions}
                  onChange={setEmployeeFilter}
                  title="Filter by Employee"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>DEPARTMENT</Text>
                <SelectModal
                  value={deptFilter}
                  options={deptOptions}
                  onChange={setDeptFilter}
                  title="Filter by Department"
                />
              </View>
            </View>

            <View style={styles.rowGap}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
                <SelectModal
                  value={typeFilter}
                  options={FILTER_LEAVE_TYPE_OPTIONS}
                  onChange={setTypeFilter}
                  title="Filter by Leave Type"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>STATUS</Text>
                <SelectModal
                  value={statusFilter}
                  options={STATUS_FILTER_OPTIONS}
                  onChange={setStatusFilter}
                  title="Filter by Status"
                />
              </View>
            </View>

            {statusFilter ? (
              <TouchableOpacity
                onPress={() => {
                  setStatusFilter('');
                  onClearFilter?.();
                }}
                testID="hr-emp-leave-clear-filter"
                style={styles.clearBtn}
              >
                <Text style={styles.clearBtnText}>Clear filter</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {loading ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>
                Loading leave applications...
              </Text>
            </View>
          ) : filteredManaged.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>
                No matching leave applications found.
              </Text>
            </View>
          ) : (
            filteredManaged.map(leave => {
              const badge = getBadgeTheme(leave.status);
              return (
                <View
                  key={leave._id}
                  testID={`hr-managed-leave-card-${leave._id}`}
                  style={styles.card}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.empCol}>
                      <Text style={styles.empName}>{leave.user.name}</Text>
                      <Text style={styles.metaText}>
                        {formatRoleLabel(leave.user.role)} •{' '}
                        {leave.user.department}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: badge.bg, borderColor: badge.border },
                      ]}
                    >
                      <Text
                        style={[styles.statusBadgeText, { color: badge.text }]}
                      >
                        {leave.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.detailsStrip}>
                    <Text style={styles.detailText}>
                      {leave.leaveType} • {leave.totalDays} day(s)
                    </Text>
                    <Text style={styles.detailText}>
                      {formatDMY(leave.fromDate)} → {formatDMY(leave.toDate)}
                    </Text>
                  </View>

                  <Text style={styles.historyReason}>{leave.reason}</Text>

                  {leave.approvalRemarks ? (
                    <Text style={styles.remarksText}>
                      Remarks: {leave.approvalRemarks}
                    </Text>
                  ) : null}

                  {leave.status === 'Pending' && (
                    <View style={styles.decisionRow}>
                      <TouchableOpacity
                        onPress={() =>
                          setActionModal({
                            leave,
                            status: 'Approved',
                            remarks: '',
                          })
                        }
                        testID={`hr-approve-leave-${leave._id}`}
                        style={styles.approveBtn}
                      >
                        <Text style={styles.approveBtnText}>Approve</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() =>
                          setActionModal({
                            leave,
                            status: 'Rejected',
                            remarks: '',
                          })
                        }
                        testID={`hr-reject-leave-${leave._id}`}
                        style={styles.rejectBtn}
                      >
                        <Text style={styles.rejectBtnText}>Reject</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </>
      )}

      {/* Edit Personal Pending Leave Modal */}
      <Modal
        visible={Boolean(editing)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditing(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Leave Application</Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
              <SelectModal
                value={editType}
                options={LEAVE_TYPE_OPTIONS}
                onChange={setEditType}
                title="Leave Type"
              />
            </View>

            <View style={styles.rowGap}>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>START DATE</Text>
                <DatePickerModal
                  value={editFromDMY}
                  onChange={dmy => {
                    setEditFromDMY(dmy);
                    if (editHalfDay) setEditToDMY(dmy);
                  }}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.fieldLabel}>END DATE</Text>
                <DatePickerModal
                  value={editHalfDay ? editFromDMY : editToDMY}
                  onChange={setEditToDMY}
                  disabled={editHalfDay}
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                const next = !editHalfDay;
                setEditHalfDay(next);
                if (next) setEditToDMY(editFromDMY);
              }}
              style={styles.checkboxRow}
            >
              <View
                style={[styles.checkbox, editHalfDay && styles.checkboxChecked]}
              >
                {editHalfDay && <Text style={styles.checkGlyph}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>Apply for Half Day</Text>
            </TouchableOpacity>

            <TextInput
              value={editReason}
              onChangeText={setEditReason}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={styles.textArea}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditing(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveEditPersonal}
                disabled={savingEdit}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Approve / Reject Confirmation Modal */}
      <Modal
        visible={Boolean(actionModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {actionModal?.status === 'Approved'
                ? 'Approve Leave Request'
                : 'Reject Leave Request'}
            </Text>
            <Text style={styles.metaText}>
              {actionModal?.leave.user.name} • {actionModal?.leave.totalDays}{' '}
              day(s)
            </Text>
            <TextInput
              value={actionModal?.remarks || ''}
              onChangeText={text =>
                setActionModal(prev => (prev ? { ...prev, remarks: text } : null))
              }
              placeholder="Optional remarks..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              testID="hr-leave-decision-remarks"
              style={styles.textArea}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setActionModal(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitDecision}
                disabled={savingAction}
                testID="hr-leave-decision-confirm"
                style={
                  actionModal?.status === 'Rejected'
                    ? styles.rejectModalBtn
                    : styles.saveBtn
                }
              >
                <Text style={styles.saveBtnText}>
                  {savingAction
                    ? 'Saving...'
                    : actionModal?.status === 'Approved'
                      ? 'Confirm Approve'
                      : 'Confirm Reject'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 26, gap: 13 },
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
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 4,
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statVal: { fontSize: 20, fontWeight: '900', color: colors.textPrimary },
  statLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800', color: colors.textPrimary },
  countTag: { fontSize: 11, fontWeight: '800', color: colors.textMuted },
  fieldGroup: { gap: 4 },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  rowGap: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 4 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: colors.primary },
  checkGlyph: { fontSize: 12, fontWeight: '900', color: '#FFFFFF' },
  checkboxLabel: { fontSize: 13, fontWeight: '700', color: colors.textPrimary },
  radioRow: { flexDirection: 'row', gap: 18 },
  radioItem: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  radioOuter: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.8,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: colors.primary },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  radioText: { fontSize: 12.5, fontWeight: '700', color: colors.textPrimary },
  durationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  durationLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  durationLabel: { fontSize: 11, fontWeight: '800', color: colors.textSecondary },
  durationVal: { fontSize: 14, fontWeight: '900', color: colors.primary },
  textArea: {
    minHeight: 72,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: colors.textPrimary,
  },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  emptyText: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 14,
  },
  historyRow: { paddingVertical: 8, gap: 5 },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.border },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyDates: { fontSize: 13, fontWeight: '800', color: colors.primary },
  historyReason: { fontSize: 12.5, color: colors.textPrimary, lineHeight: 18 },
  remarksText: { fontSize: 11.5, fontStyle: 'italic', color: colors.textSecondary },
  metaText: { fontSize: 11.5, fontWeight: '600', color: colors.textSecondary },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeText: { fontSize: 10.5, fontWeight: '800', textTransform: 'uppercase' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
  },
  editBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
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
  clearBtn: { alignSelf: 'flex-end' },
  clearBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  empCol: { flex: 1, gap: 2 },
  empName: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  detailsStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  detailText: { fontSize: 11.5, fontWeight: '700', color: colors.textPrimary },
  decisionRow: { flexDirection: 'row', gap: 9, marginTop: 2 },
  approveBtn: {
    flex: 1,
    backgroundColor: '#15803D',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  approveBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  rejectBtn: {
    flex: 1,
    backgroundColor: colors.dangerText,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  rejectBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 11,
  },
  modalTitle: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: colors.textSecondary },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  rejectModalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.dangerText,
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  retryBox: { alignItems: 'center', gap: 10, paddingVertical: 10 },
}));
