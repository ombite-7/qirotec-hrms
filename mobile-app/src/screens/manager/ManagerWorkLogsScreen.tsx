import React, { useCallback, useEffect, useState } from 'react';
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
  ClockIcon,
  CloseIcon,
  EditIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { WorkLogEntry } from '../../services/mockEmployeeService';
import { HRWorkLogRecord } from '../../services/mockHRService';
import {
  getManagerWorkLogProjectsApi,
  getManagerWorkLogsApi,
  getManagerWorkLogUsersApi,
  updateManagerWorkLogEntryApi,
} from '../../services/api/managerApi';
import { colors } from '../../theme/colors';
import { formatDMY, getTodayISTKey, parseDMY, toYMD } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface ManagerWorkLogsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getWorkLogsFn?: (
    dateStr?: string,
    userId?: string,
  ) => Promise<HRWorkLogRecord[]>;
  getUsersFn?: () => Promise<{ _id: string; name: string }[]>;
  getProjectsFn?: () => Promise<{ _id: string; name: string }[]>;
  updateWorkLogEntryFn?: (
    userId: string,
    entryId: string,
    payload: {
      timeSlot: string;
      activity: string;
      projectId?: string;
      status: WorkLogEntry['status'];
      linkUrl?: string;
    },
  ) => Promise<WorkLogEntry>;
}

const TIME_SLOTS = [
  '09:30 AM - 10:30 AM',
  '10:30 AM - 11:30 AM',
  '11:30 AM - 12:30 PM',
  '12:30 PM - 01:30 PM',
  '01:30 PM - 02:30 PM',
  '02:30 PM - 03:30 PM',
  '03:30 PM - 04:30 PM',
  '04:30 PM - 05:30 PM',
  '05:30 PM - 06:30 PM',
  '06:30 PM - 07:30 PM',
  '07:30 PM - 08:30 PM',
];

const ENTRY_STATUSES = ['Completed', 'In Progress', 'On Hold', 'Error'] as const;

const getStatusStyle = (status?: string) => {
  if (status === 'Completed') return { bg: '#ECFDF5', text: '#15803D' };
  if (status === 'Error') return { bg: colors.dangerBg, text: colors.dangerText };
  return { bg: '#FFFBEB', text: '#B45309' };
};

