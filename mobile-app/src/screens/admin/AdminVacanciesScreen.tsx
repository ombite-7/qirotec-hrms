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
  BriefcaseIcon,
  CloseIcon,
  SearchIcon,
  ShieldCheckIcon,
} from '../../components/common/AppIcons';
import {
  AdminVacancyRecord,
} from '../../services/mockAdminService';
import { getAdminVacanciesApi } from '../../services/api/adminApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminVacanciesScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
  getVacanciesFn?: () => Promise<AdminVacancyRecord[]>;
}

export const AdminVacanciesScreen: React.FC<AdminVacanciesScreenProps> = ({
  onShowToast,
  getVacanciesFn = getAdminVacanciesApi,
}) => {
  const styles = getStyles();
  const [vacancies, setVacancies] = useState<AdminVacancyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Closed'>('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [detailVacancy, setDetailVacancy] = useState<AdminVacancyRecord | null>(null);

  const loadVacancies = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const list = await getVacanciesFn();
        setVacancies(list);
      } catch (err: any) {
        const message = err?.message || 'Failed to load vacancies';
        setError(message);
        onShowToast('error', message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getVacanciesFn, onShowToast],
  );

  useEffect(() => {
    loadVacancies();
  }, [loadVacancies]);

  const departments = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(
          vacancies
            .map(v => v.department.trim())
            .filter(Boolean),
        ),
      ),
    ],
    [vacancies],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vacancies.filter(v => {
      if (q) {
        const match =
          v.jobRole.toLowerCase().includes(q) ||
          v.positionTitle.toLowerCase().includes(q) ||
          v.requiredSkills.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (deptFilter !== 'All' && v.department.trim() !== deptFilter) return false;
      if (priorityFilter !== 'All' && v.priorityLevel !== priorityFilter) return false;
      return true;
    });
  }, [vacancies, search, statusFilter, deptFilter, priorityFilter]);

  const activeCount = vacancies.filter(v => v.status === 'Active').length;
  const totalOpenings = vacancies
    .filter(v => v.status === 'Active')
    .reduce((sum, v) => sum + v.numberOfEmployeesRequired, 0);

  return (
    <View style={styles.container}>
      <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadVacancies(true)}
            tintColor={colors.primary}
          />
        }
      >
        <View style={styles.readOnlyBanner} testID="admin-vacancies-readonly-banner">
          <ShieldCheckIcon size={16} color={colors.primary} />
          <Text style={styles.readOnlyText}>
            Read-only view for Admin — vacancy mutations are restricted.
          </Text>
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{vacancies.length}</Text>
            <Text style={styles.kpiLabel}>Total</Text>
          </View>
          <View style={[styles.kpiCard, styles.badgeGreen]}>
            <Text style={[styles.kpiVal, styles.textGreen]}>{activeCount}</Text>
            <Text style={[styles.kpiLabel, styles.textGreen]}>Active</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiVal}>{totalOpenings}</Text>
            <Text style={styles.kpiLabel}>Openings</Text>
          </View>
        </View>

        <View style={styles.searchBox}>
          <SearchIcon size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search role, title or skills..."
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
          {(['All', 'Active', 'Closed'] as const).map(st => {
            const selected = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                testID={`admin-vacancies-status-${st}`}
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipActive]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                  {st}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {(['All', 'High', 'Medium', 'Low'] as const).map(pr => {
            const selected = priorityFilter === pr;
            return (
              <TouchableOpacity
                key={pr}
                onPress={() => setPriorityFilter(pr)}
                testID={`admin-vacancies-priority-${pr}`}
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipActive]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                  {pr === 'All' ? 'All Priorities' : `${pr} Priority`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {departments.map(dept => {
            const selected = deptFilter === dept;
            return (
              <TouchableOpacity
                key={dept}
                onPress={() => setDeptFilter(dept)}
                testID={`admin-vacancies-dept-${dept}`}
                accessibilityState={{ selected }}
                style={[styles.chip, selected && styles.chipActive]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                  {dept === 'All' ? 'All Departments' : dept}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateText}>Loading vacancies...</Text>
          </View>
        ) : error && vacancies.length === 0 ? (
          <View style={styles.stateBox} testID="admin-vacancies-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadVacancies()}
              testID="admin-vacancies-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.stateBox}>
            <BriefcaseIcon size={32} color={colors.textMuted} />
            <Text style={styles.stateText}>No vacancies match your filters.</Text>
          </View>
        ) : (
          filtered.map(vac => (
            <TouchableOpacity
              key={vac._id}
              activeOpacity={0.85}
              onPress={() => setDetailVacancy(vac)}
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <View style={styles.cardMain}>
                  <Text style={styles.cardTitle}>{vac.positionTitle}</Text>
                  <Text style={styles.cardSub}>
                    {vac.jobRole} • {vac.department} • {vac.employmentType}
                  </Text>
                </View>
                <View
                  style={[
                    styles.badge,
                    vac.status === 'Active' ? styles.badgeGreen : styles.badgeAmber,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      vac.status === 'Active' ? styles.textGreen : styles.textAmber,
                    ]}
                  >
                    {vac.status}
                  </Text>
                </View>
              </View>
              <Text style={styles.skillsText} numberOfLines={1}>
                Skills: {vac.requiredSkills}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                  Openings: {vac.numberOfEmployeesRequired}
                </Text>
                <Text style={styles.metaText}>Priority: {vac.priorityLevel}</Text>
                <Text style={styles.metaText}>Apply by: {vac.lastDateToApply}</Text>
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal
        visible={Boolean(detailVacancy)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailVacancy(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Vacancy Details</Text>
              <TouchableOpacity onPress={() => setDetailVacancy(null)}>
                <CloseIcon size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            {detailVacancy && (
              <View style={styles.modalBody}>
                <Text style={styles.detailName}>{detailVacancy.positionTitle}</Text>
                <Text style={styles.detailDesc}>{detailVacancy.jobDescription}</Text>
                {[
                  ['Job Role', detailVacancy.jobRole],
                  ['Department', detailVacancy.department],
                  ['Employment Type', detailVacancy.employmentType],
                  ['Experience', detailVacancy.experienceRequired],
                  ['Salary Range', detailVacancy.salaryRange],
                  ['Openings', String(detailVacancy.numberOfEmployeesRequired)],
                  ['Priority', detailVacancy.priorityLevel],
                  ['Last Date', detailVacancy.lastDateToApply],
                  ['Status', detailVacancy.status],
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
    gap: 7,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  cardMain: { flex: 1 },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textPrimary },
  cardSub: { fontSize: 12, color: colors.textSecondary },
  skillsText: { fontSize: 12, color: colors.textPrimary },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.background, paddingTop: 6 },
  metaText: { fontSize: 11, fontWeight: '700', color: colors.textMuted },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, alignSelf: 'flex-start' },
  badgeGreen: { backgroundColor: '#ECFDF5' },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  badgeText: { fontSize: 10.5, fontWeight: '800' },
  textGreen: { color: '#15803D' },
  textAmber: { color: '#B45309' },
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
  detailVal: { fontSize: 12.5, fontWeight: '800', color: colors.textPrimary, flexShrink: 1, textAlign: 'right' },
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
