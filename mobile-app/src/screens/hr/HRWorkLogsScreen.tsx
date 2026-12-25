import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ClockIcon,
  CloseIcon,
  ShieldCheckIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { WorkLogEntry } from '../../services/mockEmployeeService';
import {
  getHRManagedUsersApi,
  getHRWorkLogsApi,
} from '../../services/api/hrApi';
import { HRWorkLogRecord } from '../../services/mockHRService';
import { colors } from '../../theme/colors';
import { formatDMY, getTodayISTKey, parseDMY, toYMD } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRWorkLogsScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  readOnlyNotice?: string;
  getWorkLogsFn?: (dateStr?: string, userId?: string) => Promise<HRWorkLogRecord[]>;
  getUsersFn?: () => Promise<
    { _id: string; name: string }[]
  >;
}

const getStatusStyle = (status?: string) => {
  switch (status) {
    case 'Completed':
      return { bg: '#ECFDF5', text: '#15803D' };
    case 'Blocked':
      return { bg: colors.dangerBg, text: colors.dangerText };
    case 'In Progress':
    default:
      return { bg: '#FFFBEB', text: '#B45309' };
  }
};

export const HRWorkLogsScreen: React.FC<HRWorkLogsScreenProps> = ({
  onShowToast,
  readOnlyNotice = 'Read-only access for HR — view employee activity logs only.',
  getWorkLogsFn = getHRWorkLogsApi,
  getUsersFn = getHRManagedUsersApi,
}) => {
  const styles = getStyles();
  const [selectedDate, setSelectedDate] = useState(getTodayISTKey());
  const [selectedUserId, setSelectedUserId] = useState('All');

  const dmyValue = (() => {
    const dt = new Date(`${selectedDate}T00:00:00`);
    return Number.isNaN(dt.getTime()) ? '' : formatDMY(dt);
  })();

  const [users, setUsers] = useState<{ _id: string; name: string }[]>([]);
  const [logs, setLogs] = useState<HRWorkLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detailContext, setDetailContext] = useState<{
    log: HRWorkLogRecord;
    entry: WorkLogEntry;
  } | null>(null);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [logList, userList] = await Promise.all([
          getWorkLogsFn(selectedDate, selectedUserId),
          getUsersFn(),
        ]);
        setLogs(logList);
        setUsers(userList);
      } catch (err: any) {
        const message = err?.message || 'Failed to load work logs';
        setError(message);
        onShowToast('error', message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedDate, selectedUserId, getWorkLogsFn, getUsersFn, onShowToast],
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalEntries = logs.reduce((acc, l) => acc + l.entries.length, 0);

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
        {/* Strictly read-only notice matching website AdminWorkLogsPage readOnly */}
        <View style={styles.readOnlyBanner} testID="hr-worklogs-readonly-banner">
          <ShieldCheckIcon size={16} color={colors.primary} />
          <Text style={styles.readOnlyText}>{readOnlyNotice}</Text>
        </View>

        {/* Controls */}
        <View style={styles.controlsRow}>
          <View style={styles.datePickerWrap}>
            <DatePickerModal
              value={dmyValue}
              onChange={dmy => {
                const parsed = parseDMY(dmy);
                if (parsed) setSelectedDate(toYMD(parsed));
              }}
              placeholder="Select Date"
            />
          </View>
          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              {totalEntries} {totalEntries === 1 ? 'Entry' : 'Entries'}
            </Text>
          </View>
        </View>

        {/* Employee filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setSelectedUserId('All')}
            testID="hr-worklogs-filter-All"
            style={[
              styles.chip,
              selectedUserId === 'All' && styles.chipActive,
            ]}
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
          {users.map(u => {
            const active = selectedUserId === u._id;
            return (
              <TouchableOpacity
                key={u._id}
                onPress={() => setSelectedUserId(u._id)}
                testID={`hr-worklogs-filter-${u._id}`}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {u.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Timeline */}
        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading activity logs...</Text>
          </View>
        ) : error && logs.length === 0 ? (
          <View style={styles.stateBox} testID="hr-worklogs-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadData()}
              testID="hr-worklogs-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : logs.length === 0 ? (
          <View style={styles.stateBox}>
            <ClockIcon size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No work logs found</Text>
            <Text style={styles.stateText}>
              No activity entries were submitted for {selectedDate}.
            </Text>
          </View>
        ) : (
          logs.map(log => (
            <View key={log._id} style={styles.userSection}>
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
                <View style={styles.userMeta}>
                  <Text style={styles.userName}>{log.user.name}</Text>
                  <Text style={styles.userSub}>
                    {log.user.position} • {log.user.department} ({log.user.employeeId})
                  </Text>
                </View>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {log.entries.length}
                  </Text>
                </View>
              </View>

              {log.entries.map(entry => {
                const st = getStatusStyle(entry.status);
                return (
                  <TouchableOpacity
                    key={entry._id}
                    activeOpacity={0.85}
                    onPress={() => setDetailContext({ log, entry })}
                    testID={`hr-worklog-entry-${entry._id}`}
                    style={styles.entryCard}
                  >
                    <View style={styles.entryTop}>
                      <View style={styles.timeBadge}>
                        <ClockIcon size={12} color={colors.primary} />
                        <Text style={styles.timeBadgeText}>
                          {entry.timeSlot}
                        </Text>
                      </View>
                      <View
                        style={[styles.statusBadge, { backgroundColor: st.bg }]}
                      >
                        <Text style={[styles.statusText, { color: st.text }]}>
                          {entry.status || 'In Progress'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.entryActivity}>{entry.activity}</Text>
                    <View style={styles.entryFooter}>
                      {entry.project?.name ? (
                        <View style={styles.tag}>
                          <Text style={styles.tagText}>
                            {entry.project.name}
                          </Text>
                        </View>
                      ) : null}
                      {entry.linkUrl ? (
                        <TouchableOpacity
                          onPress={() => {
                            Linking.openURL(entry.linkUrl!).catch(() =>
                              onShowToast('error', 'Unable to open link'),
                            );
                          }}
                        >
                          <Text style={styles.linkText}>View Reference →</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      {/* Read-only Detail Modal */}
      <Modal
        visible={Boolean(detailContext)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailContext(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Work Log Detail</Text>
              <TouchableOpacity onPress={() => setDetailContext(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailContext && (
              <View style={styles.modalBody}>
                <Text style={styles.detailName}>
                  {detailContext.log.user.name}
                </Text>
                <Text style={styles.detailSub}>
                  {detailContext.log.user.position} • {detailContext.log.date}
                </Text>
                <View style={styles.detailBlock}>
                  <Text style={styles.detailLabel}>Time Slot</Text>
                  <Text style={styles.detailVal}>
                    {detailContext.entry.timeSlot}
                  </Text>
                </View>
                <View style={styles.detailBlock}>
                  <Text style={styles.detailLabel}>Status</Text>
                  <Text style={styles.detailVal}>
                    {detailContext.entry.status || 'In Progress'}
                  </Text>
                </View>
                <View style={styles.detailBlock}>
                  <Text style={styles.detailLabel}>Project</Text>
                  <Text style={styles.detailVal}>
                    {detailContext.entry.project?.name || 'General'}
                  </Text>
                </View>
                <View style={styles.detailBlock}>
                  <Text style={styles.detailLabel}>Activity Description</Text>
                  <Text style={styles.detailDesc}>
                    {detailContext.entry.activity}
                  </Text>
                </View>
                {detailContext.entry.linkUrl ? (
                  <TouchableOpacity
                    onPress={() => {
                      Linking.openURL(detailContext.entry.linkUrl!).catch(() =>
                        onShowToast('error', 'Unable to open link'),
                      );
                    }}
                    style={styles.refBtn}
                  >
                    <Text style={styles.refBtnText}>Open Reference Link</Text>
                  </TouchableOpacity>
                ) : null}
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
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  readOnlyText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  datePickerWrap: { flex: 1 },
  summaryPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  summaryPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 12,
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
  stateText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  userSection: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  userHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '900', color: colors.primary },
  userMeta: { flex: 1 },
  userName: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  userSub: { fontSize: 11.5, color: colors.textSecondary },
  countBadge: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  countBadgeText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  entryCard: {
    backgroundColor: colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    gap: 6,
  },
  entryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  timeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  timeBadgeText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 },
  statusText: { fontSize: 10.5, fontWeight: '800' },
  entryActivity: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  entryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tag: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  linkText: { fontSize: 11.5, fontWeight: '800', color: colors.primary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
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
  modalTitle: { fontSize: 16.5, fontWeight: '900', color: colors.textPrimary },
  modalBody: { padding: 18, gap: 10 },
  detailName: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailSub: { fontSize: 12.5, color: colors.textSecondary },
  detailBlock: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  detailLabel: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  detailVal: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  detailDesc: { fontSize: 13.5, color: colors.textPrimary, lineHeight: 19 },
  refBtn: {
    marginTop: 4,
    backgroundColor: colors.primary,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  refBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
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
