import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
  AlertTriangleIcon,
  CloseIcon,
  PaperclipIcon,
  PlusIcon,
  RefreshIcon,
  SendIcon,
  TrashIcon,
} from '../../components/common/AppIcons';
import {
  EmployeeIssueRecord,
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  IssueAttachment,
  IssueCategory,
  IssuePriority,
  IssueRecipient,
  IssueStatus,
} from '../../services/mockEmployeeService';
import {
  createEmployeeIssueApi,
  getEmployeeIssueRecipientsApi,
  getEmployeeIssuesApi,
  getEmployeeProjectsApi,
  updateEmployeeIssueApi,
} from '../../services/api/employeeApi';
import { pickDocumentFiles } from '../../services/file/androidFileService';
import { colors } from '../../theme/colors';
import { formatISTDMY, formatTime12h } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeIssuesScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  canDelete?: boolean;
  getIssuesFn?: () => Promise<EmployeeIssueRecord[]>;
  getRecipientsFn?: () => Promise<IssueRecipient[]>;
  getProjectsFn?: () => Promise<{ _id: string; name: string }[]>;
  createIssueFn?: (payload: {
    title: string;
    description: string;
    assignedToId?: string;
    category?: IssueCategory;
    priority?: IssuePriority;
    projectId?: string;
    attachments?: IssueAttachment[];
  }) => Promise<EmployeeIssueRecord>;
  updateIssueFn?: (
    issueId: string,
    payload: { status?: IssueStatus; comment?: string; authorName?: string },
  ) => Promise<EmployeeIssueRecord>;
  deleteIssueFn?: (issueId: string) => Promise<void>;
}

type IssueFilter = 'All' | IssueStatus;

const FILTER_OPTIONS: IssueFilter[] = ['All', 'Open', 'In Progress', 'Resolved'];
const ISSUE_STATUSES: IssueStatus[] = ['Open', 'In Progress', 'Resolved'];

const issueStatusMeta = (status: IssueStatus) => {
  switch (status) {
    case 'Resolved':
      return { bg: '#ECFDF5', text: '#15803D' };
    case 'In Progress':
      return { bg: '#FFFBEB', text: '#B45309' };
    default:
      return { bg: colors.dangerBg, text: colors.dangerText };
  }
};

const priorityMeta = (priority?: IssuePriority) => {
  if (priority === 'High') return { bg: colors.dangerBg, text: colors.dangerText };
  if (priority === 'Low') return { bg: colors.background, text: colors.textSecondary };
  return { bg: '#FFFBEB', text: '#B45309' };
};