export const ManagerWorkLogsScreen: React.FC<ManagerWorkLogsScreenProps> = ({
  onShowToast,
  getWorkLogsFn = getManagerWorkLogsApi,
  getUsersFn = getManagerWorkLogUsersApi,
  getProjectsFn = getManagerWorkLogProjectsApi,
  updateWorkLogEntryFn = updateManagerWorkLogEntryApi,
}) => {
  const styles = getStyles();
  const [selectedDate, setSelectedDate] = useState(getTodayISTKey());
  const [selectedUserId, setSelectedUserId] = useState('All');

  const [users, setUsers] = useState<{ _id: string; name: string }[]>([]);
  const [projects, setProjects] = useState<{ _id: string; name: string }[]>([]);
  const [logs, setLogs] = useState<HRWorkLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editContext, setEditContext] = useState<{
    userId: string;
    userName: string;
    entry: WorkLogEntry;
  } | null>(null);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0]);
  const [activity, setActivity] = useState('');
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<(typeof ENTRY_STATUSES)[number]>('Completed');
  const [linkUrl, setLinkUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [logList, userList, projList] = await Promise.all([
          getWorkLogsFn(selectedDate, selectedUserId),
          getUsersFn(),
          getProjectsFn(),
        ]);
        setLogs(logList);
        setUsers(userList);
        setProjects(projList);
      } catch (err: any) {
        const message = err?.message || 'Failed to load work logs';
        setError(message);
        onShowToast('error', message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedDate, selectedUserId, getWorkLogsFn, getUsersFn, getProjectsFn, onShowToast],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const dmyValue = (() => {
    const dt = new Date(`${selectedDate}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? '' : formatDMY(dt);
  })();

  const openEditModal = (userId: string, userName: string, entry: WorkLogEntry) => {
    setEditContext({ userId, userName, entry });
    setTimeSlot(entry.timeSlot);
    setActivity(entry.activity);
    setProjectId(entry.project?._id || '');
    setStatus(
      entry.status === 'Completed' ||
        entry.status === 'On Hold' ||
        entry.status === 'Error'
        ? entry.status
        : 'In Progress',
    );
    setLinkUrl(entry.linkUrl || '');
    setFormError('');
  };

  const handleSaveEdit = async () => {
    if (!editContext) return;
    setFormError('');
    if (!activity.trim()) {
      setFormError('Activity description is required.');
      return;
    }
    setSaving(true);
    try {
      await updateWorkLogEntryFn(
        editContext.userId,
        editContext.entry._id,
        {
          timeSlot,
          activity: activity.trim(),
          projectId: projectId || undefined,
          status,
          linkUrl: linkUrl.trim() || undefined,
        },
      );
      setEditContext(null);
      onShowToast('success', 'Work log entry updated');
      await loadData(true);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to update work log');
    } finally {
      setSaving(false);
    }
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
            onRefresh={() => loadData(true)}
            tintColor={colors.primary}
          />
        }
      >
        <DatePickerModal
          value={dmyValue}
          onChange={dmy => {
            const parsed = parseDMY(dmy);
            if (parsed) setSelectedDate(toYMD(parsed));
          }}
          placeholder="Select Log Date"
        />

        <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setSelectedUserId('All')}
            style={[styles.chip, selectedUserId === 'All' && styles.chipActive]}
          >
            <Text
              style={[
                styles.chipText,
                selectedUserId === 'All' && styles.chipTextActive,
              ]}
            >
              All Employees
            </Text>
          </TouchableOpacity>
          {users.map(u => (
            <TouchableOpacity
              key={u._id}
              onPress={() => setSelectedUserId(u._id)}
              style={[styles.chip, selectedUserId === u._id && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  selectedUserId === u._id && styles.chipTextActive,
                ]}
              >
                {u.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading work activity logs...</Text>
          </View>
        ) : error && logs.length === 0 ? (
          <View style={styles.stateBox} testID="manager-worklogs-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadData()}
              testID="manager-worklogs-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : logs.length === 0 ? (
          <View style={styles.stateBox}>
            <ClockIcon size={32} color={colors.textMuted} />
            <Text style={styles.stateText}>
              No work logs submitted for {selectedDate}.
            </Text>
          </View>
        ) : (
          logs.map(log => (
            <View key={log._id} style={styles.userCard}>
              <View style={styles.userHeader}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {log.user.name
                      .split(' ')
                      .map(n => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </Text>
                </View>
                <View style={styles.userMain}>
                  <Text style={styles.userName}>{log.user.name}</Text>
                  <Text style={styles.userSub}>
                    {log.user.position} • {log.user.department}
                  </Text>
                </View>
              </View>

              {log.entries.map(entry => {
                const st = getStatusStyle(entry.status);
                return (
                  <View key={entry._id} style={styles.entryCard}>
                    <View style={styles.entryTop}>
                      <View style={styles.timeRow}>
                        <ClockIcon size={12} color={colors.primary} />
                        <Text style={styles.timeText}>{entry.timeSlot}</Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: st.bg }]}>
                        <Text style={[styles.badgeText, { color: st.text }]}>
                          {entry.status || 'In Progress'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.activityText}>{entry.activity}</Text>
                    <View style={styles.entryFooter}>
                      {entry.project?.name ? (
                        <View style={styles.tag}>
                          <Text style={styles.tagText}>{entry.project.name}</Text>
                        </View>
                      ) : (
                        <View />
                      )}
                      <View style={styles.footerActions}>
                        {entry.linkUrl ? (
                          <TouchableOpacity
                            onPress={() => {
                              Linking.openURL(entry.linkUrl!).catch(() =>
                                onShowToast('error', 'Unable to open link'),
                              );
                            }}
                          >
                            <Text style={styles.linkText}>Link ↗</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() =>
                            openEditModal(log.user._id, log.user.name, entry)
                          }
                          testID={`mgr-worklog-edit-${entry._id}`}
                          style={styles.editBtn}
                        >
                          <EditIcon size={12} color={colors.primary} />
                          <Text style={styles.editBtnText}>Edit</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      {/* Edit Work Log Entry Modal */}
      <Modal
        visible={Boolean(editContext)}
        transparent
        animationType="slide"
        onRequestClose={() => setEditContext(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Edit Work Log Entry</Text>
              <TouchableOpacity onPress={() => setEditContext(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={styles.modalBody}>
              <Text style={styles.detailSub}>{editContext?.userName}</Text>
              {formError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{formError}</Text>
                </View>
              ) : null}

              <Text style={styles.label}>Time Slot</Text>
              <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                {TIME_SLOTS.map(slot => (
                  <TouchableOpacity
                    key={slot}
                    onPress={() => setTimeSlot(slot)}
                    style={[styles.chip, timeSlot === slot && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        timeSlot === slot && styles.chipTextActive,
                      ]}
                    >
                      {slot}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <Text style={styles.label}>Project</Text>
              <View style={styles.wrap}>
                {projects.map(p => (
                  <TouchableOpacity
                    key={p._id}
                    onPress={() => setProjectId(projectId === p._id ? '' : p._id)}
                    style={[styles.chip, projectId === p._id && styles.chipActive]}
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
              </View>

              <Text style={styles.label}>Status</Text>
              <View style={styles.wrap}>
                {ENTRY_STATUSES.map(st => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatus(st)}
                    style={[styles.chip, status === st && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        status === st && styles.chipTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Activity *</Text>
              <TextInput
                value={activity}
                onChangeText={setActivity}
                multiline
                testID="mgr-worklog-edit-activity"
                style={[styles.input, styles.textArea]}
              />

              <Text style={styles.label}>Reference Link (optional)</Text>
              <TextInput
                value={linkUrl}
                onChangeText={setLinkUrl}
                autoCapitalize="none"
                placeholder="https://..."
                placeholderTextColor={colors.textMuted}
                style={styles.input}
              />

              <TouchableOpacity
                onPress={handleSaveEdit}
                disabled={saving}
                testID="mgr-worklog-edit-save"
                style={styles.saveBtn}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircleIcon size={16} color="#FFFFFF" />
                    <Text style={styles.saveBtnText}>Save Entry</Text>
                  </>
                )}
              </TouchableOpacity>
              <View style={styles.modalPad} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 10 },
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
  stateBox: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  stateText: { fontSize: 13, color: colors.textSecondary },
  userCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 9,
  },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '900', color: colors.primary },
  userMain: { flex: 1 },
  userName: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  userSub: { fontSize: 11.5, color: colors.textSecondary },
  entryCard: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    gap: 6,
  },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  activityText: { fontSize: 13, color: colors.textPrimary, lineHeight: 18 },
  entryFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tag: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  footerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editBtnText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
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
  detailSub: { fontSize: 12.5, color: colors.textSecondary, marginBottom: 6 },
  errorBox: { backgroundColor: colors.dangerBg, borderRadius: 10, padding: 9, marginBottom: 6 },
  errorText: { fontSize: 12, fontWeight: '700', color: colors.dangerText },
  label: { fontSize: 12, fontWeight: '800', color: colors.textSecondary, marginTop: 9, marginBottom: 4 },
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
  saveBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  modalPad: { height: 22 },
  retryBtn: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.primary,
  },
  retryBtnText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF' },
}));
