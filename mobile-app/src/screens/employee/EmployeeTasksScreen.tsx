import React, { useCallback, useEffect, useState } from 'react';
import {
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
  CheckSquareIcon,
  ClockIcon,
  ExternalLinkIcon,
  LinkIcon,
  PaperclipIcon,
} from '../../components/common/AppIcons';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  EmployeeTaskSummary,
  TaskAttachment,
  TaskStatus,
} from '../../services/mockEmployeeService';
import {
  getEmployeeTasksApi,
  updateEmployeeTaskStatusApi,
} from '../../services/api/employeeApi';
import { colors } from '../../theme/colors';
import { formatISTDMY } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeTasksScreenProps {
  initialStatus?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const STAGE_OPTIONS: SelectOption<TaskStatus>[] = [
  { label: 'Hold (Pending)', value: 'Pending' },
  { label: 'R&D (Research)', value: 'R&D' },
  { label: 'Development', value: 'Development' },
  { label: 'Under Testing', value: 'Under Testing' },
  { label: 'Execute (In Progress)', value: 'In Progress' },
  { label: 'Finalize (Completed)', value: 'Completed' },
];

const getTaskAttachments = (task: EmployeeTaskSummary): TaskAttachment[] => {
  if (Array.isArray(task.attachments) && task.attachments.length > 0) {
    return task.attachments;
  }
  if (task.attachmentUrl) {
    return [
      {
        url: task.attachmentUrl,
        name: task.attachmentName || 'View Attachment',
      },
    ];
  }
  return [];
};

const getCompletionStatus = (t: EmployeeTaskSummary): string => {
  if (!t.completedAt) return 'In Queue';
  if (!t.deadline) return 'Success';
  return new Date(t.completedAt) > new Date(t.deadline) ? 'Delayed' : 'On Time';
};

const getStageBadgeStyles = (status: TaskStatus) => {
  const styles = getStyles();
  switch (status) {
    case 'Completed':
      return styles.stageCompleted;
    case 'In Progress':
      return styles.stageProgress;
    case 'R&D':
      return styles.stageRnd;
    case 'Development':
      return styles.stageDev;
    case 'Under Testing':
      return styles.stageTesting;
    default:
      return styles.stagePending;
  }
};

const getStageTextStyles = (status: TaskStatus) => {
  const styles = getStyles();
  switch (status) {
    case 'Completed':
      return styles.stageCompletedText;
    case 'In Progress':
      return styles.stageProgressText;
    case 'R&D':
      return styles.stageRndText;
    case 'Development':
      return styles.stageDevText;
    case 'Under Testing':
      return styles.stageTestingText;
    default:
      return styles.stagePendingText;
  }
};

export const EmployeeTasksScreen: React.FC<EmployeeTasksScreenProps> = ({
  initialStatus = '',
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const [tasks, setTasks] = useState<EmployeeTaskSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [selectedTaskDetails, setSelectedTaskDetails] =
    useState<EmployeeTaskSummary | null>(null);

  const [syncMessage, setSyncMessage] = useState('');
  const [completionModal, setCompletionModal] = useState<{
    isOpen: boolean;
    taskId: string | null;
    status: TaskStatus | null;
  }>({ isOpen: false, taskId: null, status: null });
  const [completionForm, setCompletionForm] = useState({
    description: '',
    link: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setStatusFilter(initialStatus);
  }, [initialStatus]);

  const fetchMyTasks = useCallback(async () => {
    setError('');
    try {
      const data = await getEmployeeTasksApi();
      setTasks(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load tasks';
      setError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    fetchMyTasks();
  }, [fetchMyTasks]);

  const openExternalUrl = async (rawUrl: string) => {
    if (!rawUrl) return;
    const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    try {
      await Linking.openURL(normalized);
    } catch {
      onShowToast('info', `Reference URL: ${normalized}`);
    }
  };

  const submitStatusChange = async (
    taskId: string,
    status: TaskStatus,
    description = '',
    link = '',
  ) => {
    setSubmitting(true);
    try {
      await updateEmployeeTaskStatusApi(taskId, status, {
        completionDescription: status === 'Completed' ? description : undefined,
        deployedLink: status === 'Completed' ? link : undefined,
      });
      setSyncMessage('Task status synchronized successfully.');
      setCompletionModal({ isOpen: false, taskId: null, status: null });
      await fetchMyTasks();
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update status',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = (taskId: string, status: TaskStatus) => {
    if (status === 'Completed') {
      setCompletionModal({ isOpen: true, taskId, status });
      setCompletionForm({ description: '', link: '' });
      return;
    }
    submitStatusChange(taskId, status);
  };

  const visibleTasks = statusFilter
    ? tasks.filter(t => t.status === statusFilter)
    : tasks;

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
              fetchMyTasks();
            }}
            colors={[colors.primary]}
          />
        }
      >
        {Boolean(statusFilter) && (
          <View style={styles.headerRow}>
            <TouchableOpacity
              onPress={() => {
                setStatusFilter('');
                onClearFilter?.();
              }}
              activeOpacity={0.8}
              style={styles.filterBadge}
            >
              <Text style={styles.filterBadgeText}>
                Filter: {statusFilter} ✕
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {loading ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>Loading tasks...</Text>
          </View>
        ) : error && tasks.length === 0 ? (
          <View style={styles.emptyCard} testID="emp-tasks-error">
            <Text style={styles.emptyText}>{error}</Text>
            <TouchableOpacity
              onPress={fetchMyTasks}
              testID="emp-tasks-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : visibleTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No directives assigned for this period
            </Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {visibleTasks.map(task => {
              const fulfillment = getCompletionStatus(task);
              const attachments = getTaskAttachments(task);
              const initials =
                task.assignedBy?.name?.slice(0, 2).toUpperCase() || 'AD';

              return (
                <View key={task._id} style={styles.taskCard}>
                  <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => setSelectedTaskDetails(task)}
                    style={styles.cardBodyTap}
                  >
                    <View style={styles.cardTopRow}>
                      <View style={styles.projectGroup}>
                        <View style={styles.layoutBadge}>
                          <CheckSquareIcon size={16} color={colors.primary} />
                        </View>
                        <Text numberOfLines={1} style={styles.projectName}>
                          {task.project?.name || 'Independent Task'}
                        </Text>
                      </View>
                      <View
                        style={[styles.stagePill, getStageBadgeStyles(task.status)]}
                      >
                        <Text
                          style={[
                            styles.stagePillText,
                            getStageTextStyles(task.status),
                          ]}
                        >
                          {task.status}
                        </Text>
                      </View>
                    </View>

                    <Text numberOfLines={2} style={styles.taskDesc}>
                      {task.description}
                    </Text>

                    {/* Meta row: Origin & Fulfillment */}
                    <View style={styles.metaRow}>
                      <View style={styles.originGroup}>
                        <View style={styles.originAvatar}>
                          <Text style={styles.originAvatarText}>{initials}</Text>
                        </View>
                        <Text style={styles.originName}>
                          {task.assignedBy?.name || 'System Admin'}
                        </Text>
                      </View>
                      <View style={styles.fulfillmentGroup}>
                        <ClockIcon
                          size={12}
                          color={
                            fulfillment === 'On Time'
                              ? '#16A34A'
                              : colors.textSecondary
                          }
                        />
                        <Text
                          style={[
                            styles.fulfillmentText,
                            fulfillment === 'On Time' && styles.fulfillmentOnTime,
                          ]}
                        >
                          {fulfillment}
                        </Text>
                      </View>
                    </View>

                    {/* Reference URL & Attachments */}
                    {(Boolean(task.referenceUrl) || attachments.length > 0) && (
                      <View style={styles.linksWrap}>
                        {Boolean(task.referenceUrl) && (
                          <TouchableOpacity
                            onPress={() => openExternalUrl(task.referenceUrl || '')}
                            activeOpacity={0.8}
                            style={styles.refChip}
                          >
                            <LinkIcon size={11} color="#2563EB" />
                            <Text style={styles.refChipText}>Reference Link</Text>
                            <ExternalLinkIcon size={10} color="#2563EB" />
                          </TouchableOpacity>
                        )}
                        {attachments.map((att, idx) => (
                          <TouchableOpacity
                            key={`${att.url}-${idx}`}
                            onPress={() => openExternalUrl(att.url)}
                            activeOpacity={0.8}
                            style={styles.attachChip}
                          >
                            <PaperclipIcon size={11} color={colors.primary} />
                            <Text numberOfLines={1} style={styles.attachChipText}>
                              {att.name || 'View Attachment'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </TouchableOpacity>

                  {/* Commitment / Stage Selector */}
                  <View style={styles.stageRow}>
                    <Text style={styles.stageFieldLabel}>COMMITMENT / STAGE</Text>
                    <SelectModal
                      compact
                      title="Select Task Stage"
                      value={task.status}
                      options={STAGE_OPTIONS}
                      onChange={val => handleStatusChange(task._id, val)}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Task Full Details Modal */}
      <Modal
        visible={Boolean(selectedTaskDetails)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTaskDetails(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailsModalCard}>
            <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.detailsScrollContent}
            >
              {selectedTaskDetails && (
                <>
                  <View style={styles.detailsHeader}>
                    <View style={styles.detailsHeaderLeft}>
                      <View style={styles.detailsIconBox}>
                        <CheckSquareIcon size={22} color={colors.primary} />
                      </View>
                      <View style={styles.detailsTitleWrap}>
                        <Text style={styles.detailsTitle}>
                          {selectedTaskDetails.project?.name || 'Independent Task'}
                        </Text>
                        <Text style={styles.detailsSubtitle}>
                          TASK DIRECTIVES & FULL DETAILS
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() => setSelectedTaskDetails(null)}
                      style={styles.closeIconBtn}
                    >
                      <Text style={styles.closeIconText}>✕</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.badgesRow}>
                    <View
                      style={[
                        styles.stagePill,
                        getStageBadgeStyles(selectedTaskDetails.status),
                      ]}
                    >
                      <Text
                        style={[
                          styles.stagePillText,
                          getStageTextStyles(selectedTaskDetails.status),
                        ]}
                      >
                        STAGE: {selectedTaskDetails.status}
                      </Text>
                    </View>
                    <View style={styles.fulfillmentPill}>
                      <ClockIcon size={13} color={colors.secondary} />
                      <Text style={styles.fulfillmentPillText}>
                        FULFILLMENT: {getCompletionStatus(selectedTaskDetails)}
                      </Text>
                    </View>
                  </View>

                  {/* Assigned By Card */}
                  <View style={styles.originatorCard}>
                    <View style={styles.originatorLeft}>
                      <View style={styles.originatorAvatar}>
                        <Text style={styles.originatorAvatarText}>
                          {selectedTaskDetails.assignedBy?.name
                            ?.slice(0, 2)
                            .toUpperCase() || 'AD'}
                        </Text>
                      </View>
                      <View>
                        <Text style={styles.miniCaption}>
                          ASSIGNED BY (ORIGINATOR)
                        </Text>
                        <Text style={styles.originatorName}>
                          {selectedTaskDetails.assignedBy?.name || 'System Admin'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.assignedDateRight}>
                      <Text style={styles.miniCaption}>ASSIGNED ON</Text>
                      <Text style={styles.assignedDateVal}>
                        {selectedTaskDetails.assignedAt
                          ? formatISTDMY(selectedTaskDetails.assignedAt)
                          : 'N/A'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.instructionsBlock}>
                    <Text style={styles.blockTitle}>
                      WORK DESCRIPTION & INSTRUCTIONS
                    </Text>
                    <View style={styles.instructionsBox}>
                      <Text style={styles.instructionsText}>
                        {selectedTaskDetails.description}
                      </Text>
                    </View>
                  </View>

                  {Boolean(selectedTaskDetails.referenceUrl) && (
                    <TouchableOpacity
                      onPress={() =>
                        openExternalUrl(selectedTaskDetails.referenceUrl || '')
                      }
                      style={styles.detailLinkCard}
                    >
                      <View style={styles.detailLinkLabelRow}>
                        <LinkIcon size={14} color="#2563EB" />
                        <Text style={styles.detailLinkTitle}>Reference Link:</Text>
                      </View>
                      <Text numberOfLines={1} style={styles.detailLinkUrl}>
                        {selectedTaskDetails.referenceUrl}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {getTaskAttachments(selectedTaskDetails).length > 0 && (
                    <View style={styles.detailAttachmentsCard}>
                      <View style={styles.detailAttachTitleRow}>
                        <PaperclipIcon size={14} color={colors.primary} />
                        <Text style={styles.detailAttachTitle}>Attachments:</Text>
                      </View>
                      <View style={styles.detailAttachList}>
                        {getTaskAttachments(selectedTaskDetails).map((att, idx) => (
                          <TouchableOpacity
                            key={`${att.url}-${idx}`}
                            onPress={() => openExternalUrl(att.url)}
                            style={styles.detailAttachBtn}
                          >
                            <Text style={styles.detailAttachBtnText}>
                              {att.name || 'View Attachment'}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}

                  {selectedTaskDetails.status === 'Completed' && (
                    <View style={styles.completionSummaryBox}>
                      <Text style={styles.completionSummaryTitle}>
                        COMPLETION SUBMISSION
                      </Text>
                      {Boolean(selectedTaskDetails.completionDescription) && (
                        <Text style={styles.completionSummaryDesc}>
                          {selectedTaskDetails.completionDescription}
                        </Text>
                      )}
                      {Boolean(selectedTaskDetails.deployedLink) && (
                        <TouchableOpacity
                          onPress={() =>
                            openExternalUrl(
                              selectedTaskDetails.deployedLink || '',
                            )
                          }
                        >
                          <Text style={styles.completionLiveLink}>
                            Live Link: {selectedTaskDetails.deployedLink}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

                  <TouchableOpacity
                    onPress={() => setSelectedTaskDetails(null)}
                    activeOpacity={0.85}
                    style={styles.detailsCloseBtn}
                  >
                    <Text style={styles.detailsCloseBtnText}>CLOSE</Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Completion Details Modal */}
      <Modal
        visible={completionModal.isOpen}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setCompletionModal({ isOpen: false, taskId: null, status: null })
        }
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.completionCard}>
            <Text style={styles.completionTitle}>TASK COMPLETION DETAILS</Text>

            <View style={styles.modalFieldGroup}>
              <Text style={styles.modalFieldLabel}>WHAT DID YOU DO TODAY?</Text>
              <TextInput
                multiline
                value={completionForm.description}
                onChangeText={val =>
                  setCompletionForm(f => ({ ...f, description: val }))
                }
                placeholder="Briefly describe your work..."
                placeholderTextColor={colors.textMuted}
                textAlignVertical="top"
                style={styles.completionTextarea}
              />
            </View>

            <View style={styles.modalFieldGroup}>
              <Text style={styles.modalFieldLabel}>DEPLOYED LINK (OPTIONAL)</Text>
              <TextInput
                value={completionForm.link}
                onChangeText={val =>
                  setCompletionForm(f => ({ ...f, link: val }))
                }
                placeholder="https://..."
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                keyboardType="url"
                style={styles.completionInput}
              />
            </View>

            <View style={styles.completionActions}>
              <TouchableOpacity
                onPress={() => {
                  setCompletionModal({ isOpen: false, taskId: null, status: null });
                  fetchMyTasks();
                }}
                style={styles.cancelBtn}
                disabled={submitting}
              >
                <Text style={styles.cancelBtnText}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  if (!completionModal.taskId || !completionModal.status) return;
                  submitStatusChange(
                    completionModal.taskId,
                    completionModal.status,
                    completionForm.description,
                    completionForm.link,
                  );
                }}
                style={styles.submitBtn}
                disabled={submitting}
              >
                <Text style={styles.submitBtnText}>
                  {submitting ? 'SAVING...' : 'SUBMIT'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Status Synced Modal */}
      <Modal
        visible={Boolean(syncMessage)}
        transparent
        animationType="fade"
        onRequestClose={() => setSyncMessage('')}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.syncCard}>
            <View style={styles.syncIconCircle}>
              <Text style={styles.syncCheckGlyph}>✓</Text>
            </View>
            <Text style={styles.syncTitle}>STATUS SYNCED</Text>
            <Text style={styles.syncMsg}>{syncMessage}</Text>
            <TouchableOpacity
              onPress={() => setSyncMessage('')}
              style={styles.syncConfirmBtn}
            >
              <Text style={styles.syncConfirmText}>CONFIRM</Text>
            </TouchableOpacity>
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
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  filterBadge: {
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  listGap: {
    gap: 12,
  },
  taskCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  cardBodyTap: {
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  projectGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  layoutBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(18, 99, 126, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  projectName: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.primary,
  },
  stagePill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stagePillText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  stageCompleted: {
    backgroundColor: '#E6F4F7',
    borderColor: 'rgba(18, 99, 126, 0.3)',
  },
  stageCompletedText: { color: '#12637E' },
  stageProgress: {
    backgroundColor: '#E6F4F7',
    borderColor: 'rgba(26, 157, 194, 0.3)',
  },
  stageProgressText: { color: '#1A9DC2' },
  stageRnd: {
    backgroundColor: '#FAF5FF',
    borderColor: '#E9D5FF',
  },
  stageRndText: { color: '#9333EA' },
  stageDev: {
    backgroundColor: '#EEF2FF',
    borderColor: '#C7D2FE',
  },
  stageDevText: { color: '#4F46E5' },
  stageTesting: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  stageTestingText: { color: '#D97706' },
  stagePending: {
    backgroundColor: '#F9FAFB',
    borderColor: '#E5E7EB',
  },
  stagePendingText: { color: '#4B5563' },
  taskDesc: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  originGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  originAvatar: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: 'rgba(26, 157, 194, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  originAvatarText: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.secondary,
  },
  originName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  fulfillmentGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  fulfillmentText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  fulfillmentOnTime: {
    color: '#16A34A',
  },
  linksWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  refChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderColor: '#DBEAFE',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  refChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2563EB',
    textTransform: 'uppercase',
  },
  attachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 190,
  },
  attachChipText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  stageRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
    gap: 6,
  },
  stageFieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textSecondary,
    letterSpacing: 0.7,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 18,
  },
  detailsModalCard: {
    backgroundColor: colors.surface,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '88%',
    overflow: 'hidden',
  },
  detailsScrollContent: {
    padding: 20,
    gap: 14,
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 12,
    gap: 10,
  },
  detailsHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  detailsIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailsTitleWrap: {
    flex: 1,
  },
  detailsTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  detailsSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.8,
    marginTop: 2,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIconText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.secondary,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fulfillmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  fulfillmentPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.secondary,
  },
  originatorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  originatorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  originatorAvatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(26, 157, 194, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  originatorAvatarText: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.secondary,
  },
  miniCaption: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  originatorName: {
    fontSize: 13.5,
    fontWeight: '900',
    color: colors.primary,
    marginTop: 2,
  },
  assignedDateRight: {
    alignItems: 'flex-end',
  },
  assignedDateVal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    marginTop: 2,
  },
  instructionsBlock: {
    gap: 6,
  },
  blockTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.7,
  },
  instructionsBox: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 14,
    padding: 14,
  },
  instructionsText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
    lineHeight: 20,
  },
  detailLinkCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  detailLinkLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailLinkTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  detailLinkUrl: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2563EB',
    textDecorationLine: 'underline',
  },
  detailAttachmentsCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  detailAttachTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailAttachTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  detailAttachList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  detailAttachBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  detailAttachBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  completionSummaryBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  completionSummaryTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#047857',
    letterSpacing: 0.7,
  },
  completionSummaryDesc: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#065F46',
    lineHeight: 18,
  },
  completionLiveLink: {
    fontSize: 12,
    fontWeight: '800',
    color: '#047857',
    textDecorationLine: 'underline',
  },
  detailsCloseBtn: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 11,
  },
  detailsCloseBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.7,
  },
  completionCard: {
    backgroundColor: colors.surface,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 14,
  },
  completionTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  modalFieldGroup: {
    gap: 6,
  },
  modalFieldLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.secondary,
    letterSpacing: 0.8,
  },
  completionTextarea: {
    minHeight: 100,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
  },
  completionInput: {
    height: 44,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
  },
  completionActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: colors.secondary,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  submitBtnText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  syncCard: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
    gap: 10,
  },
  syncIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  syncCheckGlyph: {
    fontSize: 28,
    fontWeight: '900',
    color: '#16A34A',
  },
  syncTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  syncMsg: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 6,
  },
  syncConfirmBtn: {
    width: '100%',
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  syncConfirmText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 10,
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
}));
