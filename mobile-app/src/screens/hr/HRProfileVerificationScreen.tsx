import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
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
  EyeIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../../components/common/AppIcons';
import {
  getHRVerificationUsersApi,
  verifyHRUserDocumentApi,
} from '../../services/api/hrApi';
import {
  HRDocumentKey,
  HRVerificationDoc,
  HRVerificationUser,
  HR_DOCUMENT_LABELS,
} from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRProfileVerificationScreenProps {
  initialStatus?: string;
  initialUserId?: string;
  initialDocumentType?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getUsersFn?: () => Promise<HRVerificationUser[]>;
  verifyDocFn?: (
    userId: string,
    docKey: HRDocumentKey,
    verified: boolean,
    rejectionReason?: string,
  ) => Promise<HRVerificationUser>;
}

const getDocStatus = (doc?: HRVerificationDoc) => {
  if (!doc || !doc.path) return 'Not Uploaded';
  if (doc.verified) return 'Verified';
  if (doc.rejectionReason) return 'Rejected';
  return 'Pending';
};

const getBadgeStyle = (status: string) => {
  if (status === 'Verified') return { bg: '#ECFDF5', text: '#15803D' };
  if (status === 'Pending') return { bg: '#FFFBEB', text: '#B45309' };
  if (status === 'Rejected') return { bg: colors.dangerBg, text: colors.dangerText };
  return { bg: colors.background, text: colors.textMuted };
};

export const HRProfileVerificationScreen: React.FC<
  HRProfileVerificationScreenProps
