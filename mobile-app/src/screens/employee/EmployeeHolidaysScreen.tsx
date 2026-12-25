import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getEmployeeHolidaysRangeApi } from '../../services/api/employeeApi';
import { HolidayRecord } from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import {
  formatISTDMY,
  getISTDate,
  getMonthCalendarCells,
  MONTHS,
  pad2,
  SHORT_WEEKDAYS,
} from '../../utils/dateUtils';
import { ChevronIcon } from '../../components/common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeHolidaysScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const EmployeeHolidaysScreen: React.FC<EmployeeHolidaysScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const [activeMonth, setActiveMonth] = useState(() => {
    const now = getISTDate();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [selectedHoliday, setSelectedHoliday] = useState<HolidayRecord | null>(null);

  const loadHolidays = useCallback(async () => {
    setLoadError('');
    try {
      const y = activeMonth.getFullYear();
      const m = activeMonth.getMonth();
      const start = `${y}-${pad2(m + 1)}-01`;
      const end = `${y}-${pad2(m + 1)}-${pad2(new Date(y, m + 1, 0).getDate())}`;
      const data = await getEmployeeHolidaysRangeApi(start, end);
      setHolidays(data);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load holidays';
      setHolidays([]);
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeMonth, onShowToast]);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const holidayMap = new Map<string, HolidayRecord>();
  holidays.forEach(h => {
    // Prefer CUSTOM holiday over WEEKEND if both fall on the same date
    const existing = holidayMap.get(h.date);
    if (!existing || h.type === 'CUSTOM') {
      holidayMap.set(h.date, h);
    }
  });

  const cells = getMonthCalendarCells(
    activeMonth.getFullYear(),
    activeMonth.getMonth(),
  );

  const customMonthHolidays = holidays.filter(h => h.type === 'CUSTOM');
  const weekendCount = holidays.filter(h => h.type === 'WEEKEND').length;

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadHolidays();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Header matching AdminHolidayCalendar.jsx */}
      <View style={styles.headerBlock}>
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, styles.dotStatutory]} />
            <Text style={styles.legendText}>Statutory Holiday</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, styles.dotWorking]} />
            <Text style={styles.legendText}>Regular Working Day</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, styles.dotWeekend]} />
            <Text style={styles.legendText}>Weekend Cycle</Text>
          </View>
        </View>
      </View>

      {/* Calendar Card */}
      <View style={styles.calendarCard}>
        <View style={styles.monthNav}>
          <TouchableOpacity
            onPress={() =>
              setActiveMonth(
                new Date(
                  activeMonth.getFullYear(),
                  activeMonth.getMonth() - 1,
                  1,
                ),
              )
            }
            style={styles.navBtn}
            accessibilityLabel="Previous month"
          >
            <ChevronIcon direction="left" size={22} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.monthTitle}>
            {MONTHS[activeMonth.getMonth()]} {activeMonth.getFullYear()}
          </Text>
          <TouchableOpacity
            onPress={() =>
              setActiveMonth(
                new Date(
                  activeMonth.getFullYear(),
                  activeMonth.getMonth() + 1,
                  1,
                ),
              )
            }
            style={styles.navBtn}
            accessibilityLabel="Next month"
          >
            <ChevronIcon direction="right" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => (
            <Text key={d} style={styles.weekLabel}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((cell, idx) => {
            if (!cell) {
              return <View key={`empty-${idx}`} style={styles.cell} />;
            }
            const holiday = holidayMap.get(cell);
            const isStatutory = holiday?.type === 'CUSTOM';
            const isWeekend = holiday?.type === 'WEEKEND';
            const isSelected = selectedHoliday?.date === cell;

            let bg = '#F9FAFB';
            let border = '#E5E7EB';
            let numColor: string = colors.primary;
            if (isStatutory) {
              bg = '#DC2626';
              border = '#B91C1C';
              numColor = '#FFFFFF';
            } else if (isWeekend) {
              bg = '#FEE2E2';
              border = '#FECACA';
              numColor = '#EF4444';
            }

            return (
              <TouchableOpacity
                key={cell}
                activeOpacity={0.8}
                onPress={() => setSelectedHoliday(holiday || null)}
                style={[
                  styles.cell,
                  isSelected && styles.cellSelected,
                  {
                    backgroundColor: bg,
                    borderColor: isSelected ? colors.primary : border,
                  },
                ]}
              >
                <Text style={[styles.cellNum, { color: numColor }]}>
                  {Number(cell.split('-')[2])}
                </Text>
                {holiday && (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.cellTag,
                      isStatutory ? styles.cellTagWhite : styles.cellTagRed,
                    ]}
                  >
                    {isWeekend ? 'Weekend' : holiday.description}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {selectedHoliday && (
          <View style={styles.selectedBar}>
            <Text style={styles.selectedTitle}>
              {selectedHoliday.description}
            </Text>
            <Text style={styles.selectedDate}>
              {formatISTDMY(`${selectedHoliday.date}T00:00:00`)} ·{' '}
              {selectedHoliday.type === 'WEEKEND'
                ? 'Weekend Off'
                : 'Statutory Holiday'}
            </Text>
          </View>
        )}
      </View>

      {/* Monthly Holidays List */}
      <View style={styles.listCard}>
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>
            Holidays in {MONTHS[activeMonth.getMonth()]}
          </Text>
          <Text style={styles.listMeta}>
            {customMonthHolidays.length} Custom · {weekendCount} Sundays
          </Text>
        </View>

        {loading ? (
          <Text style={styles.emptyText}>Loading holidays...</Text>
        ) : loadError ? (
          <View style={styles.retryBox}>
            <Text style={styles.emptyText}>{loadError}</Text>
            <TouchableOpacity
              onPress={() => {
                setLoading(true);
                loadHolidays();
              }}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : customMonthHolidays.length === 0 ? (
          <Text style={styles.emptyText}>
            No custom holidays declared for this month. Sundays remain weekly
            offs.
          </Text>
        ) : (
          <View style={styles.listGap}>
            {customMonthHolidays.map(h => {
              const [y, m, d] = h.date.split('-').map(Number);
              const dayName = SHORT_WEEKDAYS[new Date(y, m - 1, d).getDay()];
              return (
                <View key={`${h.date}-${h.description}`} style={styles.holidayRow}>
                  <View style={styles.holidayLeft}>
                    <Text style={styles.holidayName}>{h.description}</Text>
                    <Text style={styles.holidayDate}>
                      {formatISTDMY(`${h.date}T00:00:00`)}
                    </Text>
                  </View>
                  <View style={styles.dayPill}>
                    <Text style={styles.dayPillText}>{dayName}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ScrollView>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 5.5,
  },
  dotStatutory: {
    backgroundColor: '#DC2626',
  },
  dotWorking: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  dotWeekend: {
    backgroundColor: 'rgba(239, 68, 68, 0.45)',
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  calendarCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.background,
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: colors.textPrimary,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    aspectRatio: 0.92,
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cellSelected: {
    borderWidth: 2,
  },
  cellNum: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  cellTag: {
    fontSize: 7.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  cellTagWhite: {
    color: '#FFFFFF',
  },
  cellTagRed: {
    color: '#EF4444',
  },
  selectedBar: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    padding: 12,
    gap: 2,
  },
  selectedTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  selectedDate: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  listCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 12,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  listMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondary,
  },
  emptyText: {
    paddingVertical: 14,
    textAlign: 'center',
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  listGap: {
    gap: 8,
  },
  holidayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  holidayLeft: {
    flex: 1,
    gap: 2,
  },
  holidayName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  holidayDate: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  dayPill: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dayPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
  },
  retryBox: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  retryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
}));
