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
  FileTextIcon,
  HistoryIcon,
  InfoIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  applyLeaderLeaveApi,
  getLeaderMyLeavesApi,
  getLeaderTeamLeavesApi,
  updateLeaderMyLeaveApi,
} from '../../services/api/leaderApi';
import {
  HalfDayType,
  LEAVE_TYPES,
  LeaveRecord,
} from '../../services/mockEmployeeService';
import {
  TeamLeaveItem,
  TeamLeavePeriodFilter,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import {
  calcTotalDays,
  convertDMYToYMD,
  formatDMY,
  formatFullHeaderDate,
  getISTDate,
  getTodayISTKey,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderLeavesScreenProps {
  initialSection?: 'personal' | 'team';
  initialPeriod?: TeamLeavePeriodFilter;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const DEFAULT_DEPARTMENTS = ['Technical', 'Sales', 'HR'];

const PERIOD_OPTIONS: SelectOption<TeamLeavePeriodFilter>[] = [
  { label: 'Currently on leave', value: 'current' },
  { label: 'Upcoming approved leave', value: 'upcoming' },
  { label: 'All approved leaves', value: 'approved' },
  { label: 'All leave requests', value: 'all' },
];

const STATUS_OPTIONS: SelectOption<string>[] = [
  { label: 'All statuses', value: 'All' },
  { label: 'Pending', value: 'Pending' },
  { label: 'Approved', value: 'Approved' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Cancelled', value: 'Cancelled' },
];

const calcApprovedDaysThisYear = (leaves: LeaveRecord[]) => {
  const year = getISTDate().getFullYear();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  let total = 0;
  leaves.forEach(l => {
    if (l.status !== 'Approved') return;
    if (l.fromDate > yearEnd || l.toDate < yearStart) return;
    const from = l.fromDate < yearStart ? yearStart : l.fromDate;
    const to = l.toDate > yearEnd ? yearEnd : l.toDate;
    if (from <= to) {
      total += l.halfDay ? 0.5 : calcTotalDays(from, to);
    }
  });
  return total;
};

export const LeaderLeavesScreen: React.FC<LeaderLeavesScreenProps> = ({
  initialSection,
  initialPeriod,
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const istNow = getISTDate();
  const [activeSection, setActiveSection] = useState<'personal' | 'team'>(
    initialSection || 'personal',
  );

  // My Leave state
  const [leaves, setLeaves] = useState<LeaveRecord[]>([]);
  const [leaveAllowance, setLeaveAllowance] = useState(12);
  const [remainingPaid, setRemainingPaid] = useState(12);
  const [approvedUsedDays, setApprovedUsedDays] = useState<number | null>(null);
  const [unpaidUsedDays, setUnpaidUsedDays] = useState<number | null>(null);
  const [form, setForm] = useState<{
    fromDate: string;
    toDate: string;
    reason: string;
    halfDay: boolean;
    halfDayType: HalfDayType;
  }>({
    fromDate: '',
    toDate: '',
    reason: '',
    halfDay: false,
    halfDayType: 'first_half',
  });
  const [submitting, setSubmitting] = useState(false);

  // Edit Pending Leave modal
  const [editing, setEditing] = useState<LeaveRecord | null>(null);
  const [editForm, setEditForm] = useState<{
    id: string;
    fromDate: string;
    toDate: string;
    reason: string;
    halfDay: boolean;
    halfDayType: HalfDayType;
  }>({
    id: '',
    fromDate: '',
    toDate: '',
    reason: '',
    halfDay: false,
    halfDayType: 'first_half',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Exceeded allowance confirmation modal
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    message: string;
    onConfirm: (() => void) | null;
  }>({ visible: false, message: '', onConfirm: null });

  // Team Leave (read-only) state
  const [teamLeaves, setTeamLeaves] = useState<TeamLeaveItem[]>([]);
  const [teamSearch, setTeamSearch] = useState('');
  const [teamPeriod, setTeamPeriod] = useState<TeamLeavePeriodFilter>(
    initialPeriod || 'current',
  );
  const [teamDept, setTeamDept] = useState('All');
  const [teamLeaveType, setTeamLeaveType] = useState('All');
  const [teamStatus, setTeamStatus] = useState('All');
  const [teamDateFromDMY, setTeamDateFromDMY] = useState('');
  const [teamDateToDMY, setTeamDateToDMY] = useState('');

  const [loading, setLoading] = useState(true);
  const [teamLoading, setTeamLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (initialSection) {
      setActiveSection(initialSection);
    }
    if (initialPeriod) {
      setTeamPeriod(initialPeriod);
    }
  }, [initialSection, initialPeriod]);

  const loadMyLeaves = useCallback(async () => {
    setLoadError('');
    try {
      const res = await getLeaderMyLeavesApi();
      setLeaves(res.leaves);
      setLeaveAllowance(res.leaveAllowance);
      setRemainingPaid(res.remainingPaidLeaves);
      setApprovedUsedDays(res.approvedUsedDays);
      setUnpaidUsedDays(res.unpaidUsedDays);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load leave history';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  const loadTeamLeaves = useCallback(async () => {
    setTeamLoading(true);
    try {
      const list = await getLeaderTeamLeavesApi();
      setTeamLeaves(list);
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load team leaves',
      );
    } finally {
      setTeamLoading(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadMyLeaves();
    loadTeamLeaves();
  }, [loadMyLeaves, loadTeamLeaves]);

  const requestedDays = form.halfDay
    ? 0.5
    : calcTotalDays(convertDMYToYMD(form.fromDate), convertDMYToYMD(form.toDate)) || 0;

  const submitLeaveApplication = async (
    fromYMD: string,
    toYMD: string,
    reasonText: string,
    halfDay: boolean,
    halfDayType: HalfDayType,
  ) => {
    setSubmitting(true);
    try {
      await applyLeaderLeaveApi({
        fromDate: fromYMD,
        toDate: toYMD,
        reason: reasonText,
        halfDay,
        halfDayType: halfDay ? halfDayType : null,
      });
      setForm({
        fromDate: '',
        toDate: '',
        reason: '',
        halfDay: false,
        halfDayType: 'first_half',
      });
      await loadMyLeaves();
      onShowToast('success', 'Leave application submitted successfully.');
    } catch (e) {
      onShowToast(
        'error',
        e instanceof Error ? e.message : 'Failed to submit application',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyPress = () => {
    const fromYMD = convertDMYToYMD(form.fromDate);
    const toYMD = form.halfDay ? fromYMD : convertDMYToYMD(form.toDate);
    if (!fromYMD || !toYMD) {
      onShowToast('error', 'Select both start and end dates');
      return;
    }
    if (toYMD < fromYMD) {
      onShowToast('error', 'End date cannot be earlier than start date');
      return;
    }
    if (!form.reason.trim()) {
      onShowToast('error', 'Provide a brief purpose');
      return;
    }

    if (remainingPaid < requestedDays) {
      setConfirmModal({
        visible: true,
        message: `Requested: ${requestedDays} days\nAvailable: ${remainingPaid} paid days\n\n${
          requestedDays - remainingPaid
        } days will be UNPAID.`,
        onConfirm: () => {
          setConfirmModal({ visible: false, message: '', onConfirm: null });
          submitLeaveApplication(
            fromYMD,
            toYMD,
            form.reason,
            form.halfDay,
            form.halfDayType,
          );
        },
      });
      return;
    }

    submitLeaveApplication(
      fromYMD,
      toYMD,
      form.reason,
      form.halfDay,
      form.halfDayType,
    );
  };

  const openEditModal = (leave: LeaveRecord) => {
    setEditing(leave);
    setEditForm({
      id: leave._id,
      fromDate: formatDMY(leave.fromDate),
      toDate: formatDMY(leave.toDate),
      reason: leave.reason || '',
      halfDay: Boolean(leave.halfDay),
      halfDayType: leave.halfDayType || 'first_half',
    });
  };

  const saveEditedLeave = async () => {
    const fromYMD = convertDMYToYMD(editForm.fromDate);
    const toYMD = editForm.halfDay ? fromYMD : convertDMYToYMD(editForm.toDate);
    if (!fromYMD || !toYMD || !editForm.reason.trim()) {
      onShowToast('error', 'Please fill in all fields');
      return;
    }
    setSavingEdit(true);
    try {
      await updateLeaderMyLeaveApi(editForm.id, {
        fromDate: fromYMD,
        toDate: toYMD,
        reason: editForm.reason,
      });
      await loadMyLeaves();
      setEditing(null);
      onShowToast('success', 'Leave application updated.');
    } catch (e) {
      onShowToast(
        'error',
        e instanceof Error ? e.message : 'Unable to update application',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const approvedUsed = approvedUsedDays ?? calcApprovedDaysThisYear(leaves);
  const paidUsed = Math.min(approvedUsed, leaveAllowance);
  const unpaidUsed = unpaidUsedDays ?? Math.max(0, approvedUsed - leaveAllowance);

  const todayKey = getTodayISTKey();
  const teamDepartments = Array.from(
    new Set([
      ...DEFAULT_DEPARTMENTS,
      ...teamLeaves.map(l => l.employee.department).filter(Boolean),
    ]),
  ).sort();
  const deptOptions: SelectOption<string>[] = [
    { label: 'All departments', value: 'All' },
    ...teamDepartments.map(d => ({ label: d, value: d })),
  ];

  const teamTypes = Array.from(
    new Set([...LEAVE_TYPES, ...teamLeaves.map(l => l.leaveType).filter(Boolean)]),
  ).sort();
  const leaveTypeOptions: SelectOption<string>[] = [
    { label: 'All leave types', value: 'All' },
    ...teamTypes.map(t => ({ label: t, value: t })),
  ];

  const fromFilterYMD = convertDMYToYMD(teamDateFromDMY);
  const toFilterYMD = convertDMYToYMD(teamDateToDMY);

  const filteredTeamLeaves = teamLeaves.filter(leave => {
    const emp = leave.employee;
    const q = teamSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      [
        emp.name,
        emp.employeeId,
        emp.department,
        emp.position,
        leave.leaveType,
        leave.reason,
      ].some(val => String(val || '').toLowerCase().includes(q));

    const fromDate = String(leave.fromDate || '').slice(0, 10);
    const toDate = String(leave.toDate || '').slice(0, 10);
    const isApproved = leave.status === 'Approved';

    const matchesPeriod =
      teamPeriod === 'current'
        ? isApproved && fromDate <= todayKey && toDate >= todayKey
        : teamPeriod === 'upcoming'
          ? isApproved && fromDate > todayKey
          : teamPeriod === 'approved'
            ? isApproved
            : true;

    const matchesDates =
      (!fromFilterYMD || toDate >= fromFilterYMD) &&
      (!toFilterYMD || fromDate <= toFilterYMD);
    const matchesDept = teamDept === 'All' || emp.department === teamDept;
    const matchesType =
      teamLeaveType === 'All' || leave.leaveType === teamLeaveType;
    const matchesStatus = teamStatus === 'All' || leave.status === teamStatus;

    return (
      matchesSearch &&
      matchesPeriod &&
      matchesDates &&
      matchesDept &&
      matchesType &&
      matchesStatus
    );
  });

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
            loadMyLeaves();
            loadTeamLeaves();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Page Header */}
      <View style={styles.headerBlock}>
        <View style={styles.headerIconBox}>
          <FileTextIcon size={24} color={colors.primary} />
        </View>
        <View style={styles.headerTextWrap}>
          <Text style={styles.pageTitle}>Leave Management</Text>
          <View style={styles.datePill}>
            <CalendarIcon size={13} color={colors.primary} />
            <Text style={styles.datePillText}>{formatFullHeaderDate(istNow)}</Text>
          </View>
        </View>
      </View>

      {/* Two Section Switcher matching Leave.jsx */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setActiveSection('personal')}
          testID="leader-leave-tab-personal"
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
            My Leave Applications
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setActiveSection('team')}
          testID="leader-leave-tab-team"
          style={[
            styles.segmentBtn,
            activeSection === 'team' && styles.segmentBtnActive,
          ]}
        >
          <Text
            style={[
              styles.segmentLabel,
              activeSection === 'team' && styles.segmentLabelActive,
            ]}
          >
            Employee Leave
          </Text>
        </TouchableOpacity>
      </View>

      {activeSection === 'personal' ? (
        <>
          {/* 4 Allowance Stat Cards */}
          <View style={styles.statsGrid}>
            {[
              {
                label: 'Annual Allowance',
                val: leaveAllowance,
                desc: 'Total paid days per year',
              },
              {
                label: 'Utilized Days',
                val: paidUsed,
                desc: 'Approved paid leave',
              },
              {
                label: 'Remaining Balance',
                val: remainingPaid,
                desc: 'Paid days available',
              },
              {
                label: 'Unpaid Days',
                val: unpaidUsed,
                desc: 'Exceeded allowance',
              },
            ].map(stat => (
              <View key={stat.label} style={styles.statCard}>
                <View style={styles.statWave} />
                <View style={styles.statTopRow}>
                  <View style={styles.statIconBox}>
                    {stat.label === 'Unpaid Days' ? (
                      <AlertTriangleIcon size={16} color={colors.primary} />
                    ) : (
                      <CalendarIcon size={16} color={colors.primary} />
                    )}
                  </View>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </View>
                <Text style={styles.statVal}>{stat.val}</Text>
                <Text style={styles.statDesc}>{stat.desc}</Text>
              </View>
            ))}
          </View>

          {/* Apply Leave Form */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardIconBox}>
                <PlusIcon size={16} color={colors.primary} />
              </View>
              <Text style={styles.cardTitle}>Apply Leave</Text>
            </View>

            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>START DATE</Text>
                <DatePickerModal
                  value={form.fromDate}
                  onChange={dmy =>
                    setForm(prev => ({
                      ...prev,
                      fromDate: dmy,
                      toDate: prev.halfDay ? dmy : prev.toDate,
                    }))
                  }
                  placeholder="DD/MM/YYYY"
                />
              </View>
              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>END DATE</Text>
                <DatePickerModal
                  value={form.halfDay ? form.fromDate : form.toDate}
                  onChange={dmy => setForm(prev => ({ ...prev, toDate: dmy }))}
                  disabled={form.halfDay}
                  placeholder="DD/MM/YYYY"
                />
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                setForm(prev => ({
                  ...prev,
                  halfDay: !prev.halfDay,
                  toDate: !prev.halfDay ? prev.fromDate : prev.toDate,
                }))
              }
              testID="leader-leave-halfday-toggle"
              style={styles.checkboxRow}
            >
              <View
                style={[styles.checkbox, form.halfDay && styles.checkboxChecked]}
              >
                {form.halfDay && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>Apply for Half Day</Text>
            </TouchableOpacity>

            {form.halfDay && (
              <View style={styles.radioRow}>
                {(
                  [
                    { label: 'First Half', value: 'first_half' },
                    { label: 'Second Half', value: 'second_half' },
                  ] as const
                ).map(opt => {
                  const selected = form.halfDayType === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() =>
                        setForm(prev => ({ ...prev, halfDayType: opt.value }))
                      }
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

            <View style={styles.durationBanner}>
              <View style={styles.durationLeft}>
                <InfoIcon size={14} color={colors.textSecondary} />
                <Text style={styles.durationLabel}>TOTAL DURATION</Text>
              </View>
              <Text style={styles.durationValue}>
                {requestedDays} <Text style={styles.durationUnit}>DAYS</Text>
              </Text>
            </View>

            <View style={styles.reasonGroup}>
              <Text style={styles.fieldLabel}>PURPOSE OF LEAVE</Text>
              <TextInput
                value={form.reason}
                onChangeText={val => setForm(prev => ({ ...prev, reason: val }))}
                placeholder="Tell us why you need this time..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                testID="leader-leave-reason-input"
                style={styles.reasonInput}
              />
            </View>

            <View style={styles.formActionRow}>
              <TouchableOpacity
                onPress={handleApplyPress}
                disabled={submitting}
                activeOpacity={0.85}
                testID="leader-leave-submit-btn"
                style={[styles.submitBtn, submitting && styles.btnDisabled]}
              >
                <Text style={styles.submitBtnText}>
                  {submitting ? 'SUBMITTING...' : 'SUBMIT APPLICATION'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  setForm({
                    fromDate: '',
                    toDate: '',
                    reason: '',
                    halfDay: false,
                    halfDayType: 'first_half',
                  })
                }
                style={styles.resetBtn}
              >
                <Text style={styles.resetBtnText}>RESET</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* My Leave History */}
          <View style={styles.card}>
            <View style={styles.cardHeaderBetween}>
              <View style={styles.cardHeader}>
                <View style={styles.cardIconBox}>
                  <HistoryIcon size={16} color={colors.primary} />
                </View>
                <Text style={styles.cardTitle}>My Leave History</Text>
              </View>
              <Text style={styles.countTag}>{leaves.length} Applications</Text>
            </View>

            {loading ? (
              <Text style={styles.emptyText}>Loading leave applications...</Text>
            ) : loadError ? (
              <View style={styles.retryBox}>
                <Text style={styles.emptyText}>{loadError}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setLoading(true);
                    loadMyLeaves();
                  }}
                  style={styles.modalSaveBtn}
                >
                  <Text style={styles.modalSaveText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : leaves.length === 0 ? (
              <Text style={styles.emptyText}>No leave applications found</Text>
            ) : (
              leaves.map((l, idx) => {
                const statusBadgeStyle =
                  l.status === 'Approved'
                    ? styles.badgeApproved
                    : l.status === 'Pending'
                      ? styles.badgePending
                      : styles.badgeRejected;
                const statusTextStyle =
                  l.status === 'Approved'
                    ? styles.badgeApprovedText
                    : l.status === 'Pending'
                      ? styles.badgePendingText
                      : styles.badgeRejectedText;

                return (
                  <View
                    key={l._id}
                    style={[styles.historyRow, idx > 0 && styles.historyBorder]}
                  >
                    <View style={styles.historyTop}>
                      <Text style={styles.historyDateRange}>
                        {formatDMY(l.fromDate)} → {formatDMY(l.toDate)}
                      </Text>
                      <View style={[styles.statusBadge, statusBadgeStyle]}>
                        <Text style={[styles.statusBadgeText, statusTextStyle]}>
                          {l.status}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.historyReason}>{l.reason}</Text>

                    <View style={styles.historyBottom}>
                      <View style={styles.historyMetaPills}>
                        <Text style={styles.daysText}>
                          {l.totalDays} {l.totalDays === 1 ? 'Day' : 'Days'} Requested
                        </Text>
                        {l.halfDay && (
                          <View style={styles.halfDayChip}>
                            <Text style={styles.halfDayChipText}>
                              {l.halfDayType === 'first_half'
                                ? 'First Half'
                                : 'Second Half'}
                            </Text>
                          </View>
                        )}
                      </View>

                      {l.status === 'Pending' && (
                        <TouchableOpacity
                          onPress={() => openEditModal(l)}
                          testID={`leader-edit-leave-${l._id}`}
                          style={styles.editBtn}
                        >
                          <PencilIcon size={13} color={colors.primary} />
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
          {/* Employee Leave (Read-Only) */}
          <View style={styles.card}>
            <View style={styles.searchBox}>
              <SearchIcon size={16} color={colors.textMuted} />
              <TextInput
                value={teamSearch}
                onChangeText={setTeamSearch}
                placeholder="Search employee name, ID, role, reason..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                testID="leader-team-leave-search"
              />
            </View>

            <View style={styles.filterGridRow}>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>PERIOD</Text>
                <SelectModal
                  value={teamPeriod}
                  options={PERIOD_OPTIONS}
                  onChange={setTeamPeriod}
                  title="Leave Period"
                />
              </View>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>DEPARTMENT</Text>
                <SelectModal
                  value={teamDept}
                  options={deptOptions}
                  onChange={setTeamDept}
                  title="Department"
                />
              </View>
            </View>

            <View style={styles.filterGridRow}>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>LEAVE TYPE</Text>
                <SelectModal
                  value={teamLeaveType}
                  options={leaveTypeOptions}
                  onChange={setTeamLeaveType}
                  title="Leave Type"
                />
              </View>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>STATUS</Text>
                <SelectModal
                  value={teamStatus}
                  options={STATUS_OPTIONS}
                  onChange={nextStatus => {
                    setTeamStatus(nextStatus);
                    if (nextStatus !== 'All') setTeamPeriod('all');
                  }}
                  title="Leave Status"
                />
              </View>
            </View>

            <View style={styles.filterGridRow}>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>FROM DATE</Text>
                <DatePickerModal
                  value={teamDateFromDMY}
                  onChange={setTeamDateFromDMY}
                  placeholder="DD/MM/YYYY"
                  allowClear
                />
              </View>
              <View style={styles.filterCol}>
                <Text style={styles.fieldLabel}>TO DATE</Text>
                <DatePickerModal
                  value={teamDateToDMY}
                  onChange={setTeamDateToDMY}
                  placeholder="DD/MM/YYYY"
                  allowClear
                />
              </View>
            </View>

            {teamPeriod !== 'all' && (
              <TouchableOpacity
                onPress={() => {
                  setTeamPeriod('all');
                  onClearFilter?.();
                }}
                testID="leader-team-leave-clear-filter"
                style={styles.clearFilterBtn}
              >
                <Text style={styles.clearFilterText}>Clear filter</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.readOnlyBanner}>
            <InfoIcon size={14} color={colors.primary} />
            <Text style={styles.readOnlyText}>
              Team leave requests are view-only for Team Leads. Approvals are handled by HR / Admin.
            </Text>
          </View>

          {teamLoading ? (
            <Text style={styles.emptyText}>Loading team leave requests...</Text>
          ) : filteredTeamLeaves.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyText}>
                No team leave requests match the selected filters.
              </Text>
            </View>
          ) : (
            filteredTeamLeaves.map(leave => {
              const statusBadgeStyle =
                leave.status === 'Approved'
                  ? styles.badgeApproved
                  : leave.status === 'Pending'
                    ? styles.badgePending
                    : styles.badgeRejected;
              const statusTextStyle =
                leave.status === 'Approved'
                  ? styles.badgeApprovedText
                  : leave.status === 'Pending'
                    ? styles.badgePendingText
                    : styles.badgeRejectedText;

              return (
                <View
                  key={leave._id}
                  testID={`leader-team-leave-card-${leave._id}`}
                  style={styles.teamLeaveCard}
                >
                  <View style={styles.teamLeaveHeader}>
                    <View style={styles.teamLeaveEmp}>
                      <Text style={styles.teamLeaveName}>{leave.employee.name}</Text>
                      <Text style={styles.teamLeaveMeta}>
                        {leave.employee.employeeId} • {leave.employee.department} •{' '}
                        {leave.employee.position}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, statusBadgeStyle]}>
                      <Text style={[styles.statusBadgeText, statusTextStyle]}>
                        {leave.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.teamLeaveGrid}>
                    <View style={styles.gridPair}>
                      <Text style={styles.gridLabel}>LEAVE TYPE</Text>
                      <Text style={styles.gridValue}>{leave.leaveType}</Text>
                    </View>
                    <View style={styles.gridPair}>
                      <Text style={styles.gridLabel}>DATES</Text>
                      <Text style={styles.gridValue}>
                        {formatDMY(leave.fromDate)} → {formatDMY(leave.toDate)}
                      </Text>
                    </View>
                    <View style={styles.gridPair}>
                      <Text style={styles.gridLabel}>TOTAL DAYS</Text>
                      <Text style={styles.gridValue}>
                        {leave.totalDays} {leave.totalDays === 1 ? 'Day' : 'Days'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.teamLeaveReason}>{leave.reason}</Text>
                </View>
              );
            })
          )}
        </>
      )}

      {/* Edit Pending Leave Modal */}
      <Modal
        visible={Boolean(editing)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditing(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Refine Application</Text>

            <View style={styles.dateRow}>
              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>START DATE</Text>
                <DatePickerModal
                  value={editForm.fromDate}
                  onChange={dmy =>
                    setEditForm(prev => ({
                      ...prev,
                      fromDate: dmy,
                      toDate: prev.halfDay ? dmy : prev.toDate,
                    }))
                  }
                />
              </View>
              <View style={styles.dateCol}>
                <Text style={styles.fieldLabel}>END DATE</Text>
                <DatePickerModal
                  value={editForm.halfDay ? editForm.fromDate : editForm.toDate}
                  onChange={dmy => setEditForm(prev => ({ ...prev, toDate: dmy }))}
                  disabled={editForm.halfDay}
                />
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                setEditForm(prev => ({
                  ...prev,
                  halfDay: !prev.halfDay,
                  toDate: !prev.halfDay ? prev.fromDate : prev.toDate,
                }))
              }
              style={styles.checkboxRow}
            >
              <View
                style={[styles.checkbox, editForm.halfDay && styles.checkboxChecked]}
              >
                {editForm.halfDay && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>Apply for Half Day</Text>
            </TouchableOpacity>

            {editForm.halfDay && (
              <View style={styles.radioRow}>
                {(
                  [
                    { label: 'First Half', value: 'first_half' },
                    { label: 'Second Half', value: 'second_half' },
                  ] as const
                ).map(opt => {
                  const selected = editForm.halfDayType === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() =>
                        setEditForm(prev => ({ ...prev, halfDayType: opt.value }))
                      }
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

            <Text style={styles.fieldLabel}>PURPOSE OF LEAVE</Text>
            <TextInput
              value={editForm.reason}
              onChangeText={val => setEditForm(prev => ({ ...prev, reason: val }))}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              testID="leader-edit-reason-input"
              style={styles.reasonInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditing(null)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveEditedLeave}
                disabled={savingEdit}
                testID="leader-save-edit-btn"
                style={styles.modalSaveBtn}
              >
                <Text style={styles.modalSaveText}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Unpaid Leave Allocation Note Modal */}
      <Modal
        visible={confirmModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setConfirmModal({ visible: false, message: '', onConfirm: null })
        }
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Allocation Note</Text>
            <Text style={styles.modalMessage}>{confirmModal.message}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() =>
                  setConfirmModal({ visible: false, message: '', onConfirm: null })
                }
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => confirmModal.onConfirm?.()}
                testID="leader-confirm-unpaid-btn"
                style={styles.modalSaveBtn}
              >
                <Text style={styles.modalSaveText}>Proceed</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
    paddingBottom: 26,
    gap: 14,
  },
  headerBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    gap: 5,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  datePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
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
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  segmentLabelActive: {
    color: '#FFFFFF',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48.3%',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    overflow: 'hidden',
    position: 'relative',
    gap: 5,
  },
  statWave: {
    position: 'absolute',
    right: -12,
    bottom: -14,
    width: 60,
    height: 40,
    borderTopLeftRadius: 30,
    backgroundColor: 'rgba(26,157,194,0.14)',
  },
  statTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  statVal: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  statDesc: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardIconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  countTag: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  dateCol: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 2,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.6,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
  },
  checkMark: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  checkboxLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  radioRow: {
    flexDirection: 'row',
    gap: 18,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  radioOuter: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 1.8,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  radioText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  durationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  durationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  durationLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  durationValue: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.primary,
  },
  durationUnit: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
  },
  reasonGroup: {
    gap: 5,
  },
  reasonInput: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 74,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  formActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  resetBtn: {
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 16,
  },
  historyRow: {
    paddingVertical: 10,
    gap: 6,
  },
  historyBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyDateRange: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
  },
  historyReason: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  historyBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  historyMetaPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  daysText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  halfDayChip: {
    backgroundColor: '#EFF6FF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  halfDayChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2563EB',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
  },
  editBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primary,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeApproved: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  badgePending: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  badgeRejected: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  badgeApprovedText: {
    color: '#15803D',
  },
  badgePendingText: {
    color: '#B45309',
  },
  badgeRejectedText: {
    color: colors.dangerText,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  filterGridRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterCol: {
    flex: 1,
    gap: 4,
  },
  clearFilterBtn: {
    alignSelf: 'flex-end',
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.infoBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.primary,
  },
  teamLeaveCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 9,
  },
  teamLeaveHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  teamLeaveEmp: {
    flex: 1,
    gap: 2,
  },
  teamLeaveName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  teamLeaveMeta: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  teamLeaveGrid: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  gridPair: {
    flex: 1,
    gap: 2,
  },
  gridLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textMuted,
  },
  gridValue: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  teamLeaveReason: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  modalMessage: {
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  modalCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  modalSaveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  modalSaveText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBox: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
}));