> = ({
  initialStatus = 'all',
  initialUserId = '',
  initialDocumentType = '',
  onShowToast,
  getUsersFn = getHRVerificationUsersApi,
  verifyDocFn = verifyHRUserDocumentApi,
}) => {
  const styles = getStyles();
  const [users, setUsers] = useState<HRVerificationUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [queueTab, setQueueTab] = useState<'employee' | 'leader'>('employee');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'verified'>(
    initialStatus === 'pending' || initialStatus === 'verified' ? initialStatus : 'all',
  );
  const [search, setSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(
    initialUserId || null,
  );

  const [rejectModal, setRejectModal] = useState<{
    userId: string;
    docKey: HRDocumentKey;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    doc: HRVerificationDoc;
  } | null>(null);

  const loadUsers = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const list = await getUsersFn();
        setUsers(list);
      } catch (err: any) {
        const message = err?.message || 'Failed to load verification queue';
        setError(message);
        onShowToast('error', message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getUsersFn, onShowToast],
  );

  useEffect(() => {
    if (initialUserId) {
      setSelectedUserId(initialUserId);
      const target = users.find(u => u._id === initialUserId);
      if (target && (target.role === 'team_lead' || target.role === 'tech_lead')) {
        setQueueTab('leader');
      } else if (target) {
        setQueueTab('employee');
      }
    }
  }, [initialUserId, users]);

  useEffect(() => {
    setStatusFilter(
      initialStatus === 'pending' || initialStatus === 'verified'
        ? initialStatus
        : 'all',
    );
  }, [initialStatus]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(u => {
      const isLeader = u.role === 'team_lead' || u.role === 'tech_lead';
      if (queueTab === 'employee' && isLeader) return false;
      if (queueTab === 'leader' && !isLeader) return false;
      if (q) {
        const match =
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.position.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter === 'verified' && !u.profileVerified) return false;
      if (statusFilter === 'pending' && u.profileVerified) return false;
      return true;
    });
  }, [users, queueTab, search, statusFilter]);

  const selectedUser = useMemo(
    () => users.find(u => u._id === selectedUserId) || null,
    [users, selectedUserId],
  );

  const handleUpdateDoc = async (
    userId: string,
    docKey: HRDocumentKey,
    verified: boolean,
    reason = '',
  ) => {
    try {
      const updated = await verifyDocFn(userId, docKey, verified, reason);
      setUsers(prev => prev.map(u => (u._id === updated._id ? updated : u)));
      onShowToast(
        'success',
        verified
          ? `${HR_DOCUMENT_LABELS[docKey]} verified`
          : reason
          ? `${HR_DOCUMENT_LABELS[docKey]} rejected`
          : `${HR_DOCUMENT_LABELS[docKey]} unverified`,
      );
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to update document');
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectModal) return;
    if (!rejectReason.trim()) {
      onShowToast('error', 'Please enter a rejection reason');
      return;
    }
    const { userId, docKey } = rejectModal;
    setRejectModal(null);
    await handleUpdateDoc(userId, docKey, false, rejectReason.trim());
    setRejectReason('');
  };

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadUsers(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* Queue Tabs */}
        <View style={styles.segmented}>
          {(
            [
              { key: 'employee', label: 'Employees Queue' },
              { key: 'leader', label: 'Leaders Queue' },
            ] as const
          ).map(tab => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => {
                setQueueTab(tab.key);
                setSelectedUserId(null);
              }}
              testID={`hr-verif-queue-${tab.key}`}
              style={[styles.segBtn, queueTab === tab.key && styles.segBtnActive]}
            >
              <Text
                style={[
                  styles.segText,
                  queueTab === tab.key && styles.segTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Search + Status */}
        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Filter personnel..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.filterRow}>
          {(['all', 'pending', 'verified'] as const).map(st => (
            <TouchableOpacity
              key={st}
              onPress={() => setStatusFilter(st)}
              style={[styles.chip, statusFilter === st && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  statusFilter === st && styles.chipTextActive,
                ]}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading verification records...</Text>
          </View>
        ) : error && users.length === 0 ? (
          <View style={styles.stateBox} testID="hr-verif-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadUsers()}
              testID="hr-verif-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filteredUsers.length === 0 ? (
          <View style={styles.stateBox}>
            <ShieldCheckIcon size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No records found</Text>
            <Text style={styles.stateText}>
              Try switching queues or status filters.
            </Text>
          </View>
        ) : (
          filteredUsers.map(user => {
            const uploaded = Object.values(user.documents).filter(d => Boolean(d.path)).length;
            const verifiedCount = Object.values(user.documents).filter(d => d.verified).length;
            const expanded = selectedUser?._id === user._id;
            return (
              <View key={user._id} style={styles.userCard}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setSelectedUserId(expanded ? null : user._id)}
                  testID={`hr-verif-user-${user._id}`}
                  style={styles.userHeader}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {user.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.userMain}>
                    <Text style={styles.userName}>{user.name}</Text>
                    <Text style={styles.userSub}>
                      {user.position} • {verifiedCount}/{uploaded} verified
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.badge,
                      user.profileVerified ? styles.badgeGreen : styles.badgeAmber,
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        user.profileVerified ? styles.textGreen : styles.textAmber,
                      ]}
                    >
                      {user.profileVerified ? 'Verified' : 'Pending'}
                    </Text>
                  </View>
                </TouchableOpacity>

                {expanded && (
                  <View style={styles.docsWrap}>
                    {(Object.keys(HR_DOCUMENT_LABELS) as HRDocumentKey[]).map(docKey => {
                      const doc = user.documents[docKey];
                      const st = getDocStatus(doc);
                      const stStyle = getBadgeStyle(st);
                      return (
                        <View
                          key={docKey}
                          style={[
                            styles.docRow,
                            initialDocumentType === docKey && styles.docRowHighlight,
                          ]}
                        >
                          <View style={styles.docHeader}>
                            <Text style={styles.docTitle}>
                              {HR_DOCUMENT_LABELS[docKey]}
                            </Text>
                            <View style={[styles.badge, { backgroundColor: stStyle.bg }]}>
                              <Text style={[styles.badgeText, { color: stStyle.text }]}>
                                {st}
                              </Text>
                            </View>
                          </View>
                          {doc?.rejectionReason ? (
                            <Text style={styles.rejectNote}>
                              Reason: {doc.rejectionReason}
                            </Text>
                          ) : null}
                          {doc?.path ? (
                            <View style={styles.docActions}>
                              <TouchableOpacity
                                onPress={() =>
                                  setPreviewDoc({
                                    title: HR_DOCUMENT_LABELS[docKey],
                                    doc,
                                  })
                                }
                                style={styles.actionBtn}
                              >
                                <EyeIcon size={13} color={colors.primary} />
                                <Text style={styles.actionText}>Preview</Text>
                              </TouchableOpacity>
                              {!doc.verified ? (
                                <TouchableOpacity
                                  onPress={() =>
                                    handleUpdateDoc(user._id, docKey, true)
                                  }
                                  testID={`hr-verif-approve-${user._id}-${docKey}`}
                                  style={styles.verifyBtn}
                                >
                                  <CheckCircleIcon size={13} color="#FFFFFF" />
                                  <Text style={styles.verifyBtnText}>Verify</Text>
                                </TouchableOpacity>
                              ) : (
                                <TouchableOpacity
                                  onPress={() =>
                                    handleUpdateDoc(user._id, docKey, false)
                                  }
                                  style={styles.actionBtn}
                                >
                                  <Text style={styles.actionText}>Unverify</Text>
                                </TouchableOpacity>
                              )}
                              <TouchableOpacity
                                onPress={() => {
                                  setRejectModal({ userId: user._id, docKey });
                                  setRejectReason('');
                                }}
                                testID={`hr-verif-reject-${user._id}-${docKey}`}
                                style={styles.rejectBtn}
                              >
                                <Text style={styles.rejectBtnText}>Reject</Text>
                              </TouchableOpacity>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Reject Reason Modal */}
      <Modal
        visible={Boolean(rejectModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reject Document</Text>
              <TouchableOpacity onPress={() => setRejectModal(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.label}>Reason for Rejection *</Text>
              <TextInput
                value={rejectReason}
                onChangeText={setRejectReason}
                placeholder="Enter clear reason for re-upload..."
                placeholderTextColor={colors.textMuted}
                multiline
                testID="hr-verif-reject-input"
                style={[styles.input, styles.textArea]}
              />
              <TouchableOpacity
                onPress={handleConfirmReject}
                testID="hr-verif-reject-confirm"
                style={styles.confirmRejectBtn}
              >
                <Text style={styles.confirmRejectText}>Confirm Rejection</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Preview Modal */}
      <Modal
        visible={Boolean(previewDoc)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewDoc(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{previewDoc?.title}</Text>
              <TouchableOpacity onPress={() => setPreviewDoc(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalBody}>
              <View style={styles.previewPlaceholder}>
                <ShieldCheckIcon size={34} color={colors.primary} />
                <Text style={styles.previewLabel}>
                  {previewDoc?.doc.path &&
                  /^https?:\/\//i.test(previewDoc.doc.path)
                    ? 'Document Preview'
                    : 'Document Unavailable'}
                </Text>
                <Text style={styles.previewUrl} numberOfLines={2}>
                  {previewDoc?.doc.path}
                </Text>
                {previewDoc?.doc.path &&
                /^https?:\/\//i.test(previewDoc.doc.path) ? (
                  <TouchableOpacity
                    onPress={() => {
                      const url = previewDoc.doc.path!;
                      Linking.openURL(url).catch(() => {
                        onShowToast('error', 'Unable to open document link');
                      });
                    }}
                    testID="hr-verif-open-doc"
                    style={styles.openDocBtn}
                  >
                    <Text style={styles.openDocBtnText}>Open Document</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  filterRow: { flexDirection: 'row', gap: 6 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: colors.textSecondary },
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
  userCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '900', color: colors.primary },
  userMain: { flex: 1 },
  userName: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  userSub: { fontSize: 12, color: colors.textSecondary, marginTop: 1 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  docsWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 12,
    gap: 8,
    backgroundColor: colors.background,
  },
  docRow: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
    gap: 7,
  },
  docRowHighlight: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  docHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  docTitle: { fontSize: 13, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  rejectNote: { fontSize: 11.5, color: colors.dangerText, fontWeight: '600' },
  docActions: { flexDirection: 'row', gap: 6 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    backgroundColor: colors.tealBadgeBg,
    paddingVertical: 7,
  },
  actionText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  verifyBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 9,
    backgroundColor: colors.primary,
    paddingVertical: 7,
  },
  verifyBtnText: { fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' },
  rejectBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 7,
  },
  rejectBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.dangerText },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: { backgroundColor: colors.surface, borderRadius: 20, overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16, fontWeight: '900', color: colors.textPrimary },
  modalBody: { padding: 18, gap: 10 },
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
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  confirmRejectBtn: {
    backgroundColor: colors.dangerText,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmRejectText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  previewPlaceholder: {
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  previewLabel: { fontSize: 14, fontWeight: '800', color: colors.textPrimary },
  previewUrl: { fontSize: 11.5, color: colors.textSecondary, textAlign: 'center' },
  openDocBtn: {
    marginTop: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  openDocBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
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
