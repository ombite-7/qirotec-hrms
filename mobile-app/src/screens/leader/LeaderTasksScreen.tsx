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
  AlertTriangleIcon,
  CheckSquareIcon,
  ClockIcon,
  HistoryIcon,
  PaperclipIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import {
  assignLeaderTaskApi,
  deleteLeaderTaskApi,
  getLeaderAllEmployeesApi,
  getLeaderMyAssignedTasksApi,
  getLeaderProjectsApi,
  getLeaderTeamMembersByProjectApi,
  updateLeaderTaskApi,
  UploadableFilePart,
} from '../../services/api/leaderApi';
import { TaskStatus } from '../../services/mockEmployeeService';
import {
  LEADER_TASK_STAGES,
  LeaderAssignedTaskItem,
  LeaderEmployeeOption,
  LeaderProjectItem,
} from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import { convertDMYToYMD, formatDMY, formatISTDMY } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderTasksScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const getTaskBadgeColors = (status: TaskStatus) => {
  switch (status) {
    case 'Completed':
      return { bg: '#ECFDF5', border: '#A7F3D0', text: '#15803D' };
    case 'In Progress':
    case 'Development':
      return { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' };
    case 'Under Testing':
    case 'R&D':
      return { bg: '#ECFEFF', border: '#A5F3FC', text: '#0E7490' };
    default:
      return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };
  }
};

