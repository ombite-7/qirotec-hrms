import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AttendanceRecord,
  BreakSession,
  CelebrationPerson,
  CelebrationsResponse,
  HolidayRecord,
  LeaveRecord,
} from '../../services/mockEmployeeService';
import {
  employeeCheckInApi,
  employeeCheckOutApi,
  employeeEndBreakApi,
  employeeStartBreakApi,
  getEmployeeAttendanceByDateApi,
  getEmployeeAttendanceRangeApi,
  getEmployeeHolidaysRangeApi,
  getEmployeeLeavesSummaryApi,
  getTodayCelebrationsApi,
} from '../../services/api/employeeApi';
import { colors } from '../../theme/colors';
import {
  formatFullHeaderDate,
  formatTimeShortLower,
  getISTDate,
  getMonthCalendarCells,
  getTodayISTKey,
  MONTHS,
  pad2,
  toYMD,
} from '../../utils/dateUtils';
import {
  AwardIcon,
  CalendarIcon,
  CoffeeIcon,
  GiftIcon,
  HeartIcon,
  LogInIcon,
  LogOutIcon,
  ChevronIcon,
} from '../../components/common/AppIcons';
import { SelectModal } from '../../components/common/SelectModal';
import { BreakHistoryModal } from '../../components/employee/BreakHistoryModal';
import { TimingConfirmModal } from '../../components/employee/TimingConfirmModal';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeAttendanceScreenProps {
  initialStatus?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const EmployeeAttendanceScreen: React.FC<EmployeeAttendanceScreenProps> = ({
  initialStatus = '',
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [calendarDate, setCalendarDate] = useState(() => {
    const now = getISTDate();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [statusFilter, setStatusFilter] = useState(initialStatus);

  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [monthRecords, setMonthRecords] = useState<Record<string, AttendanceRecord>>({});
  const [holidayMap, setHolidayMap] = useState<Record<string, HolidayRecord>>({});
  const [leaveMap, setLeaveMap] = useState<Record<string, LeaveRecord>>({});
  const [selectedDayKey, setSelectedDayKey] = useState<string>(getTodayISTKey());

  const [celebrations, setCelebrations] = useState<CelebrationsResponse>({
    birthdays: [],
    workAnniversaries: [],
    marriageAnniversaries: [],
  });
  const [celebrationsLoading, setCelebrationsLoading] = useState(false);

  const [breakModal, setBreakModal] = useState<{
    visible: boolean;
    date: string;
    breaks: BreakSession[];
    total: number;
  }>({ visible: false, date: '', breaks: [], total: 0 });

  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    showCancel: boolean;
    onConfirm: () => void;
  }>({
    visible: false,
    title: '',
    message: '',
    confirmLabel: 'OK',
    showCancel: true,
    onConfirm: () => {},
  });

  useEffect(() => {
    setStatusFilter(initialStatus || '');
  }, [initialStatus]);

  const currentYear = getISTDate().getFullYear();
  const selectableYears = Array.from({ length: 10 }, (_, i) => currentYear - i);

  const fetchToday = useCallback(async () => {
    const rec = await getEmployeeAttendanceByDateApi(getTodayISTKey());
    setTodayRecord(rec);
  }, []);

  const fetchMonthData = useCallback(async () => {
    const y = calendarDate.getFullYear();
    const m = calendarDate.getMonth();
    const start = `${y}-${pad2(m + 1)}-01`;
    const end = `${y}-${pad2(m + 1)}-${pad2(new Date(y, m + 1, 0).getDate())}`;

    const [attRes, holRes, lvList] = await Promise.all([
      getEmployeeAttendanceRangeApi(start, end),
      getEmployeeHolidaysRangeApi(start, end),
      getEmployeeLeavesSummaryApi(),
    ]);

    setMonthRecords(attRes);

    const hMap: Record<string, HolidayRecord> = {};
    holRes.forEach(h => {
      hMap[h.date] = h;
    });
    setHolidayMap(hMap);

    const lMap: Record<string, LeaveRecord> = {};
    lvList.forEach(lv => {
      const [sy, sm, sd] = lv.fromDate.split('-').map(Number);
      const [ey, em, ed] = lv.toDate.split('-').map(Number);
      const cursor = new Date(sy, sm - 1, sd);
      const endDate = new Date(ey, em - 1, ed);
      while (cursor <= endDate) {
        lMap[toYMD(cursor)] = lv;
        cursor.setDate(cursor.getDate() + 1);
      }
    });
    setLeaveMap(lMap);
  }, [calendarDate]);

  const fetchCelebrations = useCallback(async () => {
    setCelebrationsLoading(true);
    try {
      const data = await getTodayCelebrationsApi();
      setCelebrations(data);
    } finally {
      setCelebrationsLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    try {
      await Promise.all([fetchToday(), fetchMonthData(), fetchCelebrations()]);
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load attendance data',
      );
    } finally {
      setRefreshing(false);
    }
  }, [fetchCelebrations, fetchMonthData, fetchToday, onShowToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const executeCheckAction = async (type: 'checkin' | 'checkout') => {
    setConfirmModal(prev => ({ ...prev, visible: false }));
    setLoading(true);
    try {
      if (type === 'checkin') {
        await employeeCheckInApi();
        onShowToast('success', 'Successfully checked in!');
      } else {
        await employeeCheckOutApi();
        onShowToast('success', 'Successfully checked out!');
      }
      await Promise.all([fetchToday(), fetchMonthData()]);
    } catch (err) {
      onShowToast('error', err instanceof Error ? err.message : 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckAction = (type: 'checkin' | 'checkout') => {
    const todayKey = getTodayISTKey();
    const todayLeave = leaveMap[todayKey];
    const halfDayType =
      todayLeave?.status === 'Approved' && todayLeave.halfDay
        ? todayLeave.halfDayType
        : null;
    const nowIST = getISTDate();
    const totalMinutes = nowIST.getHours() * 60 + nowIST.getMinutes();

    if (type === 'checkin') {
      const threshold = halfDayType === 'first_half' ? 14 * 60 + 30 : 10 * 60;
      if (totalMinutes > threshold) {
        const diff = totalMinutes - threshold;
        setConfirmModal({
          visible: true,
          title: 'Late Check-In Alert',
          message: `You are checking in late by ${diff} minutes. Salary deduction may apply.`,
          confirmLabel: 'Continue Check-In',
          showCancel: true,
          onConfirm: () => executeCheckAction('checkin'),
        });
        return;
      }
    } else {
      const threshold = halfDayType === 'second_half' ? 14 * 60 : 18 * 60 + 30;
      if (totalMinutes < threshold) {
        const diff = threshold - totalMinutes;
        setConfirmModal({
          visible: true,
          title: 'Early Check-Out Alert',
          message: `You are checking out ${diff} minutes early. Salary deduction may apply.`,
          confirmLabel: 'Check Out Anyway',
          showCancel: true,
          onConfirm: () => executeCheckAction('checkout'),
        });
        return;
      }
    }

    executeCheckAction(type);
  };

  const handleBreakAction = async () => {
    const isOnBreak = Boolean(todayRecord?.is_on_break);
    setLoading(true);
    try {
      const res = isOnBreak
        ? await employeeEndBreakApi()
        : await employeeStartBreakApi();
      onShowToast(
        'success',
        isOnBreak
          ? 'Break ended! Welcome back.'
          : 'Break started! Enjoy your break.',
      );

      if (isOnBreak && res.total_break_minutes > 60) {
        const exceeded = res.total_break_minutes - 60;
        setConfirmModal({
          visible: true,
          title: 'Break Time Exceeded',
          message: `Your break time exceeded by ${exceeded} minutes (Total break: ${res.total_break_minutes} mins). This will affect your salary calculation.`,
          confirmLabel: 'OK',
          showCancel: false,
          onConfirm: () => setConfirmModal(prev => ({ ...prev, visible: false })),
        });
      }

      await Promise.all([fetchToday(), fetchMonthData()]);
    } catch (err) {
      onShowToast(
        'error',
        err instanceof Error ? err.message : 'Break action failed',
      );
    } finally {
      setLoading(false);
    }
  };

  const canCheckIn = !todayRecord?.checkIn;
  const canCheckOut = Boolean(todayRecord?.checkIn && !todayRecord?.checkOut);
  const isOnBreak = Boolean(todayRecord?.is_on_break);

  const cells = getMonthCalendarCells(
    calendarDate.getFullYear(),
    calendarDate.getMonth(),
  );
  const todayKey = getTodayISTKey();

  const renderCelebrationCard = (
    title: string,
    items: CelebrationPerson[],
    emptyMessage: string,
    icon: React.ReactNode,
  ) => (
    <View style={styles.celebCard}>
      <View style={styles.celebHeader}>
        {icon}
        <Text style={styles.celebTitle}>{title}</Text>
      </View>
      {celebrationsLoading ? (
        <Text style={styles.celebEmpty}>Loading...</Text>
      ) : items.length === 0 ? (
        <View style={styles.celebEmptyBox}>
          <Text style={styles.celebEmpty}>{emptyMessage}</Text>
        </View>
      ) : (
        <View style={styles.celebList}>
          {items.map(person => (
            <View key={person.id} style={styles.celebRow}>
              <View style={styles.celebAvatar}>
                <Text style={styles.celebAvatarText}>
                  {person.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.celebInfo}>
                <Text style={styles.celebName}>{person.name}</Text>
                <Text style={styles.celebRole}>
                  {person.role.replace('_', ' ')}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  );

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
              refreshAll();
            }}
            colors={[colors.primary]}
          />
        }
      >
        {/* Page Header */}
        <View style={styles.pageHeader}>
          <View style={styles.dateBadge}>
            <CalendarIcon size={13} color={colors.primary} />
            <Text style={styles.dateBadgeText}>
              {formatFullHeaderDate(new Date())}
            </Text>
          </View>

          {/* Primary Attendance & Break Controls (Equal horizontal size) */}
          <View style={styles.actionBar}>
            <View style={styles.dualBtnRow}>
              {canCheckIn ? (
                <TouchableOpacity
                  onPress={() => handleCheckAction('checkin')}
                  disabled={loading}
                  testID="attendance-checkin-btn"
                  style={[styles.primaryBtn, styles.flex1, loading && styles.disabledBtn]}
                  activeOpacity={0.85}
                >
                  <LogInIcon size={17} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Check In</Text>
                </TouchableOpacity>
              ) : canCheckOut ? (
                <TouchableOpacity
                  onPress={() => handleCheckAction('checkout')}
                  disabled={loading}
                  testID="attendance-checkout-btn"
                  style={[styles.primaryBtn, styles.flex1, loading && styles.disabledBtn]}
                  activeOpacity={0.85}
                >
                  <LogOutIcon size={17} color="#FFFFFF" />
                  <Text style={styles.primaryBtnText}>Check Out</Text>
                </TouchableOpacity>
              ) : (
                <View style={[styles.shiftCompletePill, styles.flex1]}>
                  <Text style={styles.shiftCompleteText}>✓ SHIFT COMPLETE</Text>
                </View>
              )}

              <TouchableOpacity
                onPress={handleBreakAction}
                disabled={loading || !canCheckOut}
                testID="attendance-break-btn"
                style={[
                  styles.secondaryBtn,
                  (loading || !canCheckOut) && styles.disabledBtn,
                ]}
                activeOpacity={0.85}
              >
                <CoffeeIcon size={16} color={colors.primary} />
                <Text style={styles.secondaryBtnText}>
                  {isOnBreak ? 'Resume Work' : 'Take Break'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Dashboard Filter Banner */}
        {Boolean(statusFilter) && (
          <View style={styles.filterBanner}>
            <Text style={styles.filterBannerText}>
              Dashboard filter: {statusFilter}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setStatusFilter('');
                onClearFilter?.();
              }}
            >
              <Text style={styles.clearFilterText}>Clear filter</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Calendar Legend */}
        <View style={styles.legendRow}>
          {[
            { label: 'Holiday', color: '#EF4444' },
            { label: 'Present', color: '#22C55E' },
            { label: 'Leave', color: '#1A9DC2' },
            { label: 'Today', color: '#12637E' },
          ].map(item => (
            <View key={item.label} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: item.color }]} />
              <Text style={styles.legendLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        {/* Monthly Attendance Calendar Card */}
        <View style={styles.calendarCard}>
          <View style={styles.calendarControls}>
            <View style={styles.selectGroup}>
              <View style={styles.monthSelect}>
                <SelectModal
                  compact
                  title="Select Month"
                  value={calendarDate.getMonth()}
                  options={MONTHS.map((m, idx) => ({ label: m, value: idx }))}
                  onChange={m =>
                    setCalendarDate(new Date(calendarDate.getFullYear(), m, 1))
                  }
                />
              </View>
              <View style={styles.yearSelect}>
                <SelectModal
                  compact
                  title="Select Year"
                  value={calendarDate.getFullYear()}
                  options={selectableYears.map(y => ({ label: String(y), value: y }))}
                  onChange={y =>
                    setCalendarDate(new Date(y, calendarDate.getMonth(), 1))
                  }
                />
              </View>
            </View>

            <View style={styles.arrowGroup}>
              <TouchableOpacity
                onPress={() =>
                  setCalendarDate(
                    new Date(
                      calendarDate.getFullYear(),
                      calendarDate.getMonth() - 1,
                      1,
                    ),
                  )
                }
                style={styles.navArrow}
              >
                <ChevronIcon direction="left" size={18} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  setCalendarDate(
                    new Date(
                      calendarDate.getFullYear(),
                      calendarDate.getMonth() + 1,
                      1,
                    ),
                  )
                }
                style={styles.navArrow}
              >
                <ChevronIcon direction="right" size={18} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.weekHeader}>
            {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(d => (
              <Text key={d} style={styles.weekHeaderText}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell, idx) => {
              if (!cell) {
                return <View key={`empty-${idx}`} style={styles.cell} />;
              }
              const rec = monthRecords[cell];
              const isHoliday = Boolean(holidayMap[cell]);
              const isLeave = Boolean(leaveMap[cell]);
              const isToday = cell === todayKey;
              const isPresent = Boolean(rec?.checkIn && rec?.checkOut);
              const isSelected = cell === selectedDayKey;

              const matchesFilter =
                !statusFilter ||
                (statusFilter === 'Present' && isPresent) ||
                (statusFilter === 'Absent' && !rec?.checkIn && !isHoliday && !isLeave) ||
                (statusFilter === 'Leave' && isLeave);

              let cellBg = '#F9FAFB';
              let cellBorder = 'transparent';
              let numColor = '#374151';
              if (isHoliday) {
                cellBg = '#FEF2F2';
                cellBorder = '#FEE2E2';
                numColor = '#EF4444';
              } else if (isPresent) {
                cellBg = '#F0FDF4';
                cellBorder = '#DCFCE7';
                numColor = '#16A34A';
              } else if (isLeave) {
                cellBg = '#ECFEFF';
                cellBorder = '#CFFAFE';
                numColor = '#12637E';
              }
              if (isToday) {
                cellBg = 'rgba(18, 99, 126, 0.08)';
                cellBorder = colors.primary;
                numColor = colors.primary;
              }
              if (isSelected && !isToday) {
                cellBorder = colors.secondary;
              }

              return (
                <TouchableOpacity
                  key={cell}
                  activeOpacity={0.78}
                  onPress={() => {
                    setSelectedDayKey(cell);
                    if (rec?.breaks?.length) {
                      setBreakModal({
                        visible: true,
                        date: cell,
                        breaks: rec.breaks,
                        total: rec.total_break_minutes || 0,
                      });
                    }
                  }}
                  style={[
                    styles.cell,
                    !matchesFilter && styles.cellDimmed,
                    {
                      backgroundColor: cellBg,
                      borderColor: cellBorder,
                    },
                  ]}
                >
                  <Text style={[styles.cellDayNum, { color: numColor }]}>
                    {Number(cell.split('-')[2])}
                  </Text>
                  {isHoliday && (
                    <Text numberOfLines={1} style={styles.cellTagRed}>
                      Hol
                    </Text>
                  )}
                  {!isHoliday && isLeave && (
                    <Text numberOfLines={1} style={styles.cellTagTeal}>
                      Leave
                    </Text>
                  )}
                  {!isHoliday && !isLeave && rec?.checkIn && (
                    <Text numberOfLines={1} style={styles.cellTimeTag}>
                      {formatTimeShortLower(rec.checkIn).replace(' ', '')}
                    </Text>
                  )}
                  {Boolean(rec?.breaks?.length) && (
                    <View style={styles.breakDot} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Social Pulse (Celebrations) */}
        <View style={styles.socialSection}>
          <View style={styles.socialHeadingRow}>
            <View style={styles.socialAccent} />
            <Text style={styles.socialHeading}>SOCIAL PULSE</Text>
          </View>
          {renderCelebrationCard(
            'BIRTHDAYS',
            celebrations.birthdays,
            'NO BIRTHDAY CELEBRATIONS TODAY',
            <GiftIcon size={17} color={colors.primary} />,
          )}
          {renderCelebrationCard(
            'WORK TENURE',
            celebrations.workAnniversaries,
            'NO CAREER MILESTONES TODAY',
            <AwardIcon size={17} color={colors.primary} />,
          )}
          {renderCelebrationCard(
            'MARITAL MILESTONES',
            celebrations.marriageAnniversaries,
            'NO SOCIAL EVENTS TODAY',
            <HeartIcon size={17} color={colors.dangerText} />,
          )}
        </View>
      </ScrollView>

      <BreakHistoryModal
        visible={breakModal.visible}
        date={breakModal.date}
        breaks={breakModal.breaks}
        totalMinutes={breakModal.total}
        onClose={() => setBreakModal(prev => ({ ...prev, visible: false }))}
      />

      <TimingConfirmModal
        visible={confirmModal.visible}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        showCancel={confirmModal.showCancel}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal(prev => ({ ...prev, visible: false }))}
      />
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
  pageHeader: {
    gap: 14,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
    gap: 6,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.6,
  },
  dateBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  dateBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  actionBar: {
    width: '100%',
  },
  dualBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
  },
  primaryBtnText: {
    color: colors.surface,
    fontSize: 13.5,
    fontWeight: '800',
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.55,
  },
  shiftCompletePill: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shiftCompleteText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 0.8,
  },
  filterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(18, 99, 126, 0.2)',
    backgroundColor: 'rgba(18, 99, 126, 0.06)',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  filterBannerText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  clearFilterText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  calendarCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 14,
  },
  calendarControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectGroup: {
    flexDirection: 'row',
    gap: 8,
    flex: 1,
  },
  monthSelect: {
    flex: 1.4,
  },
  yearSelect: {
    flex: 1,
  },
  arrowGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  navArrow: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeader: {
    flexDirection: 'row',
  },
  weekHeaderText: {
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
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
    position: 'relative',
  },
  cellDimmed: {
    opacity: 0.25,
  },
  cellDayNum: {
    fontSize: 13,
    fontWeight: '800',
  },
  cellTagRed: {
    fontSize: 8,
    fontWeight: '800',
    color: '#EF4444',
    textTransform: 'uppercase',
  },
  cellTagTeal: {
    fontSize: 8,
    fontWeight: '800',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  cellTimeTag: {
    fontSize: 7.5,
    fontWeight: '700',
    color: '#16A34A',
  },
  breakDot: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#F59E0B',
  },
  socialSection: {
    gap: 10,
  },
  socialHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  socialAccent: {
    width: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  socialHeading: {
    fontSize: 13,
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 2.2,
  },
  celebCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EEF2F6',
    padding: 16,
    gap: 12,
  },
  celebHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  celebTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: 1.8,
  },
  celebEmptyBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  celebEmpty: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  celebList: {
    gap: 8,
  },
  celebRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  celebAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celebAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  celebInfo: {
    flex: 1,
  },
  celebName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  celebRole: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
}));
