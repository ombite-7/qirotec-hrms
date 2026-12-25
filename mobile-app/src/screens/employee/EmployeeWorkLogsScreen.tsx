import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { pick } from '@react-native-documents/picker';
import {
  CalendarIcon,
  CheckSquareIcon,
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
  addEmployeeWorkLogEntryApi,
  getEmployeeProjectsApi,
  getEmployeeTasksApi,
  getEmployeeWorkLogAvailabilityApi,
  getEmployeeWorkLogsApi,
  updateEmployeeWorkLogEntryApi,
  UploadableFilePart,
} from '../../services/api/employeeApi';
import {
  DailyWorkLogRecord,
  EmployeeProjectSummary,
  EmployeeTaskSummary,
  WORK_LOG_STATUSES,
  WORK_LOG_TIME_SLOTS,
  WorkLogEntry,
  WorkLogStatus,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import {
  convertDMYToYMD,
  formatDMY,
  getTodayISTKey,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeWorkLogsScreenProps {
  employeeName: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ADD_STATUS_OPTIONS: SelectOption<WorkLogStatus>[] = [
  { label: 'Completed', value: 'Completed' },
  { label: 'In Progress', value: 'In Progress' },
  { label: 'Error', value: 'Error' },
];

const EDIT_STATUS_OPTIONS: SelectOption<WorkLogStatus>[] = WORK_LOG_STATUSES.map(
  s => ({ label: s, value: s }),
);

const getInitials = (name?: string) => {
  if (!name) return 'EM';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const statusPillMeta = (status?: string) => {
  const styles = getStyles();
  switch (status) {
    case 'In Progress':
      return { bg: styles.pillProgressBg, text: styles.pillProgressText };
    case 'On Hold':
      return { bg: styles.pillHoldBg, text: styles.pillHoldText };
    case 'Error':
      return { bg: styles.pillErrorBg, text: styles.pillErrorText };
    default:
      return { bg: styles.pillPrimaryBg, text: styles.pillPrimaryText };
  }
};

export const EmployeeWorkLogsScreen: React.FC<EmployeeWorkLogsScreenProps> = ({
  employeeName,
  onShowToast,
}) => {
  const styles = getStyles();
  const [selectedDateDMY, setSelectedDateDMY] = useState(() =>
    formatDMY(`${getTodayISTKey()}T00:00:00`),
  );
  const selectedDateYMD =
    convertDMYToYMD(selectedDateDMY) || getTodayISTKey();

  const [logs, setLogs] = useState<DailyWorkLogRecord[]>([]);
  const [projects, setProjects] = useState<EmployeeProjectSummary[]>([]);
  const [myTasks, setMyTasks] = useState<EmployeeTaskSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logsError, setLogsError] = useState('');

  const [submittedTimeSlots, setSubmittedTimeSlots] = useState<string[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');

  // Add Log Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [logForm, setLogForm] = useState<{
    timeSlot: string;
    activity: string;
    projectId: string;
    taskId: string;
    linkUrl: string;
    files: UploadableFilePart[];
    status: WorkLogStatus;
  }>({
    timeSlot: WORK_LOG_TIME_SLOTS[0],
    activity: '',
    projectId: '',
    taskId: '',
    linkUrl: '',
    files: [],
    status: 'Completed',
  });
  const [submitLoading, setSubmitLoading] = useState(false);

  // Edit Log Modal State
  const [editingEntry, setEditingEntry] = useState<{
    userId: string;
    entryId: string;
  } | null>(null);
  const [editForm, setEditForm] = useState<{
    timeSlot: string;
    activity: string;
    projectId: string;
    taskId: string;
    linkUrl: string;
    status: WorkLogStatus;
  } | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  const fetchMeta = useCallback(async () => {
    try {
      const [projList, taskList] = await Promise.all([
        getEmployeeProjectsApi(),
        getEmployeeTasksApi(),
      ]);
      setProjects(projList);
      setMyTasks(taskList);
    } catch {
      // Keep UI usable even if optional dropdown data fails
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setLogsError('');
    try {
      const res = await getEmployeeWorkLogsApi({
        date: selectedDateYMD,
        fallbackUserName: employeeName,
      });
      setLogs(Array.isArray(res) ? res : []);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to fetch work logs';
      setLogs([]);
      setLogsError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [employeeName, onShowToast, selectedDateYMD]);

  const refreshAvailability = useCallback(async (dateYMD: string) => {
    setAvailabilityLoading(true);
    setAvailabilityError('');
    try {
      const res = await getEmployeeWorkLogAvailabilityApi(dateYMD);
      const slots = Array.isArray(res.submittedTimeSlots)
        ? res.submittedTimeSlots
        : [];
      setSubmittedTimeSlots(slots);
      setLogForm(current => ({
        ...current,
        timeSlot: slots.includes(current.timeSlot)
          ? WORK_LOG_TIME_SLOTS.find(s => !slots.includes(s)) || current.timeSlot
          : current.timeSlot,
      }));
    } catch (err) {
      setAvailabilityError(
        err instanceof Error
          ? err.message
          : 'Failed to fetch submitted time slots.',
      );
    } finally {
      setAvailabilityLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    setLoading(true);
    fetchLogs();
    refreshAvailability(selectedDateYMD);
  }, [fetchLogs, refreshAvailability, selectedDateYMD]);

  const openExternalUrl = (rawUrl: string) => {
    if (!rawUrl) return;
    const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    Linking.openURL(normalized).catch(() =>
      onShowToast('info', `Link: ${normalized}`),
    );
  };

  const handlePickFiles = async () => {
    try {
      const picked = await pick({ allowMultiSelection: true });
      const mapped: UploadableFilePart[] = picked.map(item => ({
        uri: item.uri,
        name: item.name || 'attachment',
        type: item.type || 'application/octet-stream',
      }));
      setLogForm(current => ({
        ...current,
        files: [...current.files, ...mapped],
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!message.toLowerCase().includes('cancel')) {
        onShowToast('error', 'Failed to pick attachment file.');
      }
    }
  };

  const handleRemoveFile = (index: number) => {
    setLogForm(current => ({
      ...current,
      files: current.files.filter((_, i) => i !== index),
    }));
  };

  const handleAddSubmit = async () => {
    if (!logForm.activity.trim()) {
      onShowToast('error', 'Please enter activity / work description.');
      return;
    }
    if (submittedTimeSlots.includes(logForm.timeSlot)) {
      onShowToast(
        'error',
        'This time slot has already been submitted for the selected date.',
      );
      return;
    }

    setSubmitLoading(true);
    try {
      await addEmployeeWorkLogEntryApi({
        date: selectedDateYMD,
        timeSlot: logForm.timeSlot,
        activity: logForm.activity,
        projectId: logForm.projectId || undefined,
        taskId: logForm.taskId || undefined,
        linkUrl: logForm.linkUrl || undefined,
        files: logForm.files,
        status: logForm.status,
      });

      onShowToast('success', 'Work log entry added successfully!');
      setShowAddModal(false);
      setLogForm(current => ({
        ...current,
        activity: '',
        projectId: '',
        taskId: '',
        linkUrl: '',
        files: [],
        status: 'Completed',
      }));
      await Promise.all([fetchLogs(), refreshAvailability(selectedDateYMD)]);
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to add work log entry',
      );
    } finally {
      setSubmitLoading(false);
    }
  };

  const openEditLog = (userLog: DailyWorkLogRecord, entry: WorkLogEntry) => {
    setEditingEntry({
      userId: userLog.user._id,
      entryId: entry._id,
    });
    setEditForm({
      timeSlot: entry.timeSlot || WORK_LOG_TIME_SLOTS[0],
      activity: entry.activity || '',
      projectId: entry.project?._id || '',
      taskId: entry.task?._id || '',
      linkUrl: entry.linkUrl || '',
      status: entry.status || 'Completed',
    });
  };

  const handleEditSubmit = async () => {
    if (!editingEntry || !editForm || !editForm.activity.trim()) {
      onShowToast('error', 'Please enter activity / work description.');
      return;
    }
    setEditLoading(true);
    try {
      await updateEmployeeWorkLogEntryApi(
        editingEntry.userId,
        editingEntry.entryId,
        {
          timeSlot: editForm.timeSlot,
          activity: editForm.activity,
          projectId: editForm.projectId,
          taskId: editForm.taskId,
          linkUrl: editForm.linkUrl,
          status: editForm.status,
        },
      );
      setEditingEntry(null);
      setEditForm(null);
      await fetchLogs();
      onShowToast('success', 'Work log entry updated successfully.');
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update work log entry',
      );
    } finally {
      setEditLoading(false);
    }
  };

  const allSlotsSubmitted = WORK_LOG_TIME_SLOTS.every(slot =>
    submittedTimeSlots.includes(slot),
  );
  const slotOptions: SelectOption<string>[] = WORK_LOG_TIME_SLOTS.map(slot => {
    const taken = submittedTimeSlots.includes(slot);
    return {
      label: taken ? `${slot} — Already Submitted` : slot,
      value: slot,
      disabled: taken,
    };
  });

  const activeTasks = myTasks.filter(t => t.status !== 'Completed');
  const activeProjects = projects.filter(p => p.status !== 'Completed');

  const addTaskOptions: SelectOption<string>[] = [
    { label: '-- General / No Specific Task --', value: '' },
    ...activeTasks.map(t => ({
      label: `${t.description.slice(0, 46)}${t.project?.name ? ` (${t.project.name})` : ''}`,
      value: t._id,
    })),
  ];

  const addProjectOptions: SelectOption<string>[] = [
    { label: '-- General Task (No Specific Project) --', value: '' },
    ...activeProjects.map(p => ({ label: p.name, value: p._id })),
  ];

  const editSlotOptions: SelectOption<string>[] = [
    ...WORK_LOG_TIME_SLOTS.map(slot => ({ label: slot, value: slot })),
    ...(editForm &&
    !WORK_LOG_TIME_SLOTS.includes(
      editForm.timeSlot as (typeof WORK_LOG_TIME_SLOTS)[number],
    )
      ? [{ label: editForm.timeSlot, value: editForm.timeSlot }]
      : []),
  ];

  const editProjectOptions: SelectOption<string>[] = [
    { label: 'General Project Work', value: '' },
    ...projects.map(p => ({ label: p.name, value: p._id })),
    ...(editForm?.projectId && !projects.some(p => p._id === editForm.projectId)
      ? [{ label: 'Previously selected project', value: editForm.projectId }]
      : []),
  ];

  const editTaskOptions: SelectOption<string>[] = [
    { label: 'General / No Specific Task', value: '' },
    ...myTasks.map(t => ({ label: t.description.slice(0, 50), value: t._id })),
    ...(editForm?.taskId && !myTasks.some(t => t._id === editForm.taskId)
      ? [{ label: 'Previously selected task', value: editForm.taskId }]
      : []),
  ];

  const flattenedEntries = logs.flatMap(userLog =>
    (userLog.entries || []).map(entry => ({ userLog, entry })),
  );
  const selectedAddTask = myTasks.find(t => t._id === logForm.taskId);

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchLogs();
              refreshAvailability(selectedDateYMD);
            }}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.headerBlock}>
          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => setShowAddModal(true)}
              activeOpacity={0.85}
              style={styles.logBtn}
            >
              <ClockIcon size={15} color="#FFFFFF" />
              <Text style={styles.logBtnText}>Log Hourly Activity</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setLoading(true);
                fetchLogs();
                refreshAvailability(selectedDateYMD);
              }}
              activeOpacity={0.8}
              style={styles.refreshBtn}
            >
              <RefreshIcon size={15} color={colors.primary} />
              <Text style={styles.refreshBtnText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Controls / Filters */}
        <View style={styles.controlsCard}>
          <View style={styles.controlField}>
            <View style={styles.controlLabelRow}>
              <CalendarIcon size={13} color={colors.secondary} />
              <Text style={styles.controlLabel}>SELECT DATE</Text>
            </View>
            <DatePickerModal
              value={selectedDateDMY}
              onChange={setSelectedDateDMY}
              placeholder="DD/MM/YYYY"
            />
          </View>

          <View style={styles.controlField}>
            <Text style={styles.controlLabel}>EMPLOYEE</Text>
            <View style={styles.employeeReadonlyBox}>
              <Text style={styles.employeeReadonlyText}>
                {employeeName || 'Employee'}
              </Text>
            </View>
          </View>

          <View style={styles.slotCounterBar}>
            <Text style={styles.slotCounterLabel}>Hourly Slots Submitted</Text>
            <View style={styles.slotCounterBadge}>
              <Text style={styles.slotCounterVal}>
                {submittedTimeSlots.length} / {WORK_LOG_TIME_SLOTS.length} slots
              </Text>
            </View>
          </View>
        </View>

        {/* Timeline Section */}
        <View style={styles.timelineCard}>
          <View style={styles.timelineHeader}>
            <View style={styles.timelineTitleRow}>
              <ClockIcon size={16} color={colors.primary} />
              <Text style={styles.timelineTitle}>
                Activity Log Timeline ({selectedDateYMD})
              </Text>
            </View>
          </View>

          {loading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Loading hourly activity logs...</Text>
            </View>
          ) : logsError ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{logsError}</Text>
              <TouchableOpacity
                onPress={() => {
                  setLoading(true);
                  fetchLogs();
                  refreshAvailability(selectedDateYMD);
                }}
                style={[styles.mockFileChip, styles.retryBtn]}
              >
                <RefreshIcon size={13} color={colors.primary} />
                <Text style={styles.mockFileText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : flattenedEntries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>
                No hourly activity entries found for {selectedDateYMD}.
              </Text>
            </View>
          ) : (
            <View style={styles.entriesGap}>
              {flattenedEntries.map(({ userLog, entry }, idx) => {
                const badge = statusPillMeta(entry.status);
                const imgs =
                  Array.isArray(entry.attachments) && entry.attachments.length > 0
                    ? entry.attachments
                    : entry.attachmentUrl
                      ? [entry.attachmentUrl]
                      : [];

                return (
                  <View
                    key={`${userLog._id}-${entry._id || idx}`}
                    style={styles.entryCard}
                  >
                    <View style={styles.entryTopRow}>
                      <View style={styles.slotPill}>
                        <Text style={styles.slotPillText}>{entry.timeSlot}</Text>
                      </View>
                      <View style={[styles.entryStatusPill, badge.bg]}>
                        <CheckSquareIcon size={11} color={colors.primary} />
                        <Text style={[styles.entryStatusText, badge.text]}>
                          {entry.status || 'Completed'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.entryUserRow}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {getInitials(userLog.user.name)}
                        </Text>
                      </View>
                      <View style={styles.entryUserCol}>
                        <Text style={styles.entryUserName}>
                          {userLog.user.name || 'Employee'}
                        </Text>
                        <Text style={styles.entryUserPos}>
                          {userLog.user.position || 'Developer'}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => openEditLog(userLog, entry)}
                        activeOpacity={0.8}
                        accessibilityLabel={`Edit work log for ${userLog.user.name || 'employee'}`}
                        style={styles.editBtn}
                      >
                        <PencilIcon size={13} color={colors.primary} />
                        <Text style={styles.editBtnText}>Edit</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.projectInfo}>
                      <Text style={styles.projectLabel}>
                        {entry.project?.name || 'General Project Work'}
                      </Text>
                      {Boolean(entry.task) && (
                        <View style={styles.taskBadge}>
                          <Text numberOfLines={2} style={styles.taskBadgeText}>
                            Task: {entry.task?.description}
                          </Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.activityBody}>{entry.activity}</Text>

                    {Boolean(entry.linkUrl) && (
                      <TouchableOpacity
                        onPress={() => openExternalUrl(entry.linkUrl || '')}
                        style={styles.linkBtn}
                      >
                        <ExternalLinkIcon size={12} color={colors.primary} />
                        <Text numberOfLines={1} style={styles.linkBtnText}>
                          {entry.linkUrl}
                        </Text>
                      </TouchableOpacity>
                    )}

                    {imgs.length > 0 && (
                      <View style={styles.attachRow}>
                        {imgs.map((imgUrl, imgIdx) => (
                          <TouchableOpacity
                            key={`${imgUrl}-${imgIdx}`}
                            onPress={() => openExternalUrl(imgUrl)}
                            style={styles.attachPill}
                          >
                            <ImageIcon size={12} color={colors.primary} />
                            <Text numberOfLines={1} style={styles.attachPillText}>
                              {imgUrl.split('/').pop() ||
                                `Screenshot ${imgIdx + 1}`}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Add Work Log Modal */}
      <Modal
        visible={showAddModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddModal(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconBox}>
                  <ClockIcon size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Log Hourly Activity</Text>
                  <Text style={styles.modalSub}>Record a 1-hour work update</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowAddModal(false)}
                accessibilityLabel="Close work log form"
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseGlyph}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.modalBody}
            >
              <View style={styles.formField}>
                <Text style={styles.formLabel}>
                  SELECT TIME SLOT <Text style={styles.reqStar}>*</Text>
                </Text>
                <SelectModal
                  title="Select Time Slot"
                  value={logForm.timeSlot}
                  options={slotOptions}
                  disabled={availabilityLoading || allSlotsSubmitted}
                  onChange={slot => setLogForm(f => ({ ...f, timeSlot: slot }))}
                />
                {Boolean(availabilityError) && (
                  <Text style={styles.errorText}>{availabilityError}</Text>
                )}
                {!availabilityError && availabilityLoading && (
                  <Text style={styles.hintText}>
                    Checking submitted time slots…
                  </Text>
                )}
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>
                  SELECT ASSIGNED TASK (OPTIONAL)
                </Text>
                <SelectModal
                  title="Select Assigned Task"
                  value={logForm.taskId}
                  options={addTaskOptions}
                  onChange={taskId => {
                    const selTask = myTasks.find(t => t._id === taskId);
                    setLogForm(f => ({
                      ...f,
                      taskId,
                      projectId: selTask?.project?._id || f.projectId,
                      linkUrl: selTask?.referenceUrl || f.linkUrl,
                    }));
                  }}
                />
                {Boolean(selectedAddTask?.referenceUrl) && (
                  <TouchableOpacity
                    onPress={() =>
                      openExternalUrl(selectedAddTask?.referenceUrl || '')
                    }
                    style={styles.refBanner}
                  >
                    <LinkIcon size={13} color="#2563EB" />
                    <Text style={styles.refBannerLabel}>Task Ref Link:</Text>
                    <Text numberOfLines={1} style={styles.refBannerUrl}>
                      {selectedAddTask?.referenceUrl}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>PROJECT (OPTIONAL)</Text>
                <SelectModal
                  title="Select Project"
                  value={logForm.projectId}
                  options={addProjectOptions}
                  onChange={projectId =>
                    setLogForm(f => ({ ...f, projectId }))
                  }
                />
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>
                  VERCEL / LIVE DEPLOYMENT LINK (OPTIONAL)
                </Text>
                <TextInput
                  value={logForm.linkUrl}
                  onChangeText={linkUrl => setLogForm(f => ({ ...f, linkUrl }))}
                  placeholder="https://my-app.vercel.app or https://github.com/..."
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  keyboardType="url"
                  style={styles.input}
                />
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>
                  IMAGE / SCREENSHOT ATTACHMENTS
                </Text>
                <View style={styles.mockFileRow}>
                  <TouchableOpacity
                    onPress={handlePickFiles}
                    style={styles.mockFileChip}
                  >
                    <ImageIcon size={12} color={colors.primary} />
                    <Text style={styles.mockFileText}>+ Choose Screenshots</Text>
                  </TouchableOpacity>
                  {logForm.files.map((file, index) => (
                    <TouchableOpacity
                      key={`${file.name}-${index}`}
                      onPress={() => handleRemoveFile(index)}
                      style={[styles.mockFileChip, styles.mockFileChipActive]}
                    >
                      <ImageIcon size={12} color="#FFFFFF" />
                      <Text
                        style={[styles.mockFileText, styles.mockFileTextActive]}
                      >
                        {file.name} ✕
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {logForm.files.length > 0 && (
                  <Text style={styles.selectedFilesHint}>
                    {logForm.files.length} screenshot(s) selected:{' '}
                    {logForm.files.map(f => f.name).join(', ')}
                  </Text>
                )}
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>
                  ACTIVITY / WORK DESCRIPTION <Text style={styles.reqStar}>*</Text>
                </Text>
                <TextInput
                  multiline
                  value={logForm.activity}
                  onChangeText={activity =>
                    setLogForm(f => ({ ...f, activity }))
                  }
                  placeholder="What task or work did you perform during this 1-hour interval?"
                  placeholderTextColor={colors.textMuted}
                  textAlignVertical="top"
                  style={styles.textarea}
                />
              </View>

              <View style={styles.formField}>
                <Text style={styles.formLabel}>STATUS</Text>
                <SelectModal
                  title="Select Status"
                  value={logForm.status}
                  options={ADD_STATUS_OPTIONS}
                  onChange={status => setLogForm(f => ({ ...f, status }))}
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  onPress={() => setShowAddModal(false)}
                  style={styles.cancelBtn}
                  disabled={submitLoading}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleAddSubmit}
                  style={[
                    styles.saveBtn,
                    submitLoading && styles.disabledBtn,
                  ]}
                  disabled={submitLoading}
                >
                  <Text style={styles.saveBtnText}>
                    {submitLoading ? 'Saving...' : 'Save Work Log'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit Activity Log Modal */}
      <Modal
        visible={Boolean(editingEntry && editForm)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditingEntry(null);
          setEditForm(null);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Edit Activity Log</Text>
                <Text style={styles.modalSub}>Update this work log entry.</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setEditingEntry(null);
                  setEditForm(null);
                }}
                accessibilityLabel="Close edit work log form"
                style={styles.modalCloseBtn}
              >
                <Text style={styles.modalCloseGlyph}>✕</Text>
              </TouchableOpacity>
            </View>

            {editForm && (
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.modalBody}
              >
                <View style={styles.formField}>
                  <Text style={styles.formLabel}>TIME SLOT</Text>
                  <SelectModal
                    title="Time Slot"
                    value={editForm.timeSlot}
                    options={editSlotOptions}
                    onChange={timeSlot =>
                      setEditForm(curr => (curr ? { ...curr, timeSlot } : curr))
                    }
                  />
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>
                    ACTIVITY / WORK DESCRIPTION
                  </Text>
                  <TextInput
                    multiline
                    value={editForm.activity}
                    onChangeText={activity =>
                      setEditForm(curr => (curr ? { ...curr, activity } : curr))
                    }
                    textAlignVertical="top"
                    style={styles.textarea}
                  />
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>PROJECT</Text>
                  <SelectModal
                    title="Project"
                    value={editForm.projectId}
                    options={editProjectOptions}
                    onChange={projectId =>
                      setEditForm(curr =>
                        curr ? { ...curr, projectId } : curr,
                      )
                    }
                  />
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>ASSIGNED TASK</Text>
                  <SelectModal
                    title="Assigned Task"
                    value={editForm.taskId}
                    options={editTaskOptions}
                    onChange={taskId =>
                      setEditForm(curr => (curr ? { ...curr, taskId } : curr))
                    }
                  />
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>
                    VERCEL / LIVE DEPLOYMENT LINK
                  </Text>
                  <TextInput
                    value={editForm.linkUrl}
                    onChangeText={linkUrl =>
                      setEditForm(curr => (curr ? { ...curr, linkUrl } : curr))
                    }
                    placeholder="https://..."
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="url"
                    style={styles.input}
                  />
                </View>

                <View style={styles.formField}>
                  <Text style={styles.formLabel}>STATUS</Text>
                  <SelectModal
                    title="Status"
                    value={editForm.status}
                    options={EDIT_STATUS_OPTIONS}
                    onChange={status =>
                      setEditForm(curr => (curr ? { ...curr, status } : curr))
                    }
                  />
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    onPress={() => {
                      setEditingEntry(null);
                      setEditForm(null);
                    }}
                    style={styles.cancelBtn}
                    disabled={editLoading}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleEditSubmit}
                    style={[
                      styles.saveBtn,
                      editLoading && styles.disabledBtn,
                    ]}
                    disabled={editLoading}
                  >
                    <Text style={styles.saveBtnText}>
                      {editLoading ? 'Saving...' : 'Save Changes'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            )}
          </View>
        </KeyboardAvoidingView>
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
  headerBlock: {
    gap: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.7,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  logBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 11,
  },
  logBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  refreshBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  controlsCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  controlField: {
    gap: 6,
  },
  controlLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  controlLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.7,
  },
  employeeReadonlyBox: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  employeeReadonlyText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.primary,
  },
  slotCounterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  slotCounterLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  slotCounterBadge: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  slotCounterVal: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.primary,
  },
  timelineCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  timelineHeader: {
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: '#F8FAFC',
  },
  timelineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  timelineTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptyBox: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.secondary,
    textAlign: 'center',
  },
  entriesGap: {
    padding: 12,
    gap: 10,
  },
  entryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
  },
  entryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  slotPill: {
    backgroundColor: 'rgba(18, 99, 126, 0.09)',
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  slotPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primary,
  },
  entryStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  entryStatusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pillPrimaryBg: { backgroundColor: '#E6F4F7' },
  pillPrimaryText: { color: colors.primary },
  pillProgressBg: { backgroundColor: '#F0F9FF' },
  pillProgressText: { color: '#0369A1' },
  pillHoldBg: { backgroundColor: '#FFFBEB' },
  pillHoldText: { color: '#B45309' },
  pillErrorBg: { backgroundColor: '#FFF1F2' },
  pillErrorText: { color: '#BE123C' },
  entryUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  entryUserCol: {
    flex: 1,
  },
  entryUserName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  entryUserPos: {
    fontSize: 10.5,
    color: colors.textSecondary,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    backgroundColor: 'rgba(18, 99, 126, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  projectInfo: {
    gap: 4,
  },
  projectLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  taskBadge: {
    backgroundColor: 'rgba(18, 99, 126, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  taskBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  activityBody: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 19,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(18, 99, 126, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  linkBtnText: {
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
  attachPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: 200,
  },
  attachPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 14,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '90%',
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
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  modalSub: {
    fontSize: 11.5,
    color: colors.secondary,
  },
  modalCloseBtn: {
    padding: 6,
    borderRadius: 8,
  },
  modalCloseGlyph: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.secondary,
  },
  modalBody: {
    padding: 18,
    gap: 14,
  },
  formField: {
    gap: 6,
  },
  formLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.secondary,
    letterSpacing: 0.6,
  },
  reqStar: {
    color: colors.dangerText,
  },
  hintText: {
    fontSize: 11.5,
    color: colors.secondary,
  },
  errorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.dangerText,
  },
  refBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  refBannerLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2563EB',
  },
  refBannerUrl: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
    textDecorationLine: 'underline',
  },
  input: {
    height: 44,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
  },
  textarea: {
    minHeight: 92,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
  },
  mockFileRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mockFileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  mockFileChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  mockFileText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
  mockFileTextActive: {
    color: '#FFFFFF',
  },
  selectedFilesHint: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.secondary,
  },
  saveBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  retryBtn: {
    marginTop: 10,
  },
}));