export const LeaderTasksScreen: React.FC<LeaderTasksScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const [projects, setProjects] = useState<LeaderProjectItem[]>([]);
  const [teammates, setTeammates] = useState<LeaderEmployeeOption[]>([]);
  const [allEmployees, setAllEmployees] = useState<LeaderEmployeeOption[]>([]);
  const [tasks, setTasks] = useState<LeaderAssignedTaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Collapsible New Task dispatcher form
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [deadlineDMY, setDeadlineDMY] = useState('');
  const [description, setDescription] = useState('');
  const [attachedFiles, setAttachedFiles] = useState<UploadableFilePart[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Detail, Edit & Delete modals
  const [detailTask, setDetailTask] = useState<LeaderAssignedTaskItem | null>(
    null,
  );
  const [editingTask, setEditingTask] = useState<LeaderAssignedTaskItem | null>(
    null,
  );
  const [editDesc, setEditDesc] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [editProject, setEditProject] = useState('');
  const [editDeadlineDMY, setEditDeadlineDMY] = useState('');
  const [editStatus, setEditStatus] = useState<TaskStatus>('Pending');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deleteTarget, setDeleteTarget] =
    useState<LeaderAssignedTaskItem | null>(null);

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const [projRes, tasksRes, empRes] = await Promise.all([
        getLeaderProjectsApi(),
        getLeaderMyAssignedTasksApi(),
        getLeaderAllEmployeesApi(),
      ]);
      setProjects(projRes);
      setTasks(tasksRes);
      setAllEmployees(empRes);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load tasks';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [onShowToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleProjectChange = async (nextProjId: string) => {
    setProjectId(nextProjId);
    setAssignedTo('');
    if (!nextProjId) {
      setTeammates([]);
      return;
    }
    try {
      const members = await getLeaderTeamMembersByProjectApi(nextProjId);
      setTeammates(members);
    } catch {
      setTeammates([]);
    }
  };

  const handleAttachFile = async () => {
    if (attachedFiles.length >= 5) {
      onShowToast('info', 'You can attach up to 5 files.');
      return;
    }
    try {
      const picked = await pick({ allowMultiSelection: true });
      const mapped: UploadableFilePart[] = picked.map(item => ({
        uri: item.uri,
        name: item.name || 'attachment',
        type: item.type || 'application/octet-stream',
      }));
      setAttachedFiles(prev => [...prev, ...mapped].slice(0, 5));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes('cancel')) {
        onShowToast('error', 'Failed to pick attachment file.');
      }
    }
  };

  const handleAssignTask = async () => {
    if (!assignedTo || !description.trim()) {
      onShowToast(
        'error',
        'Please select an employee and enter task description.',
      );
      return;
    }
    setSubmitting(true);
    try {
      const ymd = convertDMYToYMD(deadlineDMY);
      await assignLeaderTaskApi({
        projectId: projectId || undefined,
        assignedTo: [assignedTo],
        description,
        deadline: ymd ? `${ymd}T18:00:00.000Z` : undefined,
        files: attachedFiles,
      });
      setProjectId('');
      setAssignedTo('');
      setDeadlineDMY('');
      setDescription('');
      setAttachedFiles([]);
      setTeammates([]);
      setIsTaskFormOpen(false);
      await loadData();
      onShowToast('success', 'Task assigned successfully.');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to assign task',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (task: LeaderAssignedTaskItem) => {
    setEditingTask(task);
    setEditDesc(task.description);
    setEditAssignee(task.assignedTo?._id || '');
    setEditProject(task.project?._id || '');
    setEditDeadlineDMY(task.deadline ? formatDMY(task.deadline) : '');
    setEditStatus(task.status || 'Pending');
  };

  const handleSaveEdit = async () => {
    if (!editingTask || !editDesc.trim()) {
      onShowToast('error', 'Task description is required');
      return;
    }
    setSavingEdit(true);
    try {
      const ymd = convertDMYToYMD(editDeadlineDMY);
      await updateLeaderTaskApi(editingTask._id, {
        description: editDesc,
        assignedTo: editAssignee,
        projectId: editProject,
        deadline: ymd ? `${ymd}T18:00:00.000Z` : '',
        status: editStatus,
      });
      setEditingTask(null);
      await loadData();
      onShowToast('success', 'Task updated successfully');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update task',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLeaderTaskApi(deleteTarget._id);
      setDeleteTarget(null);
      await loadData();
      onShowToast('success', 'Task deleted successfully');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete task',
      );
    }
  };

  const projectOptions: SelectOption<string>[] = [
    { label: 'Select Project', value: '' },
    ...projects.map(p => ({ label: p.name, value: p._id })),
  ];

  const assigneeOptions: SelectOption<string>[] = [
    {
      label: projectId
        ? teammates.length > 0
          ? 'Select Teammate'
          : 'No teammates found'
        : 'Select project first',
      value: '',
    },
    ...teammates.map(t => ({
      label: `${t.name}${t.isOnHoliday ? ' (On Holiday / Leave)' : ''}`,
      value: t._id,
      disabled: Boolean(t.isOnHoliday),
    })),
  ];

  const editEmployeeOptions: SelectOption<string>[] = allEmployees.map(e => ({
    label: e.name,
    value: e._id,
  }));

  const editProjectOptions: SelectOption<string>[] = [
    { label: 'No Project', value: '' },
    ...projects.map(p => ({ label: p.name, value: p._id })),
  ];

  const stageOptions: SelectOption<TaskStatus>[] = LEADER_TASK_STAGES.map(
    s => ({ label: s, value: s }),
  );

  const filteredTasks = tasks.filter(task => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      task.description.toLowerCase().includes(q) ||
      task.assignedTo?.name?.toLowerCase().includes(q) ||
      (task.project?.name || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'All' || task.status === statusFilter;
    return matchesSearch && matchesStatus;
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
            loadData();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header matching pages/leader/Task.jsx */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIconBox}>
            <CheckSquareIcon size={22} color={colors.primary} />
          </View>
          <View style={styles.headerTextCol}>
            <Text style={styles.pageTitle}>Assign Tasks</Text>
            <Text style={styles.subtitleText}>
              {tasks.length} task{tasks.length === 1 ? '' : 's'} assigned
            </Text>
          </View>
        </View>
        <TouchableOpacity
          onPress={() => setIsTaskFormOpen(open => !open)}
          activeOpacity={0.85}
          testID="leader-toggle-create-task-btn"
          style={styles.createBtn}
        >
          <PlusIcon size={15} color="#FFFFFF" />
          <Text style={styles.createBtnText}>
            {isTaskFormOpen ? 'Close' : 'Create Task'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Collapsible New Task Dispatcher Form */}
      {isTaskFormOpen && (
        <View style={styles.formCard}>
          <View style={styles.formHeaderRow}>
            <View>
              <Text style={styles.formTitle}>New Task</Text>
              <Text style={styles.formSub}>
                Create and assign a task to your team member.
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setIsTaskFormOpen(false)}
              style={styles.cancelFormBtn}
            >
              <Text style={styles.cancelFormText}>Cancel</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>PROJECT</Text>
            <SelectModal
              value={projectId}
              options={projectOptions}
              onChange={handleProjectChange}
              title="Select Project"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>ASSIGNEE</Text>
            <SelectModal
              value={assignedTo}
              options={assigneeOptions}
              onChange={setAssignedTo}
              disabled={!projectId || teammates.length === 0}
              title="Select Teammate"
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>TASK DEADLINE</Text>
            <DatePickerModal
              value={deadlineDMY}
              onChange={setDeadlineDMY}
              placeholder="DD/MM/YYYY"
              allowClear
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>TASK DESCRIPTION</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Detailed instructions..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              testID="leader-task-desc-input"
              style={styles.textArea}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>ATTACHMENT</Text>
            <TouchableOpacity
              onPress={handleAttachFile}
              activeOpacity={0.82}
              testID="leader-task-attach-btn"
              style={styles.attachTrigger}
            >
              <PaperclipIcon size={15} color={colors.primary} />
              <Text style={styles.attachTriggerText}>
                {attachedFiles.length > 0
                  ? `${attachedFiles.length} file${
                      attachedFiles.length === 1 ? '' : 's'
                    } selected (Tap to add)`
                  : 'Attach Files (Optional)'}
              </Text>
            </TouchableOpacity>
            {attachedFiles.length > 0 && (
              <View style={styles.attachList}>
                {attachedFiles.map((file, idx) => (
                  <View key={`${file.name}-${idx}`} style={styles.attachRow}>
                    <Text style={styles.attachFileName} numberOfLines={1}>
                      {file.name}
                    </Text>
                    <TouchableOpacity
                      onPress={() =>
                        setAttachedFiles(prev =>
                          prev.filter((_, fIdx) => fIdx !== idx),
                        )
                      }
                    >
                      <Text style={styles.removeFileText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={handleAssignTask}
            disabled={submitting}
            activeOpacity={0.85}
            testID="leader-submit-assign-task-btn"
            style={[styles.assignBtn, submitting && styles.btnDisabled]}
          >
            <Text style={styles.assignBtnText}>
              {submitting ? 'Processing...' : 'Assign Task'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Assigned Tasks Log Header & Filters */}
      <View style={styles.logCard}>
        <View style={styles.logHeader}>
          <View style={styles.logIconBox}>
            <HistoryIcon size={16} color={colors.primary} />
          </View>
          <View style={styles.logHeaderCol}>
            <Text style={styles.logTitle}>Assigned Tasks Log</Text>
            <Text style={styles.logSub}>
              {filteredTasks.length} of {tasks.length} task
              {tasks.length === 1 ? '' : 's'}
            </Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <SearchIcon size={15} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search assignee, task, or project..."
            placeholderTextColor={colors.textMuted}
            testID="leader-task-search-input"
            style={styles.searchInput}
          />
        </View>

        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stageChipsRow}
        >
          {(['All', ...LEADER_TASK_STAGES] as const).map(stage => {
            const active = statusFilter === stage;
            return (
              <TouchableOpacity
                key={stage}
                onPress={() => setStatusFilter(stage)}
                testID={`leader-task-filter-${stage}`}
                style={[styles.stageChip, active && styles.stageChipActive]}
              >
                <Text
                  style={[
                    styles.stageChipText,
                    active && styles.stageChipTextActive,
                  ]}
                >
                  {stage}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Task List */}
      {loading ? (
        <Text style={styles.emptyText}>Loading assigned tasks...</Text>
      ) : loadError ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{loadError}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadData();
            }}
            style={[styles.saveBtn, styles.retryBtn]}
          >
            <Text style={styles.saveBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredTasks.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No tasks assigned yet</Text>
        </View>
      ) : (
        filteredTasks.map(task => {
          const badge = getTaskBadgeColors(task.status);
          const initial = (task.assignedTo?.name || '?').charAt(0).toUpperCase();
          return (
            <View
              key={task._id}
              testID={`leader-task-card-${task._id}`}
              style={styles.taskCard}
            >
              <View style={styles.taskTopRow}>
                <TouchableOpacity
                  onPress={() => setDetailTask(task)}
                  style={styles.taskMainTouch}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initial}</Text>
                  </View>
                  <View style={styles.taskInfoCol}>
                    <Text style={styles.assigneeName}>
                      {task.assignedTo?.name || 'Unknown'}
                    </Text>
                    <Text style={styles.taskDescription} numberOfLines={2}>
                      {task.description}
                    </Text>
                    {task.project?.name ? (
                      <Text style={styles.projectTag}>
                        Project: {task.project.name}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>

                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: badge.bg, borderColor: badge.border },
                  ]}
                >
                  <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                    {task.status || 'Pending'}
                  </Text>
                </View>
              </View>

              {task.attachments && task.attachments.length > 0 && (
                <View style={styles.taskAttachWrap}>
                  {task.attachments.map((att, idx) => (
                    <View key={`${att.url}-${idx}`} style={styles.taskAttachPill}>
                      <PaperclipIcon size={11} color={colors.primary} />
                      <Text style={styles.taskAttachName} numberOfLines={1}>
                        {att.name}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.taskFooter}>
                <View style={styles.datesCol}>
                  <View style={styles.metaLine}>
                    <ClockIcon size={12} color={colors.primary} />
                    <Text style={styles.metaText}>
                      Started:{' '}
                      {task.assignedAt ? formatISTDMY(task.assignedAt) : 'N/A'}
                    </Text>
                  </View>
                  <View style={styles.metaLine}>
                    <AlertTriangleIcon size={12} color={colors.dangerText} />
                    <Text style={styles.metaText}>
                      Deadline:{' '}
                      {task.deadline ? formatISTDMY(task.deadline) : 'Continuous'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    onPress={() => openEditModal(task)}
                    testID={`leader-edit-task-${task._id}`}
                    style={styles.editIconBtn}
                  >
                    <PencilIcon size={14} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setDeleteTarget(task)}
                    testID={`leader-delete-task-${task._id}`}
                    style={styles.deleteIconBtn}
                  >
                    <Text style={styles.deleteGlyph}>✕</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })
      )}

      {/* Task Details Modal */}
      <Modal
        visible={Boolean(detailTask)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTask(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Task Details</Text>
            <Text style={styles.detailHeading}>{detailTask?.description}</Text>
            <Text style={styles.detailLine}>
              Assignee: {detailTask?.assignedTo?.name || '—'}
            </Text>
            <Text style={styles.detailLine}>
              Project: {detailTask?.project?.name || 'General'}
            </Text>
            <Text style={styles.detailLine}>
              Stage: {detailTask?.status || 'Pending'}
            </Text>
            <Text style={styles.detailLine}>
              Deadline:{' '}
              {detailTask?.deadline
                ? formatISTDMY(detailTask.deadline)
                : 'Continuous'}
            </Text>
            {detailTask?.completionDescription ? (
              <Text style={styles.detailLine}>
                Completion Note: {detailTask.completionDescription}
              </Text>
            ) : null}
            {detailTask?.deployedLink ? (
              <TouchableOpacity
                onPress={() => Linking.openURL(detailTask.deployedLink!)}
              >
                <Text style={styles.linkText}>
                  Deployed Link: {detailTask.deployedLink}
                </Text>
              </TouchableOpacity>
            ) : null}
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDetailTask(null)}
                style={styles.saveBtn}
              >
                <Text style={styles.saveBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Task Modal */}
      <Modal
        visible={Boolean(editingTask)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingTask(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
              <Text style={styles.modalTitle}>Update Task</Text>

              <View style={styles.editGap}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>PROJECT</Text>
                  <SelectModal
                    value={editProject}
                    options={editProjectOptions}
                    onChange={setEditProject}
                    title="Select Project"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>ASSIGNEE</Text>
                  <SelectModal
                    value={editAssignee}
                    options={editEmployeeOptions}
                    onChange={setEditAssignee}
                    title="Select Assignee"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>STATUS</Text>
                  <SelectModal
                    value={editStatus}
                    options={stageOptions}
                    onChange={setEditStatus}
                    title="Task Status"
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>DEADLINE</Text>
                  <DatePickerModal
                    value={editDeadlineDMY}
                    onChange={setEditDeadlineDMY}
                    placeholder="DD/MM/YYYY"
                    allowClear
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>DESCRIPTION</Text>
                  <TextInput
                    value={editDesc}
                    onChangeText={setEditDesc}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    testID="leader-edit-task-desc-input"
                    style={styles.textArea}
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setEditingTask(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveEdit}
                disabled={savingEdit}
                testID="leader-save-edit-task-btn"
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

      {/* Delete Task Confirmation Modal */}
      <Modal
        visible={Boolean(deleteTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteTarget(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Delete Task</Text>
            <Text style={styles.detailLine}>
              Remove this assigned task for {deleteTarget?.assignedTo?.name}?
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDeleteTarget(null)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmDelete}
                testID="leader-confirm-delete-task-btn"
                style={styles.dangerBtn}
              >
                <Text style={styles.dangerBtnText}>Delete</Text>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 13,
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
  subtitleText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
  },
  createBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 11,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: 10,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  formSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  cancelFormBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cancelFormText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  fieldGroup: {
    gap: 4,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: colors.textSecondary,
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
  attachTrigger: {
    height: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  attachTriggerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  attachList: {
    gap: 5,
    marginTop: 3,
  },
  attachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  attachFileName: {
    flex: 1,
    fontSize: 12,
    color: colors.textSecondary,
  },
  removeFileText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.dangerText,
  },
  assignBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.6,
  },
  assignBtnText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  logCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  logHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  logIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logHeaderCol: {
    flex: 1,
  },
  logTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  logSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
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
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  stageChipsRow: {
    gap: 7,
  },
  stageChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  stageChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stageChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  stageChipTextActive: {
    color: '#FFFFFF',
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
  taskCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  taskTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  taskMainTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '900',
    color: colors.primary,
  },
  taskInfoCol: {
    flex: 1,
    gap: 2,
  },
  assigneeName: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
  taskDescription: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textPrimary,
    lineHeight: 17,
  },
  projectTag: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 99,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  taskAttachWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  taskAttachPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  taskAttachName: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    maxWidth: 150,
  },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 9,
  },
  datesCol: {
    gap: 3,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 7,
  },
  editIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteGlyph: {
    fontSize: 12.5,
    fontWeight: '900',
    color: colors.dangerText,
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
    maxHeight: '86%',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  detailHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  detailLine: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  editGap: {
    gap: 10,
    marginTop: 6,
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
  dangerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: colors.dangerText,
  },
  dangerBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  retryBtn: {
    marginTop: 10,
  },
}));
