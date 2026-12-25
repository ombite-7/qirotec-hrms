import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BriefcaseIcon, ShieldCheckIcon } from '../../components/common/AppIcons';
import { getAdminProjectsApi } from '../../services/api/adminApi';
import {
  ADMIN_PROJECT_STATUSES,
  AdminProjectRecord,
} from '../../services/mockAdminService';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminProjectsScreenProps {
  initialStatus?: string;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getProjectsFn?: () => Promise<AdminProjectRecord[]>;
}

export const AdminProjectsScreen: React.FC<AdminProjectsScreenProps> = ({
  initialStatus = 'All',
  onShowToast,
  getProjectsFn = getAdminProjectsApi,
}) => {
  const styles = getStyles();
  const [projects, setProjects] = useState<AdminProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialStatus || 'All');

  useEffect(() => {
    setStatusFilter(initialStatus || 'All');
  }, [initialStatus]);

  const loadProjects = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const list = await getProjectsFn();
        setProjects(list);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load projects';
        setError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getProjectsFn, onShowToast],
  );

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const filtered = useMemo(() => {
    if (!statusFilter || statusFilter === 'All') return projects;
    if (statusFilter === 'Ongoing') {
      return projects.filter(
        p => p.status !== 'Completed' && p.status !== 'Cancelled',
      );
    }
    return projects.filter(p => p.status === statusFilter);
  }, [projects, statusFilter]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadProjects(true)}
          tintColor={colors.primary}
        />
      }
    >
      <View style={styles.readOnlyBanner} testID="admin-projects-readonly-banner">
        <ShieldCheckIcon size={16} color={colors.primary} />
        <Text style={styles.readOnlyText}>
          Read-only view for Admin — project mutations are restricted.
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {ADMIN_PROJECT_STATUSES.map(st => (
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

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading projects...</Text>
        </View>
      ) : error && projects.length === 0 ? (
        <View style={styles.stateBox} testID="admin-projects-error">
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            onPress={() => loadProjects()}
            testID="admin-projects-retry"
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.stateBox}>
          <BriefcaseIcon size={32} color={colors.textMuted} />
          <Text style={styles.stateText}>No projects match "{statusFilter}".</Text>
        </View>
      ) : (
        filtered.map(proj => (
          <View key={proj._id} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTitle}>{proj.name}</Text>
              <View
                style={[
                  styles.badge,
                  proj.status === 'Completed'
                    ? styles.badgeGreen
                    : proj.status === 'In Progress'
                    ? styles.badgeBlue
                    : styles.badgeAmber,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    proj.status === 'Completed'
                      ? styles.textGreen
                      : proj.status === 'In Progress'
                      ? styles.textBlue
                      : styles.textAmber,
                  ]}
                >
                  {proj.status}
                </Text>
              </View>
            </View>
            {Boolean(proj.description) && (
              <Text style={styles.desc}>{proj.description}</Text>
            )}

            <View style={styles.progressHeader}>
              <Text style={styles.metaLabel}>Progress</Text>
              <Text style={styles.progressPct}>{proj.progress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${proj.progress}%` }]} />
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaText}>Team: {proj.teamName}</Text>
              <Text style={styles.metaText}>Lead: {proj.leadName}</Text>
            </View>
            <Text style={styles.datesText}>
              {proj.startDate} → {proj.endDate}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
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
  stateText: { fontSize: 13, color: colors.textSecondary },
  errorText: { fontSize: 13, fontWeight: '700', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    marginTop: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary, flex: 1 },
  desc: { fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99 },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeBlue: { backgroundColor: colors.infoBg },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textBlue: { color: colors.primary },
  textAmber: { color: '#B45309' },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  metaLabel: { fontSize: 11.5, fontWeight: '700', color: colors.textSecondary },
  progressPct: { fontSize: 12, fontWeight: '900', color: colors.primary },
  progressTrack: { height: 7, backgroundColor: colors.background, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  metaText: { fontSize: 12, fontWeight: '700', color: colors.textPrimary },
  datesText: { fontSize: 11.5, color: colors.textMuted },
}));