export const EmployeeIssuesScreen: React.FC<EmployeeIssuesScreenProps> = ({
  onShowToast,
  canDelete = false,
  getIssuesFn = getEmployeeIssuesApi,
  getRecipientsFn = getEmployeeIssueRecipientsApi,
  getProjectsFn = getEmployeeProjectsApi,
  createIssueFn = createEmployeeIssueApi,
  updateIssueFn = updateEmployeeIssueApi,
  deleteIssueFn,
}) => {
  const styles = getStyles();
  const [issues, setIssues] = useState<EmployeeIssueRecord[]>([]);
  const [recipients, setRecipients] = useState<IssueRecipient[]>([]);
  const [projects, setProjects] = useState<{ _id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<IssueFilter>('All');

  // Raise modal state
  const [raiseModalOpen, setRaiseModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Bug / Error');
  const [priority, setPriority] = useState<IssuePriority>('Medium');
  const [projectId, setProjectId] = useState('');
  const [attachments, setAttachments] = useState<IssueAttachment[]>([]);

  // Detail & comments modal
  const [detailIssueId, setDetailIssueId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [updatingIssue, setUpdatingIssue] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError('');
      try {
        const [issList, recList, projList] = await Promise.all([
          getIssuesFn(),
          getRecipientsFn(),
          getProjectsFn(),
        ]);
        setIssues(issList);
        setRecipients(recList);
        setProjects(projList);
      } catch (err: any) {
        setLoadError(err?.message || 'Failed to load issues.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getIssuesFn, getProjectsFn, getRecipientsFn],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openRaiseModal = () => {
    setTitle('');
    setDescription('');
    setAssignedToId(recipients[0]?._id || '');
    setCategory('Bug / Error');
    setPriority('Medium');
    setProjectId('');
    setAttachments([]);
    setFormError('');
    setRaiseModalOpen(true);
  };

  const handleAddAttachment = async () => {
    try {
      const picked = await pickDocumentFiles(true);
      if (picked.length === 0) return;
      setAttachments(prev => {
        const existingUrls = new Set(prev.map(item => item.url));
        const next = picked
          .filter(file => Boolean(file.uri) && !existingUrls.has(file.uri))
          .map(file => ({
            name: file.name,
            url: file.uri,
            type: file.type,
          }));
        return [...prev, ...next];
      });
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to select attachment');
    }
  };

  const handleRaiseIssue = async () => {
    setFormError('');
    if (!title.trim() || !description.trim() || !assignedToId) {
      setFormError(
        'Please fill title, description, and select who to assign this issue to.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const created = await createIssueFn({
        title: title.trim(),
        description: description.trim(),
        assignedToId,
        category,
        priority,
        projectId: projectId || undefined,
        attachments,
      });
      setIssues(prev => [created, ...prev]);
      setRaiseModalOpen(false);
      onShowToast('success', 'Issue raised successfully.');
    } catch (err: any) {
      setFormError(err?.message || 'Failed to raise issue.');
    } finally {
      setSubmitting(false);
    }
  };

  const detailIssue = issues.find(i => i._id === detailIssueId) || null;

  const handleStatusChange = async (issueId: string, nextStatus: IssueStatus) => {
    setUpdatingIssue(true);
    try {
      const updated = await updateIssueFn(issueId, { status: nextStatus });
      setIssues(prev => prev.map(i => (i._id === issueId ? updated : i)));
      onShowToast('success', `Status updated to ${nextStatus}`);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to update status');
    } finally {
      setUpdatingIssue(false);
    }
  };

  const handleAddComment = async () => {
    if (!detailIssue || !commentText.trim()) return;
    setUpdatingIssue(true);
    try {
      const updated = await updateIssueFn(detailIssue._id, {
        comment: commentText.trim(),
      });
      setIssues(prev =>
        prev.map(i => (i._id === detailIssue._id ? updated : i)),
      );
      setCommentText('');
      onShowToast('success', 'Comment added');
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to add comment');
    } finally {
      setUpdatingIssue(false);
    }
  };

  const handleDeleteIssue = (issue: EmployeeIssueRecord) => {
    if (!canDelete || !deleteIssueFn) return;
    Alert.alert(
      'Delete Issue',
      `Are you sure you want to delete "${issue.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteIssueFn(issue._id);
              setIssues(prev => prev.filter(i => i._id !== issue._id));
              if (detailIssueId === issue._id) setDetailIssueId(null);
              onShowToast('success', 'Issue deleted');
            } catch (err: any) {
              onShowToast('error', err?.message || 'Failed to delete issue');
            }
          },
        },
      ],
    );
  };

  const filteredIssues = issues.filter(i =>
    filter === 'All' ? true : i.status === filter,
  );
  const openCount = issues.filter(i => i.status === 'Open').length;
  const progressCount = issues.filter(i => i.status === 'In Progress').length;
  const resolvedCount = issues.filter(i => i.status === 'Resolved').length;

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={colors.primary}
          />
        }
      >
        {/* Top Action Row */}
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={() => loadData(true)}
            style={styles.refreshBtn}
          >
            <RefreshIcon size={15} color={colors.primary} />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={openRaiseModal}
            testID="open-raise-issue-btn"
            style={styles.raiseBtn}
          >
            <PlusIcon size={16} color="#FFFFFF" />
            <Text style={styles.raiseBtnText}>Raise Ticket</Text>
          </TouchableOpacity>
        </View>

        {/* Summary KPI Strip */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>OPEN</Text>
            <Text style={styles.kpiVal}>{openCount}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>IN PROGRESS</Text>
            <Text style={styles.kpiVal}>{progressCount}</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>RESOLVED</Text>
            <Text style={styles.kpiVal}>{resolvedCount}</Text>
          </View>
        </View>

        {/* Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_OPTIONS.map(opt => (
            <TouchableOpacity
              key={opt}
              onPress={() => setFilter(opt)}
              style={[styles.chip, filter === opt && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, filter === opt && styles.chipTextActive]}
              >
                {opt}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loadError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading issues...</Text>
          </View>
        ) : filteredIssues.length === 0 ? (
          <View style={styles.stateBox}>
            <AlertTriangleIcon size={30} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No issues found.</Text>
            <Text style={styles.stateText}>
              Raise an error or blocker to notify your lead.
            </Text>
          </View>
        ) : (
          filteredIssues.map(issue => {
            const st = issueStatusMeta(issue.status);
            const pr = priorityMeta(issue.priority);
            return (
              <TouchableOpacity
                key={issue._id}
                activeOpacity={0.85}
                onPress={() => setDetailIssueId(issue._id)}
                testID={`issue-card-${issue._id}`}
                style={styles.card}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{issue.title}</Text>
                  <View style={[styles.badge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.badgeText, { color: st.text }]}>
                      {issue.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.cardDesc} numberOfLines={2}>
                  {issue.description}
                </Text>

                <View style={styles.tagsRow}>
                  {issue.category ? (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{issue.category}</Text>
                    </View>
                  ) : null}
                  {issue.priority ? (
                    <View style={[styles.tag, { backgroundColor: pr.bg }]}>
                      <Text style={[styles.tagText, { color: pr.text }]}>
                        {issue.priority}
                      </Text>
                    </View>
                  ) : null}
                  {issue.project?.name ? (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{issue.project.name}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {issue.assignedTo
                      ? `Assigned: ${issue.assignedTo.name}`
                      : 'Unassigned'}{' '}
                    • {formatISTDMY(issue.createdAt)}
                  </Text>
                  <View style={styles.footerRight}>
                    <Text style={styles.commentCount}>
                      {issue.comments?.length || 0} comments
                    </Text>
                    {canDelete && deleteIssueFn ? (
                      <TouchableOpacity
                        onPress={() => handleDeleteIssue(issue)}
                        testID={`issue-delete-${issue._id}`}
                        style={styles.deleteIconBtn}
                      >
                        <TrashIcon size={14} color={colors.dangerText} />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      {/* Raise Issue Modal */}
      <Modal
        visible={raiseModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setRaiseModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Raise Issue</Text>
              <TouchableOpacity onPress={() => setRaiseModalOpen(false)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalBody}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
            >
              {formError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Title *</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Short summary of the issue"
                placeholderTextColor={colors.textMuted}
                testID="issue-form-title"
                style={styles.input}
              />

              <Text style={styles.label}>Description *</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Describe steps, error logs, or blocker details"
                placeholderTextColor={colors.textMuted}
                multiline
                testID="issue-form-description"
                style={[styles.input, styles.textArea]}
              />

              <Text style={styles.label}>Assign To *</Text>
              <View style={styles.wrap}>
                {recipients.map(r => {
                  const selected = assignedToId === r._id;
                  return (
                    <TouchableOpacity
                      key={r._id}
                      onPress={() => setAssignedToId(r._id)}
                      testID={`issue-recipient-${r._id}`}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextActive,
                        ]}
                      >
                        {r.name} ({r.position})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Category</Text>
              <View style={styles.wrap}>
                {ISSUE_CATEGORIES.map(cat => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.chip, category === cat && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        category === cat && styles.chipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Priority</Text>
              <View style={styles.wrap}>
                {ISSUE_PRIORITIES.map(pr => (
                  <TouchableOpacity
                    key={pr}
                    onPress={() => setPriority(pr)}
                    style={[styles.chip, priority === pr && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        priority === pr && styles.chipTextActive,
                      ]}
                    >
                      {pr}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {projects.length > 0 && (
                <>
                  <Text style={styles.label}>Project (optional)</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filterRow}
                  >
                    <TouchableOpacity
                      onPress={() => setProjectId('')}
                      style={[styles.chip, !projectId && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          !projectId && styles.chipTextActive,
                        ]}
                      >
                        None
                      </Text>
                    </TouchableOpacity>
                    {projects.map(p => (
                      <TouchableOpacity
                        key={p._id}
                        onPress={() => setProjectId(p._id)}
                        style={[
                          styles.chip,
                          projectId === p._id && styles.chipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            projectId === p._id && styles.chipTextActive,
                          ]}
                        >
                          {p.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </>
              )}

              <Text style={styles.label}>Attachments</Text>
              <TouchableOpacity
                onPress={handleAddAttachment}
                testID="issue-add-attachment"
                style={styles.attachBtn}
              >
                <PaperclipIcon size={14} color={colors.primary} />
                <Text style={styles.attachBtnText}>Add Attachment</Text>
              </TouchableOpacity>
              {attachments.map(att => (
                <View key={att.url} style={styles.attachRow}>
                  <Text style={styles.attachName} numberOfLines={1}>
                    {att.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setAttachments(prev =>
                        prev.filter(item => item.url !== att.url),
                      )
                    }
                  >
                    <CloseIcon size={15} color={colors.dangerText} />
                  </TouchableOpacity>
                </View>
              ))}

              <TouchableOpacity
                onPress={handleRaiseIssue}
                disabled={submitting}
                testID="issue-form-submit"
                style={styles.submitBtn}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitBtnText}>Submit Issue</Text>
                )}
              </TouchableOpacity>
              <View style={styles.modalPad} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Detail & Comments Modal */}
      <Modal
        visible={Boolean(detailIssue)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailIssueId(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Issue Details</Text>
              <TouchableOpacity onPress={() => setDetailIssueId(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailIssue && (
              <ScrollView
                style={styles.modalBody}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
              >
                <Text style={styles.detailTitle}>{detailIssue.title}</Text>
                <Text style={styles.detailDesc}>{detailIssue.description}</Text>

                <Text style={styles.label}>Update Status</Text>
                <View style={styles.wrap}>
                  {ISSUE_STATUSES.map(st => (
                    <TouchableOpacity
                      key={st}
                      disabled={updatingIssue}
                      onPress={() => handleStatusChange(detailIssue._id, st)}
                      style={[
                        styles.chip,
                        detailIssue.status === st && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          detailIssue.status === st && styles.chipTextActive,
                        ]}
                      >
                        {st}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.label}>
                  Comments ({detailIssue.comments?.length || 0})
                </Text>
                {(detailIssue.comments || []).map(c => (
                  <View key={c._id} style={styles.commentCard}>
                    <View style={styles.commentHeader}>
                      <Text style={styles.commentAuthor}>{c.author.name}</Text>
                      <Text style={styles.commentTime}>
                        {formatTime12h(c.createdAt)}
                      </Text>
                    </View>
                    <Text style={styles.commentBody}>{c.message}</Text>
                  </View>
                ))}

                <View style={styles.commentInputRow}>
                  <TextInput
                    value={commentText}
                    onChangeText={setCommentText}
                    placeholder="Write a comment..."
                    placeholderTextColor={colors.textMuted}
                    testID="issue-comment-input"
                    style={[styles.input, styles.commentInput]}
                  />
                  <TouchableOpacity
                    onPress={handleAddComment}
                    disabled={updatingIssue || !commentText.trim()}
                    testID="issue-comment-send"
                    style={styles.sendCommentBtn}
                  >
                    <SendIcon size={15} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
                <View style={styles.modalPad} />
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  refreshText: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary },
  raiseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  raiseBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
  },
  kpiLabel: { fontSize: 10, fontWeight: '800', color: colors.textSecondary },
  kpiVal: { fontSize: 20, fontWeight: '900', color: colors.textPrimary, marginTop: 2 },
  filterRow: { gap: 6, paddingVertical: 2 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: 10, padding: 10 },
  errorText: { fontSize: 12.5, fontWeight: '700', color: colors.dangerText },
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
    gap: 7,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  cardDesc: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    backgroundColor: colors.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.background,
    paddingTop: 7,
    gap: 8,
  },
  metaText: { fontSize: 11, color: colors.textMuted, flex: 1 },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentCount: { fontSize: 11, fontWeight: '700', color: colors.primary },
  deleteIconBtn: { padding: 5, borderRadius: 8, backgroundColor: colors.dangerBg },
  modalBackdrop: { flex: 1, backgroundColor: colors.backdrop, justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 20, maxHeight: '88%', overflow: 'hidden' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: { fontSize: 16.5, fontWeight: '900', color: colors.textPrimary },
  modalBody: { paddingHorizontal: 18, paddingTop: 12 },
  label: { fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginTop: 10, marginBottom: 4 },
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
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  attachBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 10,
    paddingVertical: 9,
  },
  attachBtnText: { fontSize: 12, fontWeight: '800', color: colors.primary },
  attachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 5,
  },
  attachName: { fontSize: 12, color: colors.textPrimary, flex: 1 },
  submitBtn: {
    marginTop: 14,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  detailTitle: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailDesc: { fontSize: 13, color: colors.textSecondary, lineHeight: 19, marginTop: 4 },
  commentCard: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
    gap: 3,
  },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  commentAuthor: { fontSize: 12, fontWeight: '800', color: colors.textPrimary },
  commentTime: { fontSize: 10.5, color: colors.textMuted },
  commentBody: { fontSize: 12.5, color: colors.textPrimary },
  commentInputRow: { flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' },
  commentInput: { flex: 1 },
  sendCommentBtn: {
    backgroundColor: colors.primary,
    borderRadius: 11,
    padding: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPad: { height: 22 },
}));
