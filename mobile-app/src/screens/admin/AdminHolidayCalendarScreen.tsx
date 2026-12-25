import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CalendarIcon,
  ChevronIcon,
  PlusIcon,
  TrashIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import {
  createAdminHolidayApi,
  deleteAdminHolidayApi,
  getAdminHolidaysApi,
} from '../../services/api/adminApi';
import { AdminHoliday } from '../../services/mockAdminService';
import { colors } from '../../theme/colors';
import {
  getISTDate,
  MONTHS,
  parseDMY,
  toYMD,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface AdminHolidayCalendarScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const AdminHolidayCalendarScreen: React.FC<
  AdminHolidayCalendarScreenProps
> = ({ onShowToast }) => {
  const styles = getStyles();
  const ist = getISTDate();
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');
  const [year, setYear] = useState(ist.getFullYear());
  const [month, setMonth] = useState(ist.getMonth());

  const [holidays, setHolidays] = useState<AdminHoliday[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [dateDMY, setDateDMY] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadHolidays = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const list = await getAdminHolidaysApi(
          year,
          viewMode === 'monthly' ? month : undefined,
        );
        setHolidays(list);
      } catch (err: any) {
        const msg = err?.message || 'Failed to load holidays';
        setError(msg);
        onShowToast('error', msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [year, month, viewMode, onShowToast],
  );

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const handlePrev = () => {
    if (viewMode === 'yearly') setYear(y => y - 1);
    else if (month === 0) {
      setMonth(11);
      setYear(y => y - 1);
    } else setMonth(m => m - 1);
  };

  const handleNext = () => {
    if (viewMode === 'yearly') setYear(y => y + 1);
    else if (month === 11) {
      setMonth(0);
      setYear(y => y + 1);
    } else setMonth(m => m + 1);
  };

  const handleCreate = async () => {
    const parsed = parseDMY(dateDMY);
    if (!parsed || !description.trim()) {
      onShowToast('error', 'Please fill date and description');
      return;
    }
    setSubmitting(true);
    try {
      const ymd = toYMD(parsed);
      await createAdminHolidayApi(ymd, description.trim());
      setDateDMY('');
      setDescription('');
      onShowToast('success', 'Holiday added successfully!');
      await loadHolidays(true);
    } catch (err: any) {
      onShowToast('error', err?.message || 'Failed to add holiday');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (holiday: AdminHoliday) => {
    if (holiday.type === 'WEEKEND') {
      onShowToast('info', 'Weekend holidays cannot be removed');
      return;
    }
    Alert.alert(
      'Delete Holiday',
      `Remove "${holiday.description}" (${holiday.date})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAdminHolidayApi(holiday);
              onShowToast('success', 'Holiday removed');
              await loadHolidays(true);
            } catch (err: any) {
              onShowToast('error', err?.message || 'Failed to remove holiday');
            }
          },
        },
      ],
    );
  };

  const customHolidays = holidays.filter(h => h.type === 'CUSTOM');
  const weekendCount = holidays.filter(h => h.type === 'WEEKEND').length;

  return (
    <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => loadHolidays(true)}
          tintColor={colors.primary}
        />
      }
    >
      {/* Mode Switcher */}
      <View style={styles.segmented}>
        {(['monthly', 'yearly'] as const).map(mode => (
          <TouchableOpacity
            key={mode}
            onPress={() => setViewMode(mode)}
            testID={`admin-hol-mode-${mode}`}
            style={[styles.segBtn, viewMode === mode && styles.segBtnActive]}
          >
            <Text style={[styles.segText, viewMode === mode && styles.segTextActive]}>
              {mode === 'monthly' ? 'Monthly View' : 'Yearly View'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Period Navigation */}
      <View style={styles.navCard}>
        <TouchableOpacity onPress={handlePrev} style={styles.navBtn}>
          <ChevronIcon direction="left" size={18} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>
          {viewMode === 'monthly' ? `${MONTHS[month]} ${year}` : `${year}`}
        </Text>
        <TouchableOpacity onPress={handleNext} style={styles.navBtn}>
          <ChevronIcon direction="right" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Add Custom Holiday Form */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Add Custom Holiday</Text>
        <DatePickerModal
          value={dateDMY}
          onChange={setDateDMY}
          placeholder="Select Holiday Date (DD/MM/YYYY)"
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Holiday description (e.g. Diwali)"
          placeholderTextColor={colors.textMuted}
          testID="admin-hol-desc-input"
          style={styles.input}
        />
        <TouchableOpacity
          onPress={handleCreate}
          disabled={submitting}
          testID="admin-hol-add-btn"
          style={styles.addBtn}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <PlusIcon size={16} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Add Holiday</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Legend & Stats */}
      <View style={styles.statsRow}>
        <View style={[styles.statPill, styles.badgeRed]}>
          <Text style={[styles.statText, styles.textRed]}>
            Statutory: {customHolidays.length}
          </Text>
        </View>
        <View style={[styles.statPill, styles.badgeAmber]}>
          <Text style={[styles.statText, styles.textAmber]}>
            Weekends: {weekendCount}
          </Text>
        </View>
      </View>

      {/* Holidays List */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Custom Holidays</Text>
        {loading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : error && holidays.length === 0 ? (
          <View style={styles.errorState} testID="admin-hol-error">
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              onPress={() => loadHolidays()}
              testID="admin-hol-retry"
              style={styles.retryBtn}
            >
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : customHolidays.length === 0 ? (
          <Text style={styles.emptyText}>No custom holidays in this period.</Text>
        ) : (
          customHolidays.map(h => (
            <View key={h._id} style={styles.holRow}>
              <View style={styles.holIcon}>
                <CalendarIcon size={16} color={colors.dangerText} />
              </View>
              <View style={styles.holMain}>
                <Text style={styles.holTitle}>{h.description}</Text>
                <Text style={styles.holDate}>{h.date}</Text>
              </View>
              <TouchableOpacity
                onPress={() => handleDelete(h)}
                testID={`admin-hol-del-${h._id}`}
                style={styles.delBtn}
              >
                <TrashIcon size={15} color={colors.dangerText} />
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 14, paddingBottom: 28, gap: 12 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  segBtnActive: { backgroundColor: colors.primary },
  segText: { fontSize: 12.5, fontWeight: '800', color: colors.textSecondary },
  segTextActive: { color: '#FFFFFF' },
  navCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 10,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: { fontSize: 16, fontWeight: '900', color: colors.textPrimary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '900', color: colors.textPrimary },
  input: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
  },
  addBtnText: { fontSize: 13.5, fontWeight: '800', color: '#FFFFFF' },
  statsRow: { flexDirection: 'row', gap: 8 },
  statPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99 },
  badgeRed: { backgroundColor: colors.dangerBg },
  badgeAmber: { backgroundColor: '#FFFBEB' },
  statText: { fontSize: 12, fontWeight: '800' },
  textRed: { color: colors.dangerText },
  textAmber: { color: '#B45309' },
  emptyText: { fontSize: 13, color: colors.textSecondary, textAlign: 'center', paddingVertical: 8 },
  errorState: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  errorText: { fontSize: 12.5, fontWeight: '700', color: colors.dangerText, textAlign: 'center' },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  retryText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  holRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 10,
  },
  holIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holMain: { flex: 1 },
  holTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  holDate: { fontSize: 11.5, color: colors.textSecondary },
  delBtn: {
    padding: 8,
    borderRadius: 9,
    backgroundColor: colors.dangerBg,
  },
}));
