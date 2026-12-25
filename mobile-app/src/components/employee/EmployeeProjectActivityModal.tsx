import React, { useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CalendarIcon,
  ClockIcon,
  ExternalLinkIcon,
  FileTextIcon,
} from '../common/AppIcons';
import { DatePickerModal } from '../common/DatePickerModal';
import { SelectModal, SelectOption } from '../common/SelectModal';
import { getEmployeeWorkLogsApi } from '../../services/api/employeeApi';
import {
  DailyWorkLogRecord,
  EmployeeProjectSummary,
  WORK_LOG_STATUSES,
  WorkLogEntry,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import {
  convertDMYToYMD,
  formatISTDMY,
  formatTime12h,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeProjectActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: EmployeeProjectSummary | null;
}

interface FlattenedProjectEntry extends WorkLogEntry {
  date: string;
  user: DailyWorkLogRecord['user'];
}

const STATUS_FILTER_OPTIONS: SelectOption<string>[] = [
  { label: 'All statuses', value: 'all' },
  ...WORK_LOG_STATUSES.map(status => ({ label: status, value: status })),
];

const getInitials = (name?: string) => {
  if (!name) return 'EM';
  const parts = name.trim().split(' ');
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const getEntryTimestamp = (entry: FlattenedProjectEntry): number => {
  const createdAt = entry.createdAt ? new Date(entry.createdAt).getTime() : NaN;
  if (Number.isFinite(createdAt)) return createdAt;
  const startTime = String(entry.timeSlot || '').split('-')[0].trim();
  const fallback = new Date(`${entry.date || ''} ${startTime}`).getTime();
  return Number.isFinite(fallback) ? fallback : 0;
};

const formatEntryDateTime = (entry: FlattenedProjectEntry): string => {
  if (entry.createdAt) {
    return `${formatISTDMY(entry.createdAt)} · ${formatTime12h(entry.createdAt)}`;
  }
  return `${entry.date || 'Date not recorded'}${entry.timeSlot ? ` · ${entry.timeSlot}` : ''}`;
};

const statusBadgeStyle = (status?: string) => {
  const styles = getStyles();
  switch (status) {
    case 'Completed':
      return { bg: styles.statusCompletedBg, text: styles.statusCompletedText };
    case 'In Progress':
      return { bg: styles.statusProgressBg, text: styles.statusProgressText };
    case 'Error':
      return { bg: styles.statusErrorBg, text: styles.statusErrorText };
    case 'On Hold':
      return { bg: styles.statusHoldBg, text: styles.statusHoldText };
    default:
      return { bg: styles.statusDefaultBg, text: styles.statusDefaultText };
  }
};

export const EmployeeProjectActivityModal: React.FC<
  EmployeeProjectActivityModalProps
> = ({ isOpen, onClose, project }) => {
  const styles = getStyles();
  const [logs, setLogs] = useState<DailyWorkLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activityStatus, setActivityStatus] = useState('all');
  const [fromDateDMY, setFromDateDMY] = useState('');
  const [toDateDMY, setToDateDMY] = useState('');

  const projectId = project?._id || '';

  useEffect(() => {
    if (!isOpen) return;
    if (!projectId) {
      setError('Project ID is unavailable, so its activity logs cannot be loaded.');
      return;
    }

    let cancelled = false;
    setLogs([]);
    setError('');
    setLoading(true);
    setActivityStatus('all');
    setFromDateDMY('');
    setToDateDMY('');

    getEmployeeWorkLogsApi({ projectId, date: 'all' })
      .then(response => {
        if (!cancelled) {
          setLogs(Array.isArray(response) ? response : []);
        }
      })
      .catch(err => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Failed to load project activity.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, projectId]);

  const projectEntries = useMemo<FlattenedProjectEntry[]>(() => {
    return logs
      .flatMap(userLog =>
        (userLog.entries || []).map(entry => ({
          ...entry,
          date: userLog.date,
          user: userLog.user,
        })),
      )
      .sort((first, second) => getEntryTimestamp(second) - getEntryTimestamp(first));
  }, [logs]);

  const fromDateYMD = convertDMYToYMD(fromDateDMY);
  const toDateYMD = convertDMYToYMD(toDateDMY);

  const filteredEntries = useMemo(() => {
    return projectEntries.filter(entry => {
      if (activityStatus !== 'all' && entry.status !== activityStatus) return false;
      if (fromDateYMD && entry.date < fromDateYMD) return false;
      if (toDateYMD && entry.date > toDateYMD) return false;
      return true;
    });
  }, [activityStatus, fromDateYMD, projectEntries, toDateYMD]);

  if (!isOpen || !project) return null;

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <FileTextIcon size={20} color={colors.primary} />
              </View>
              <View style={styles.headerTextWrap}>
                <Text numberOfLines={1} style={styles.title}>
                  {project.name || 'Project activity'}
                </Text>
                <View style={styles.statusRow}>
                  <Text style={styles.statusLabel}>Project status</Text>
                  <View style={styles.projStatusBadge}>
                    <Text style={styles.projStatusText}>
                      {project.status || 'Not set'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityLabel="Close project activity logs"
              style={styles.closeBtn}
            >
              <Text style={styles.closeGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Filter Card */}
            <View style={styles.filterCard}>
              <View style={styles.filterField}>
                <Text style={styles.filterLabel}>Work-log status</Text>
                <SelectModal
                  compact
                  title="Work-log status"
                  value={activityStatus}
                  options={STATUS_FILTER_OPTIONS}
                  onChange={setActivityStatus}
                />
              </View>

              <View style={styles.filterDateRow}>
                <View style={styles.filterDateCol}>
                  <View style={styles.dateLabelRow}>
                    <CalendarIcon size={12} color={colors.textSecondary} />
                    <Text style={styles.filterLabel}>From date</Text>
                  </View>
                  <DatePickerModal
                    value={fromDateDMY}
                    onChange={setFromDateDMY}
                    placeholder="DD/MM/YYYY"
                    allowClear
                  />
                </View>

                <View style={styles.filterDateCol}>
                  <View style={styles.dateLabelRow}>
                    <CalendarIcon size={12} color={colors.textSecondary} />
                    <Text style={styles.filterLabel}>To date</Text>
                  </View>
                  <DatePickerModal
                    value={toDateDMY}
                    onChange={setToDateDMY}
                    placeholder="DD/MM/YYYY"
                    allowClear
                  />
                </View>
              </View>
            </View>

            {/* Count Header */}
            <View style={styles.countBar}>
              <Text style={styles.countCaption}>Showing saved work-log activity</Text>
              <Text style={styles.countVal}>
                {filteredEntries.length}{' '}
                {filteredEntries.length === 1 ? 'entry' : 'entries'}
              </Text>
            </View>

            {/* States */}
            {loading ? (
              <View style={styles.stateBox}>
                <Text style={styles.stateText}>Loading project activity…</Text>
              </View>
            ) : error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : filteredEntries.length === 0 ? (
              <View style={styles.emptyBox}>
                <FileTextIcon size={28} color={colors.textMuted} />
                <Text style={styles.emptyTitle}>
                  {projectEntries.length
                    ? 'No entries match these filters'
                    : 'No work-log activity yet'}
                </Text>
                <Text style={styles.emptySub}>
                  {projectEntries.length
                    ? 'Adjust the date or status filters to see other saved entries.'
                    : 'No employee work-log entries have been recorded for this project.'}
                </Text>
              </View>
            ) : (
              <View style={styles.listGap}>
                {filteredEntries.map((entry, idx) => {
                  const badge = statusBadgeStyle(entry.status);
                  return (
                    <View
                      key={entry._id || `${entry.date}-${idx}`}
                      style={styles.entryCard}
                    >
                      <View style={styles.entryTop}>
                        <View style={styles.userRow}>
                          <View style={styles.avatar}>
                            <Text style={styles.avatarText}>
                              {getInitials(entry.user?.name)}
                            </Text>
                          </View>
                          <View>
                            <Text style={styles.userName}>
                              {entry.user?.name || 'Employee'}
                            </Text>
                            <Text style={styles.updatedBy}>Updated by</Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.timeMetaRow}>
                        <View style={styles.metaChip}>
                          <ClockIcon size={12} color={colors.textSecondary} />
                          <Text style={styles.metaChipText}>
                            {formatEntryDateTime(entry)}
                          </Text>
                        </View>
                        {Boolean(entry.timeSlot) && (
                          <View style={styles.metaChip}>
                            <Text style={styles.metaChipText}>
                              Work slot: {entry.timeSlot}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.pillsRow}>
                        <View style={styles.workLogPill}>
                          <Text style={styles.workLogPillText}>Work log</Text>
                        </View>
                        <View style={[styles.statusPill, badge.bg]}>
                          <Text style={[styles.statusPillText, badge.text]}>
                            Work-log status: {entry.status || 'Not recorded'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.taskBox}>
                        <Text style={styles.microLabel}>TASK NAME</Text>
                        <Text style={styles.taskNameText}>
                          {entry.task?.description || 'No task linked'}
                        </Text>
                      </View>

                      <View style={styles.activityBlock}>
                        <Text style={styles.microLabel}>ACTIVITY DESCRIPTION</Text>
                        <Text style={styles.activityText}>
                          {entry.activity || 'No description recorded'}
                        </Text>
                      </View>

                      {Boolean(entry.linkUrl) && (
                        <TouchableOpacity
                          onPress={() => {
                            const url = entry.linkUrl || '';
                            const normalized = url.startsWith('http')
                              ? url
                              : `https://${url}`;
                            Linking.openURL(normalized).catch(() => {});
                          }}
                          style={styles.linkPill}
                        >
                          <ExternalLinkIcon size={12} color={colors.primary} />
                          <Text numberOfLines={1} style={styles.linkPillText}>
                            {entry.linkUrl}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 14,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusLabel: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  projStatusBadge: {
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  projStatusText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
  },
  closeGlyph: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  filterCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 10,
  },
  filterField: {
    gap: 5,
  },
  filterLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterDateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  filterDateCol: {
    flex: 1,
    gap: 5,
  },
  dateLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  countBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countCaption: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  countVal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  stateBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 28,
    alignItems: 'center',
  },
  stateText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  errorBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECDD3',
    backgroundColor: '#FFF1F2',
    padding: 20,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#BE123C',
    textAlign: 'center',
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
    padding: 26,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
  },
  listGap: {
    gap: 10,
  },
  entryCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  entryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  userName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  updatedBy: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  timeMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  workLogPill: {
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  workLogPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusCompletedBg: { backgroundColor: '#ECFDF5' },
  statusCompletedText: { color: '#047857' },
  statusProgressBg: { backgroundColor: '#F0F9FF' },
  statusProgressText: { color: '#0369A1' },
  statusErrorBg: { backgroundColor: '#FFF1F2' },
  statusErrorText: { color: '#BE123C' },
  statusHoldBg: { backgroundColor: '#FFFBEB' },
  statusHoldText: { color: '#B45309' },
  statusDefaultBg: { backgroundColor: colors.elevated },
  statusDefaultText: { color: '#4B5563' },
  taskBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  microLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.6,
  },
  taskNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  activityBlock: {
    gap: 3,
  },
  activityText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 19,
  },
  linkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(18, 99, 126, 0.08)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  linkPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
    maxWidth: 240,
  },
}));
