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
import { pick } from '@react-native-documents/picker';
import {
  ClockIcon,
  ExternalLinkIcon,
  ImageIcon,
  LinkIcon,
  PencilIcon,
  RefreshIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  addLeaderWorkLogEntryApi,
  getLeaderMyAssignedTasksApi,
  getLeaderProjectsApi,
  getLeaderTeamsApi,
  getLeaderWorkLogAvailabilityApi,
  getLeaderWorkLogsApi,
  updateLeaderWorkLogEntryApi,
  UploadableFilePart,
} from '../../services/api/leaderApi';
import { WorkLogEntry, WorkLogStatus } from '../../services/mockEmployeeService';
import {
  LEADER_WORK_LOG_SLOTS,
  LEADER_WORK_LOG_STATUSES,
  LeaderAssignedTaskItem,
  LeaderEmployeeOption,
  LeaderProjectItem,
  LeaderWorkLogRecord,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import {
  convertDMYToYMD,
  formatDMY,
  getTodayISTKey,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderWorkLogsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const getLogStatusStyle = (status: string) => {
  switch (status) {
    case 'Completed':
      return { bg: '#ECFDF5', border: '#A7F3D0', text: '#15803D' };
    case 'In Progress':
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' };
    case 'On Hold':
      return { bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' };
    default:
      return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };
  }
};

export const LeaderWorkLogsScreen: React.FC<LeaderWorkLogsScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const [logs, setLogs] = useState<LeaderWorkLogRecord[]>([]);
  const [employees, setEmployees] = useState<LeaderEmployeeOption[]>([]);
  const [projects, setProjects] = useState<LeaderProjectItem[]>([]);
  const [tasks, setTasks] = useState<LeaderAssignedTaskItem[]>([]);
  const [selectedDateDMY, setSelectedDateDMY] = useState<string>(() =>
    formatDMY(getTodayISTKey()),
  );
  const [selectedUser, setSelectedUser] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Add Log modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [submittedSlots, setSubmittedSlots] = useState<string[]>([]);
  const [timeSlot, setTimeSlot] = useState<string>(LEADER_WORK_LOG_SLOTS[0]);
  const [activity, setActivity] = useState('');
  const [projectId, setProjectId] = useState('');
  const [taskId, setTaskId] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [status, setStatus] = useState<WorkLogStatus>('Completed');
  const [attachedFiles, setAttachedFiles] = useState<UploadableFilePart[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Edit Log modal
  const [editingTarget, setEditingTarget] = useState<{
    userId: string;
    entryId: string;
  } | null>(null);
  const [editTimeSlot, setEditTimeSlot] = useState<string>(
    LEADER_WORK_LOG_SLOTS[0],
  );
  const [editActivity, setEditActivity] = useState('');
  const [editProjectId, setEditProjectId] = useState('');
  const [editTaskId, setEditTaskId] = useState('');
  const [editLinkUrl, setEditLinkUrl] = useState('');
  const [editStatus, setEditStatus] = useState<WorkLogStatus>('Completed');
  const [savingEdit, setSavingEdit] = useState(false);

  const selectedDateYMD = convertDMYToYMD(selectedDateDMY) || getTodayISTKey();

  const loadMeta = useCallback(async () => {
    try {
      const [teamsRes, projRes, tasksRes] = await Promise.all([
        getLeaderTeamsApi(),
        getLeaderProjectsApi(),
        getLeaderMyAssignedTasksApi(),
      ]);
      const uniqueMembers = new Map<string, LeaderEmployeeOption>();
      teamsRes.forEach(team => {
        team.members.forEach(m => {
          if (m._id && !uniqueMembers.has(m._id)) {
            uniqueMembers.set(m._id, m);
          }
        });
      });
      setEmployees(Array.from(uniqueMembers.values()));
      setProjects(projRes);
      setTasks(tasksRes);
    } catch {
      // handled cleanly by empty arrays
    }
  }, []);

  const loadLogsAndAvailability = useCallback(async () => {
    setLoadError('');
    try {
      const [logsRes, availRes] = await Promise.all([
        getLeaderWorkLogsApi({
          date: selectedDateYMD,
          userId: selectedUser,
        }),
        getLeaderWorkLogAvailabilityApi(selectedDateYMD),
      ]);
      setLogs(logsRes);
      const taken = availRes.submittedTimeSlots || [];
      setSubmittedSlots(taken);
      const firstOpen = LEADER_WORK_LOG_SLOTS.find(s => !taken.includes(s));
      if (firstOpen) setTimeSlot(firstOpen);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load work logs';
      setLogs([]);
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast, selectedDateYMD, selectedUser]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    loadLogsAndAvailability();
  }, [loadLogsAndAvailability]);

  const handlePickScreenshots = async () => {
    try {
      const picked = await pick({ allowMultiSelection: true });
      const mapped: UploadableFilePart[] = picked.map(item => ({
        uri: item.uri,
        name: item.name || 'screenshot.png',
        type: item.type || 'image/png',
      }));
      setAttachedFiles(prev => [...prev, ...mapped].slice(0, 3));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancel')) {
        onShowToast('error', 'Failed to pick screenshot.');
      }
    }
  };

  const handleAddSubmit = async () => {
    if (!activity.trim()) {
      onShowToast('error', 'Please enter activity / work description.');
      return;
    }
    if (submittedSlots.includes(timeSlot)) {
      onShowToast(
        'error',
        'This time slot has already been submitted for the selected date.',
      );
      return;
    }
    setSubmitting(true);
    try {
      await addLeaderWorkLogEntryApi({
        date: selectedDateYMD,
        timeSlot,
        activity,
        projectId: projectId || undefined,
        taskId: taskId || undefined,
        linkUrl: linkUrl || undefined,
        status,
        files: attachedFiles,
      });
      setActivity('');
      setProjectId('');
      setTaskId('');
      setLinkUrl('');
      setStatus('Completed');
      setAttachedFiles([]);
      setShowAddModal(false);
      await loadLogsAndAvailability();
      onShowToast('success', 'Work log entry added successfully!');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to add work log entry',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (userLog: LeaderWorkLogRecord, entry: WorkLogEntry) => {
    setEditingTarget({ userId: userLog.user._id, entryId: entry._id });
    setEditTimeSlot(entry.timeSlot);
    setEditActivity(entry.activity);
    setEditProjectId(entry.project?._id || '');
    setEditTaskId(entry.task?._id || '');
    setEditLinkUrl(entry.linkUrl || '');
    setEditStatus(entry.status || 'Completed');
  };

  const handleSaveEdit = async () => {
    if (!editingTarget || !editActivity.trim()) {
      onShowToast('error', 'Please enter activity / work description.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateLeaderWorkLogEntryApi(
        editingTarget.userId,
        editingTarget.entryId,
        {
          timeSlot: editTimeSlot,
          activity: editActivity,
          projectId: editProjectId || undefined,
          taskId: editTaskId || undefined,
          linkUrl: editLinkUrl || undefined,
          status: editStatus,
        },
      );
      setEditingTarget(null);
      await loadLogsAndAvailability();
      onShowToast('success', 'Work log entry updated successfully.');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update work log entry',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const employeeFilterOptions: SelectOption<string>[] = [
    { label: 'All Employees', value: 'All' },
    ...employees.map(e => ({
      label: `${e.name}${e.employeeId ? ` (${e.employeeId})` : ''}`,
      value: e._id,
    })),
  ];

  const slotOptions: SelectOption<string>[] = LEADER_WORK_LOG_SLOTS.map(
    slot => {
      const taken = submittedSlots.includes(slot);
      return {
        label: taken ? `${slot} (Submitted)` : slot,
        value: slot,
        disabled: taken,
      };
    },
  );

  const projectOptions: SelectOption<string>[] = [
    { label: 'General Project Work', value: '' },
    ...projects.map(p => ({ label: p.name, value: p._id })),
  ];

  const taskOptions: SelectOption<string>[] = [
    { label: 'None (Optional)', value: '' },
    ...tasks.map(t => ({ label: t.description, value: t._id })),
  ];

  const statusOptions: SelectOption<WorkLogStatus>[] =
    LEADER_WORK_LOG_STATUSES.map(s => ({ label: s, value: s }));

  const flatEntries = logs.flatMap(userLog =>
    (userLog.entries || []).map(entry => ({ userLog, entry })),
  );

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
            loadLogsAndAvailability();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header */}
      <View style={styles.headerBlock}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerIconBox}>
            <ClockIcon size={24} color={colors.primary} />
          </View>
          <View style={styles.headerTextCol}>
            <Text style={styles.pageTitle}>Hourly Work Activity Logs</Text>
          </View>
        </View>

        <View style={styles.headerActionsRow}>
          <TouchableOpacity
            onPress={() => setShowAddModal(true)}
            activeOpacity={0.85}
            testID="leader-add-worklog-btn"
            style={styles.addLogBtn}
          >
            <ClockIcon size={15} color="#FFFFFF" />
            <Text style={styles.addLogBtnText}>Log Hourly Activity</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadLogsAndAvailability();
            }}
            activeOpacity={0.8}
            style={styles.refreshBtn}
          >
            <RefreshIcon size={15} color={colors.primary} />
            <Text style={styles.refreshBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Date & Employee Filter Card */}
      <View style={styles.filterCard}>
        <View style={styles.filterCol}>
          <Text style={styles.fieldLabel}>SELECT DATE</Text>
          <DatePickerModal
            value={selectedDateDMY}
            onChange={setSelectedDateDMY}
            placeholder="DD/MM/YYYY"
          />
        </View>
        <View style={styles.filterCol}>
          <Text style={styles.fieldLabel}>SELECT EMPLOYEE</Text>
          <SelectModal
            value={selectedUser}
            options={employeeFilterOptions}
            onChange={setSelectedUser}
            title="Select Employee"
          />
        </View>
      </View>

      {/* Timeline Header Card */}
      <View style={styles.timelineBanner}>
        <View style={styles.timelineLeft}>
          <ClockIcon size={16} color={colors.primary} />
          <Text style={styles.timelineTitle}>
            Activity Log Timeline ({selectedDateYMD})
          </Text>
        </View>
        <Text style={styles.timelineCount}>{flatEntries.length} Logs</Text>
      </View>

      {/* Timeline Entries */}
      {loading ? (
        <Text style={styles.emptyText}>
          Loading half-hourly activity logs...
        </Text>
      ) : loadError ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{loadError}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadLogsAndAvailability();
            }}
            style={[styles.saveBtn, styles.retryBtn]}
          >
            <Text style={styles.saveBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : flatEntries.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>
            No half-hourly activity entries found for {selectedDateYMD}.
          </Text>
        </View>
      ) : (
        flatEntries.map(({ userLog, entry }, idx) => {
          const badge = getLogStatusStyle(entry.status);
          const urls =
            Array.isArray(entry.attachments) && entry.attachments.length > 0
              ? entry.attachments
              : entry.attachmentUrl
                ? [entry.attachmentUrl]
                : [];

          return (
            <View
              key={`${userLog._id}-${entry._id}-${idx}`}
              testID={`leader-worklog-entry-${entry._id}`}
              style={styles.entryCard}
            >
              <View style={styles.entryTopRow}>
                <View style={styles.slotPill}>
                  <Text style={styles.slotPillText}>{entry.timeSlot}</Text>
                </View>

                <View style={styles.topRightGroup}>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: badge.bg, borderColor: badge.border },
                    ]}
                  >
                    <Text
                      style={[styles.statusBadgeText, { color: badge.text }]}
                    >
                      {entry.status}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => openEditModal(userLog, entry)}
                    testID={`leader-edit-worklog-${entry._id}`}
                    style={styles.editIconBtn}
                  >
                    <PencilIcon size={14} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.empHeaderRow}>
                <Text style={styles.empName}>{userLog.user.name}</Text>
                <Text style={styles.empRole}>
                  {userLog.user.position || 'Team Member'}
                </Text>
              </View>

              <Text style={styles.projectNameText}>
                {entry.project?.name || 'General Project Work'}
              </Text>

              {entry.task && (
                <View style={styles.taskTag}>
                  <Text style={styles.taskTagText} numberOfLines={1}>
                    Task: {entry.task.description}
                  </Text>
                </View>
              )}

              <Text style={styles.activityText}>{entry.activity}</Text>

              {entry.linkUrl ? (
                <TouchableOpacity
                  onPress={() => {
                    const url = entry.linkUrl!.startsWith('http')
                      ? entry.linkUrl!
                      : `https://${entry.linkUrl}`;
                    Linking.openURL(url);
                  }}
                  style={styles.linkChip}
                >
                  <ExternalLinkIcon size={13} color={colors.primary} />
                  <Text style={styles.linkChipText} numberOfLines={1}>
                    {entry.linkUrl}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {urls.length > 0 && (
                <View style={styles.attachRow}>
                  {urls.map((imgUrl, i) => (
                    <View key={`${imgUrl}-${i}`} style={styles.screenshotChip}>
                      <ImageIcon size={13} color={colors.primary} />
                      <Text style={styles.screenshotLabel}>
                        Screenshot {i + 1}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })
      )}

      {/* Add Hourly Work Log Modal */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Log Hourly Activity</Text>
              <Text style={styles.modalSub}>Date: {selectedDateYMD}</Text>

              <View style={styles.modalFormGap}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>TIME SLOT</Text>
                  <SelectModal
                    value={timeSlot}
                    options={slotOptions}
                    onChange={setTimeSlot}
                    title="Select Time Slot"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PROJECT</Text>
                  <SelectModal
                    value={projectId}
                    options={projectOptions}
                    onChange={setProjectId}
                    title="Select Project"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>TASK (OPTIONAL)</Text>
                  <SelectModal
                    value={taskId}
                    options={taskOptions}
                    onChange={setTaskId}
                    title="Select Task"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>STATUS</Text>
                  <SelectModal
                    value={status}
                    options={statusOptions}
                    onChange={setStatus}
                    title="Entry Status"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ACTIVITY DESCRIPTION</Text>
                  <TextInput
                    value={activity}
                    onChangeText={setActivity}
                    placeholder="What did you work on during this hour?"
                    placeholderTextColor={colors.textMuted}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    testID="leader-worklog-activity-input"
                    style={styles.textArea}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>REFERENCE LINK (OPTIONAL)</Text>
                  <View style={styles.linkInputRow}>
                    <LinkIcon size={15} color={colors.textMuted} />
                    <TextInput
                      value={linkUrl}
                      onChangeText={setLinkUrl}
                      placeholder="https://github.com/..."
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      style={styles.linkInput}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  onPress={handlePickScreenshots}
                  style={styles.attachScreenshotBtn}
                >
                  <ImageIcon size={15} color={colors.primary} />
                  <Text style={styles.attachScreenshotText}>
                    {attachedFiles.length > 0
                      ? `${attachedFiles.length} screenshot(s) attached`
                      : 'Attach Screenshot (Optional)'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setShowAddModal(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleAddSubmit}
                disabled={submitting}
                testID="leader-worklog-submit-btn"
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>
                  {submitting ? 'Submitting...' : 'Submit Log'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Work Log Entry Modal */}
      <Modal
        visible={Boolean(editingTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Update Work Log Entry</Text>

              <View style={styles.modalFormGap}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>TIME SLOT</Text>
                  <SelectModal
                    value={editTimeSlot}
                    options={LEADER_WORK_LOG_SLOTS.map(s => ({
                      label: s,
                      value: s,
                    }))}
                    onChange={setEditTimeSlot}
                    title="Time Slot"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>STATUS</Text>
                  <SelectModal
                    value={editStatus}
                    options={statusOptions}
                    onChange={setEditStatus}
                    title="Status"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PROJECT</Text>
                  <SelectModal
                    value={editProjectId}
                    options={projectOptions}
                    onChange={setEditProjectId}
                    title="Select Project"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>TASK (OPTIONAL)</Text>
                  <SelectModal
                    value={editTaskId}
                    options={taskOptions}
                    onChange={setEditTaskId}
                    title="Select Task"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ACTIVITY DESCRIPTION</Text>
                  <TextInput
                    value={editActivity}
                    onChangeText={setEditActivity}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    testID="leader-edit-worklog-activity-input"
                    style={styles.textArea}
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>REFERENCE LINK</Text>
                  <TextInput
                    value={editLinkUrl}
                    onChangeText={setEditLinkUrl}
                    autoCapitalize="none"
                    placeholder="https://..."
                    placeholderTextColor={colors.textMuted}
                    style={styles.textInput}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditingTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveEdit}
                disabled={savingEdit}
                testID="leader-edit-worklog-save-btn"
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
    gap: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  headerActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  addLogBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.primary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  addLogBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.tealBadgeBg,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: 12,
  },
  refreshBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  filterCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    flexDirection: 'row',
    gap: 10,
  },
  filterCol: {
    flex: 1,
    gap: 4,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
  },
  timelineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  timelineLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  timelineTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  timelineCount: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
    backgroundColor: colors.tealBadgeBg,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  entryCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  entryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  slotPill: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  slotPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  topRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  editIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  empName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  empRole: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  projectNameText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  taskTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.infoBg,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  taskTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  activityText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  linkChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.infoBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  linkChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
    maxWidth: 230,
  },
  attachRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  screenshotChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  screenshotLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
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
    gap: 10,
    maxHeight: '88%',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  modalSub: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modalFormGap: {
    gap: 10,
    marginTop: 6,
  },
  fieldGroup: {
    gap: 4,
  },
  textInput: {
    height: 44,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 74,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  linkInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
  },
  linkInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  attachScreenshotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    height: 42,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
  },
  attachScreenshotText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.background,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.primary,
  },
  saveBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 10,
  },
}));
