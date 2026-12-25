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
  CheckSquareIcon,
  CloseIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../../components/common/AppIcons';
import {
  ADMIN_TASK_STATUSES,
  AdminTaskRecord,
} from '../../services/mockAdminService';
import { getAdminTasksApi } from '../../services/api/adminApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminTasksScreenProps {
  initialStatus?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getTasksFn?: () => Promise<AdminTaskRecord[]>;
}

export const AdminTasksScreen: React.FC<AdminTasksScreenProps> = ({
  initialStatus = 'All',
  onShowToast,
  getTasksFn = getAdminTasksApi,
}) => {
  const styles = getStyles();
  const [tasks, setTasks] = useState<AdminTaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus || 'All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [detailTask, setDetailTask] = useState<AdminTaskRecord | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatus || 'All');
  }, [initialStatus]);

  const loadTasks = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const list = await getTasksFn();
        setTasks(list);
      } catch (err: any) {
        const message = err?.message || 'Failed to load tasks';
        setError(message);
        onShowToast('error', message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getTasksFn, onShowToast],
  );

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const projects = useMemo(
    () => ['All', ...Array.from(new Set(tasks.map(t => t.projectName)))],
    [tasks],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter(t => {
      if (q) {
        const match =
          t.title.toLowerCase().includes(q) ||
          t.assigneeName.toLowerCase().includes(q) ||
          t.projectName.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (projectFilter !== 'All' && t.projectName !== projectFilter) return false;
      return true;
    });
  }, [tasks, search, statusFilter, projectFilter]);

  const delayedCount = tasks.filter(t => t.isDelayed).length;

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadTasks(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.readOnlyBanner} testID="admin-tasks-readonly-banner">
          <ShieldCheckIcon size={16} color={colors.primary} />
          <Text style={styles.readOnlyText}>
            Read-only view for Admin — task mutations are restricted.
          </Text>
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{tasks.length}</Text>
            <Text style={styles.kpiLabel}>Total Tasks</Text>
          </View>
          <TouchableOpacity
            onPress={() =>
              setStatusFilter(statusFilter === 'Delayed' ? 'All' : 'Delayed')
            }
            style={[styles.kpiCard, styles.badgeRed]}
          >
            <Text style={[styles.kpiVal, styles.textRed]}>{delayedCount}</Text>
            <Text style={[styles.kpiLabel, styles.textRed]}>Delayed</Text>
          </TouchableOpacity>
          <View style={[styles.kpiCard, styles.badgeGreen]}>
            <Text style={[styles.kpiVal, styles.textGreen]}>
              {tasks.filter(t => t.status === 'Completed').length}
            </Text>
            <Text style={[styles.kpiLabel, styles.textGreen]}>Completed</Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search task, assignee or project..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <CloseIcon size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {ADMIN_TASK_STATUSES.map(st => (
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
        </ScrollView>

        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {projects.map(p => (
            <TouchableOpacity
              key={p}
              onPress={() => setProjectFilter(p)}
              style={[styles.chip, projectFilter === p && styles.chipSecondary]}
            >
              <Text style={[styles.chipText, projectFilter === p && styles.chipSecondaryText]}>
                {p === 'All' ? 'All Projects' : p}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading tasks...</Text>
          </View>
        ) : error && tasks.length === 0 ? (
          <View style={styles.stateBox} testID="admin-tasks-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadTasks()}
              testID="admin-tasks-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.stateBox}>
            <CheckSquareIcon size={32} color={colors.textMuted} />
            <Text style={styles.stateText}>No tasks match your filters.</Text>
          </View>
        ) : (
          filtered.map(task => (
            <TouchableOpacity
              key={task._id}
              activeOpacity={0.85}
              onPress={() => setDetailTask(task)}
              style={[styles.card, task.isDelayed && styles.delayedCard]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{task.title}</Text>
                <View
                  style={[
                    styles.badge,
                    task.status === 'Completed'
                      ? styles.badgeGreen
                      : task.isDelayed
                      ? styles.badgeRed
                      : styles.badgeAmber,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      task.status === 'Completed'
                        ? styles.textGreen
                        : task.isDelayed
                        ? styles.textRed
                        : styles.textAmber,
                    ]}
                  >
                    {task.status}
                  </Text>
                </View>
              </View>
              <Text style={styles.cardSub}>{task.projectName}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>Assignee: {task.assigneeName}</Text>
                <Text style={styles.metaText}>Due: {task.dueDate}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal
        visible={Boolean(detailTask)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailTask(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Task Details</Text>
              <TouchableOpacity onPress={() => setDetailTask(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailTask && (
              <View style={styles.modalBody}>
                <Text style={styles.detailName}>{detailTask.title}</Text>
                <Text style={styles.detailDesc}>{detailTask.description}</Text>
                {[
                  ['Project', detailTask.projectName],
                  ['Assignee', detailTask.assigneeName],
                  ['Assigned By', detailTask.assignedBy],
                  ['Priority', detailTask.priority],
                  ['Status', detailTask.status],
                  ['Due Date', detailTask.dueDate],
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
  readOnlyText: { flex: 1, fontSize: 12.5, fontWeight: '700', color: colors.primary },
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
  filterRow: { gap: 6, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipSecondary: { backgroundColor: colors.tealBadgeBg, borderColor: colors.tealBadgeBorder },
  chipText: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: '#FFFFFF' },
  chipSecondaryText: { color: colors.primary },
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 6,
  },
  delayedCard: { borderColor: '#FECACA', backgroundColor: '#FEF2F2' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  cardSub: { fontSize: 12, color: colors.textSecondary },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.background, paddingTop: 6 },
  metaText: { fontSize: 11.5, fontWeight: '700', color: colors.textMuted },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, alignSelf: 'flex-start' },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeRed: { backgroundColor: colors.dangerBg },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
  textRed: { color: colors.dangerText },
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
  modalBody: { padding: 18, gap: 8 },
  detailName: { fontSize: 17, fontWeight: '900', color: colors.textPrimary },
  detailDesc: { fontSize: 13, color: colors.textSecondary, lineHeight: 18, marginBottom: 4 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.background },
  detailLabel: { fontSize: 12.5, fontWeight: '700', color: colors.textSecondary },
  detailVal: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary },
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
