import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CheckCircleIcon,
  CloseIcon,
  EditIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import {
  approveAdminLeaveApi,
  getAdminLeavesApi,
  getAdminUserLeaveAllowanceApi,
  rejectAdminLeaveApi,
  updateAdminUserLeaveAllowanceApi,
} from '../../services/api/adminApi';
import { AdminLeaveRecord } from '../../services/mockAdminService';
import { colors } from '../../theme/colors';
import { formatDMY, parseDMY, toYMD } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminLeavesScreenProps {
  initialStatus?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getLeavesFn?: () => Promise<AdminLeaveRecord[]>;
  approveLeaveFn?: (leaveId: string, remarks?: string) => Promise<AdminLeaveRecord>;
  rejectLeaveFn?: (leaveId: string, remarks?: string) => Promise<AdminLeaveRecord>;
  getAllowanceFn?: (userId: string) => Promise<number>;
  updateAllowanceFn?: (userId: string, allowance: number) => Promise<number>;
}

export const AdminLeavesScreen: React.FC<AdminLeavesScreenProps> = ({
  initialStatus = '',
  onClearFilter,
  onShowToast,
  getLeavesFn = getAdminLeavesApi,
  approveLeaveFn = approveAdminLeaveApi,
  rejectLeaveFn = rejectAdminLeaveApi,
  getAllowanceFn = getAdminUserLeaveAllowanceApi,
  updateAllowanceFn = updateAdminUserLeaveAllowanceApi,
}) => {
  const styles = getStyles();
  const [leaves, setLeaves] = useState<AdminLeaveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus || 'All');
  const [dateFilter, setDateFilter] = useState('');

  const [detailTarget, setDetailTarget] = useState<AdminLeaveRecord | null>(null);
  const [actionModal, setActionModal] = useState<{
    leave: AdminLeaveRecord;
    type: 'approve' | 'reject';
    remarks: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [allowanceModal, setAllowanceModal] = useState<{
    userId: string;
    userName: string;
    allowance: string;
  } | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatus || 'All');
  }, [initialStatus]);

  const loadLeaves = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const list = await getLeavesFn();
        setLeaves(list);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load leaves';
        setError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getLeavesFn, onShowToast],
  );

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leaves.filter(l => {
      if (q) {
        const match =
          l.userName.toLowerCase().includes(q) ||
          l.department.toLowerCase().includes(q) ||
          l.leaveType.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter !== 'All' && l.status !== statusFilter) return false;
      if (dateFilter && !(l.fromDate <= dateFilter && l.toDate >= dateFilter)) {
        return false;
      }
      return true;
    });
  }, [leaves, search, statusFilter, dateFilter]);

  const dmyValue = (() => {
    if (!dateFilter) return '';
    const dt = new Date(`${dateFilter}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? '' : formatDMY(dt);
  })();

  const hasFilters = Boolean(search.trim() || statusFilter !== 'All' || dateFilter);

  const handleClear = () => {
    setSearch('');
    setStatusFilter('All');
    setDateFilter('');
    onClearFilter?.();
  };

  const handleConfirmAction = async () => {
    if (!actionModal) return;
    setSubmitting(true);
    try {
      if (actionModal.type === 'approve') {
        await approveLeaveFn(actionModal.leave._id, actionModal.remarks);
        onShowToast('success', 'Leave approved successfully!');
      } else {
        await rejectLeaveFn(actionModal.leave._id, actionModal.remarks);
        onShowToast('success', 'Leave rejected successfully!');
      }
      setActionModal(null);
      await loadLeaves(true);
    } catch (err: any) {
      await loadLeaves(true);
      onShowToast('error', err?.message || 'Action failed');
    } finally {
      setSubmitting(false);
    }
  };

  const openAllowanceModal = async (leave: AdminLeaveRecord) => {
    try {
      const current = await getAllowanceFn(leave.userId);
      setAllowanceModal({
        userId: leave.userId,
        userName: leave.userName,
        allowance: String(current),
      });
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to load leave allowance');
    }
  };

  const handleSaveAllowance = async () => {
    if (!allowanceModal) return;
    try {
      const next = await updateAllowanceFn(
        allowanceModal.userId,
        Number(allowanceModal.allowance),
      );
      onShowToast(
        'success',
        `Leave allowance updated to ${next} days for ${allowanceModal.userName}`,
      );
      setAllowanceModal(null);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Invalid allowance value');
    }
  };

  const pendingCount = leaves.filter(l => l.status === 'Pending').length;
  const approvedCount = leaves.filter(l => l.status === 'Approved').length;

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadLeaves(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{leaves.length}</Text>
            <Text style={styles.kpiLabel}>Total</Text>
          </View>
          <View style={[styles.kpiCard, styles.badgeAmber]}>
            <Text style={[styles.kpiVal, styles.textAmber]}>{pendingCount}</Text>
            <Text style={[styles.kpiLabel, styles.textAmber]}>Pending</Text>
          </View>
          <View style={[styles.kpiCard, styles.badgeGreen]}>
            <Text style={[styles.kpiVal, styles.textGreen]}>{approvedCount}</Text>
            <Text style={[styles.kpiLabel, styles.textGreen]}>Approved</Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search employee, department or leave type..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <DatePickerModal
          value={dmyValue}
          onChange={dmy => {
            const parsed = parseDMY(dmy);
            setDateFilter(parsed ? toYMD(parsed) : '');
          }}
          placeholder="Filter by Date (optional)"
          allowClear
        />

        <View style={styles.filterHeader}>
          <View style={styles.filterRow}>
            {(['All', 'Pending', 'Approved', 'Rejected'] as const).map(st => (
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
          </View>
          {hasFilters && (
            <TouchableOpacity onPress={handleClear}>
              <Text style={styles.clearLink}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading leave applications...</Text>
          </View>
        ) : error && leaves.length === 0 ? (
          <View style={styles.stateBox} testID="admin-leaves-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadLeaves()}
              testID="admin-leaves-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.stateBox}>
            <Text style={styles.emptyTitle}>No leave applications found</Text>
            <Text style={styles.stateText}>Adjust filters to view records.</Text>
          </View>
        ) : (
          filtered.map(leave => (
            <TouchableOpacity
              key={leave._id}
              activeOpacity={0.85}
              onPress={() => setDetailTarget(leave)}
              testID={`admin-leave-card-${leave._id}`}
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardMain}>
                  <Text style={styles.cardTitle}>{leave.userName}</Text>
                  <Text style={styles.cardSub}>
                    {leave.position} • {leave.department}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {leave.leaveType} • {leave.fromDate}
                    {leave.toDate !== leave.fromDate ? ` → ${leave.toDate}` : ''} ({leave.totalDays}d)
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    leave.status === 'Approved'
                      ? styles.badgeGreen
                      : leave.status === 'Rejected'
                      ? styles.badgeRed
                      : styles.badgeAmber,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      leave.status === 'Approved'
                        ? styles.textGreen
                        : leave.status === 'Rejected'
                        ? styles.textRed
                        : styles.textAmber,
                    ]}
                  >
                    {leave.status}
                  </Text>
                </View>
              </View>

              <Text style={styles.reasonText} numberOfLines={2}>
                {leave.reason}
              </Text>

              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={() => openAllowanceModal(leave)}
                  style={styles.secondaryBtn}
                >
                  <EditIcon size={13} color={colors.primary} />
                  <Text style={styles.secondaryBtnText}>Allowance</Text>
                </TouchableOpacity>
                {leave.status === 'Pending' && (
                  <>
                    <TouchableOpacity
                      onPress={() =>
                        setActionModal({ leave, type: 'approve', remarks: '' })
                      }
                      testID={`admin-leave-approve-${leave._id}`}
                      style={styles.primaryBtn}
                    >
                      <CheckCircleIcon size={13} color="#FFFFFF" />
                      <Text style={styles.primaryBtnText}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() =>
                        setActionModal({ leave, type: 'reject', remarks: '' })
                      }
                      testID={`admin-leave-reject-${leave._id}`}
                      style={styles.rejectBtn}
                    >
                      <Text style={styles.rejectBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Details Modal */}
      <Modal
        visible={Boolean(detailTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Leave Application Detail</Text>
              <TouchableOpacity onPress={() => setDetailTarget(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailTarget && (
              <View style={styles.modalBody}>
                <Text style={styles.detailName}>{detailTarget.userName}</Text>
                <Text style={styles.detailSub}>
                  {detailTarget.position} • {detailTarget.department}
                </Text>
                {[
                  ['Leave Type', detailTarget.leaveType],
                  ['Duration', `${detailTarget.fromDate} to ${detailTarget.toDate} (${detailTarget.totalDays}d)`],
                  ['Half Day', detailTarget.halfDay ? 'Yes' : 'No'],
                  ['Status', detailTarget.status],
                  ['Reason', detailTarget.reason],
                  ...(detailTarget.approvalRemarks
                    ? [['Remarks', detailTarget.approvalRemarks]]
                    : []),
                ].map(([k, v]) => (
                  <View key={k} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{k}</Text>
                    <Text style={styles.detailVal}>{v}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Approve / Reject Modal */}
      <Modal
        visible={Boolean(actionModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setActionModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {actionModal?.type === 'approve' ? 'Approve Leave' : 'Reject Leave'}
              </Text>
              <TouchableOpacity onPress={() => setActionModal(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {actionModal && (
              <View style={styles.modalBody}>
                <Text style={styles.detailSub}>
                  {actionModal.leave.userName} • {actionModal.leave.leaveType} ({actionModal.leave.totalDays}d)
                </Text>
                <Text style={styles.label}>Remarks (optional)</Text>
                <TextInput
                  value={actionModal.remarks}
                  onChangeText={val =>
                    setActionModal(prev => (prev ? { ...prev, remarks: val } : null))
                  }
                  placeholder="Enter decision remarks..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[styles.input, styles.textArea]}
                />
                <TouchableOpacity
                  onPress={handleConfirmAction}
                  disabled={submitting}
                  style={
                    actionModal.type === 'approve'
                      ? styles.confirmApproveBtn
                      : styles.confirmRejectBtn
                  }
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.confirmBtnText}>
                      Confirm {actionModal.type === 'approve' ? 'Approval' : 'Rejection'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Leave Allowance Modal */}
      <Modal
        visible={Boolean(allowanceModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setAllowanceModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Leave Allowance</Text>
              <TouchableOpacity onPress={() => setAllowanceModal(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {allowanceModal && (
              <View style={styles.modalBody}>
                <Text style={styles.detailSub}>{allowanceModal.userName}</Text>
                <Text style={styles.label}>Annual Paid Leave Days (0–60)</Text>
                <TextInput
                  value={allowanceModal.allowance}
                  onChangeText={val =>
                    setAllowanceModal(prev =>
                      prev ? { ...prev, allowance: val.replace(/[^0-9]/g, '') } : null,
                    )
                  }
                  keyboardType="numeric"
                  style={styles.input}
                />
                <TouchableOpacity
                  onPress={handleSaveAllowance}
                  style={styles.confirmApproveBtn}
                >
                  <Text style={styles.confirmBtnText}>Save Allowance</Text>
                </TouchableOpacity>
              </View>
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
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  kpiVal: { fontSize: 18, fontWeight: '900', color: colors.textPrimary },
  kpiLabel: { fontSize: 10.5, fontWeight: '700', color: colors.textSecondary },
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
  filterHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  clearLink: { fontSize: 12, fontWeight: '800', color: colors.primary },
  chip: {
    paddingHorizontal: 11,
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
  stateText: { fontSize: 13, color: colors.textSecondary },
  errorText: { fontSize: 13, fontWeight: '700', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    marginTop: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary },
  cardMeta: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted, marginTop: 1 },
  reasonText: { fontSize: 12.5, color: colors.textPrimary, lineHeight: 17 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, alignSelf: 'flex-start' },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeRed: { backgroundColor: colors.dangerBg },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textRed: { color: colors.dangerText },
  actionsRow: { flexDirection: 'row', gap: 6 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 10,
    paddingVertical: 8,
  },
  secondaryBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 8,
  },
  primaryBtnText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  rejectBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerBg,
    borderRadius: 10,
    paddingVertical: 8,
  },
  rejectBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.dangerText },
  modalBackdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'center', padding: 18 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 20, overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: colors.textPrimary },
  modalBody: { padding: 18, gap: 10 },
  detailName: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailSub: { fontSize: 12.5, color: colors.textSecondary },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
    gap: 10,
  },
  detailLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  detailVal: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary, flexShrink: 1, textAlign: 'right' },
  label: { fontSize: 12, fontWeight: '800', color: colors.textSecondary },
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
  textArea: { minHeight: 74, textAlignVertical: 'top' },
  confirmApproveBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  confirmRejectBtn: { backgroundColor: colors.dangerText, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  confirmBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
}));
