import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AwardIcon,
  CalendarIcon,
  ChevronIcon,
  CoffeeIcon,
  GiftIcon,
  HeartIcon,
  LogInIcon,
  LogOutIcon,
} from '../../components/common/AppIcons';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { BreakHistoryModal } from '../../components/employee/BreakHistoryModal';
import { TimingConfirmModal } from '../../components/employee/TimingConfirmModal';
import {
  getHRAttendanceByDateApi,
  getHRAttendanceRangeApi,
  getHRCelebrationsApi,
  getHRHolidaysRangeApi,
  getHRMyLeavesForCalendarApi,
  hrCheckInApi,
  hrCheckOutApi,
  hrEndBreakApi,
  hrStartBreakApi,
} from '../../services/api/hrApi';
import {
  AttendanceRecord,
  BreakSession,
  CelebrationPerson,
  CelebrationsResponse,
  HolidayRecord,
  LeaveRecord,
} from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import {
  formatFullHeaderDate,
  formatTimeShortLower,
  getISTDate,
  getMonthCalendarCells,
  getTodayISTKey,
  MONTHS,
  toYMD,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface HRAttendanceScreenProps {
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const SHORT_DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const flattenCelebrations = (data: CelebrationsResponse | null) => {
  if (!data) return [];
  const rows: {
    person: CelebrationPerson;
    badge: string;
    accent: 'pink' | 'amber' | 'rose';
  }[] = [];
  data.birthdays.forEach(p =>
    rows.push({ person: p, badge: 'Happy Birthday!', accent: 'pink' }),
  );
  data.workAnniversaries.forEach(p =>
    rows.push({ person: p, badge: 'Work Anniversary', accent: 'amber' }),
  );
  data.marriageAnniversaries.forEach(p =>
    rows.push({ person: p, badge: 'Wedding Anniversary', accent: 'rose' }),
  );
  return rows;
};

export const HRAttendanceScreen: React.FC<HRAttendanceScreenProps> = ({
  onShowToast,
}) => {
  const styles = getStyles();
  const istNow = getISTDate();
  const [selectedMonth, setSelectedMonth] = useState(istNow.getMonth());
  const [selectedYear, setSelectedYear] = useState(istNow.getFullYear());
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [monthlyRecords, setMonthlyRecords] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [myLeaves, setMyLeaves] = useState<LeaveRecord[]>([]);
  const [celebrations, setCelebrations] = useState<CelebrationsResponse | null>(
    null,
  );
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [breakModal, setBreakModal] = useState<{
    visible: boolean;
    date: string;
    breaks: BreakSession[];
    totalMinutes: number;
  }>({ visible: false, date: '', breaks: [], totalMinutes: 0 });
  const [confirmModal, setConfirmModal] = useState<{
    visible: boolean;
    type: 'late' | 'early' | null;
    title: string;
    message: string;
  }>({ visible: false, type: null, title: '', message: '' });

  const loadData = useCallback(async () => {
    setLoadError('');
    try {
      const startStr = toYMD(new Date(selectedYear, selectedMonth, 1));
      const endStr = toYMD(new Date(selectedYear, selectedMonth + 1, 0));
      const todayKey = getTodayISTKey();
      const [todayRes, rangeRes, holidayRes, leaveRes, celRes] =
        await Promise.all([
          getHRAttendanceByDateApi(todayKey),
          getHRAttendanceRangeApi(startStr, endStr),
          getHRHolidaysRangeApi(startStr, endStr),
          getHRMyLeavesForCalendarApi(),
          getHRCelebrationsApi(),
        ]);
      setTodayRecord(todayRes);
      setMonthlyRecords(rangeRes);
      setHolidays(holidayRes);
      setMyLeaves(leaveRes);
      setCelebrations(celRes);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load attendance';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setRefreshing(false);
    }
  }, [onShowToast, selectedMonth, selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const executeCheckIn = async () => {
    setActionLoading(true);
    try {
      const att = await hrCheckInApi();
      setTodayRecord(att);
      onShowToast('success', 'Checked in successfully');
      await loadData();
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Check-in failed');
    } finally {
      setActionLoading(false);
    }
  };

  const executeCheckOut = async () => {
    setActionLoading(true);
    try {
      const att = await hrCheckOutApi();
      setTodayRecord(att);
      onShowToast('success', 'Checked out successfully');
      await loadData();
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Check-out failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAttendancePress = () => {
    if (actionLoading) return;
    const isCheckedIn = Boolean(todayRecord?.checkIn);
    const isCheckedOut = Boolean(todayRecord?.checkOut);
    if (isCheckedIn && isCheckedOut) return;

    const currentIst = getISTDate();
    const mins = currentIst.getHours() * 60 + currentIst.getMinutes();

    if (!isCheckedIn) {
      if (mins > 10 * 60) {
        setConfirmModal({
          visible: true,
          type: 'late',
          title: 'Late Check-In Notice',
          message:
            'Standard office shift starts at 10:00 AM IST. Your check-in will be logged as Late.',
        });
        return;
      }
      executeCheckIn();
      return;
    }

    if (mins < 19 * 60) {
      setConfirmModal({
        visible: true,
        type: 'early',
        title: 'Early Check-Out Confirmation',
        message:
          'Standard shift completes at 7:00 PM IST. Checking out now will record an early checkout.',
      });
      return;
    }
    executeCheckOut();
  };

  const handleBreakToggle = async () => {
    if (actionLoading) return;
    if (!todayRecord?.checkIn || todayRecord?.checkOut) {
      onShowToast('info', 'Check in first to manage breaks');
      return;
    }
    setActionLoading(true);
    try {
      const wasOnBreak = Boolean(todayRecord.is_on_break);
      const att = wasOnBreak
        ? await hrEndBreakApi()
        : await hrStartBreakApi();
      setTodayRecord(att);
      onShowToast('success', wasOnBreak ? 'Break ended' : 'Break started');
      await loadData();
    } catch (e) {
      onShowToast(
        'error',
        e instanceof Error ? e.message : 'Break action failed',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const monthOptions: SelectOption<number>[] = MONTHS.map((label, idx) => ({
    label,
    value: idx,
  }));
  const currentYear = istNow.getFullYear();
  const yearOptions: SelectOption<number>[] = [
    currentYear - 1,
    currentYear,
    currentYear + 1,
  ].map(y => ({ label: String(y), value: y }));

  const attendanceMap = new Map<string, AttendanceRecord>();
  monthlyRecords.forEach(r => attendanceMap.set(r.date, r));
  const holidayMap = new Map<string, HolidayRecord>();
  holidays.forEach(h => holidayMap.set(h.date, h));
  const leaveDates = new Set<string>();
  myLeaves.forEach(l => {
    if (l.status !== 'Approved') return;
    const cursor = new Date(`${l.fromDate}T00:00:00`);
    const end = new Date(`${l.toDate}T00:00:00`);
    while (cursor <= end) {
      leaveDates.add(toYMD(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
  });

  const cells = getMonthCalendarCells(selectedYear, selectedMonth);
  const todayKey = getTodayISTKey();
  const isCheckedIn = Boolean(todayRecord?.checkIn);
  const isCheckedOut = Boolean(todayRecord?.checkOut);
  const isOnBreak = Boolean(todayRecord?.is_on_break);
  const celebrationItems = flattenCelebrations(celebrations);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
          }}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.datePill}>
        <CalendarIcon size={13} color={colors.primary} />
        <Text style={styles.datePillText}>{formatFullHeaderDate(istNow)}</Text>
      </View>

      {Boolean(loadError) && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{loadError}</Text>
          <TouchableOpacity onPress={loadData} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Equal Horizontal Check In/Out + Take Break */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          onPress={handleAttendancePress}
          disabled={actionLoading || (isCheckedIn && isCheckedOut)}
          activeOpacity={0.85}
          testID="hr-self-checkin-btn"
          style={[
            styles.actionBtn,
            styles.primaryBtn,
            isCheckedIn && !isCheckedOut && styles.checkoutBtn,
            isCheckedIn && isCheckedOut && styles.disabledBtn,
          ]}
        >
          {isCheckedIn ? (
            <LogOutIcon size={16} color="#FFFFFF" />
          ) : (
            <LogInIcon size={16} color="#FFFFFF" />
          )}
          <Text style={styles.actionWhiteText}>
            {isCheckedIn && isCheckedOut
              ? 'Shift Complete'
              : isCheckedIn
                ? 'Check Out'
                : 'Check In'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleBreakToggle}
          disabled={actionLoading || !isCheckedIn || isCheckedOut}
          activeOpacity={0.85}
          testID="hr-self-break-btn"
          style={[
            styles.actionBtn,
            isOnBreak ? styles.resumeBtn : styles.breakBtn,
            (!isCheckedIn || isCheckedOut) && styles.breakBtnDisabled,
          ]}
        >
          <CoffeeIcon
            size={16}
            color={
              isOnBreak
                ? '#FFFFFF'
                : !isCheckedIn || isCheckedOut
                  ? colors.textMuted
                  : colors.primary
            }
          />
          <Text
            style={[
              styles.breakBtnText,
              isOnBreak && styles.actionWhiteText,
              (!isCheckedIn || isCheckedOut) && styles.breakBtnTextDisabled,
            ]}
          >
            {isOnBreak ? 'Resume Work' : 'Take Break'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Legend */}
      <View style={styles.legendRow}>
        {[
          { label: 'Holiday', color: '#EF4444' },
          { label: 'Present', color: '#10B981' },
          { label: 'Leave', color: '#1A9DC2' },
          { label: 'Today', color: '#12637E' },
        ].map(item => (
          <View key={item.label} style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: item.color }]}
            />
            <Text style={styles.legendLabel}>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* Monthly Calendar */}
      <View style={styles.calendarCard}>
        <View style={styles.calNavRow}>
          <View style={styles.calSelectPair}>
            <View style={styles.monthSelect}>
              <SelectModal
                value={selectedMonth}
                options={monthOptions}
                onChange={setSelectedMonth}
                title="Select Month"
                compact
              />
            </View>
            <View style={styles.yearSelect}>
              <SelectModal
                value={selectedYear}
                options={yearOptions}
                onChange={setSelectedYear}
                title="Select Year"
                compact
              />
            </View>
          </View>

          <View style={styles.calArrowPair}>
            <TouchableOpacity
              onPress={() => {
                if (selectedMonth === 0) {
                  setSelectedMonth(11);
                  setSelectedYear(y => y - 1);
                } else {
                  setSelectedMonth(m => m - 1);
                }
              }}
              style={styles.calArrowBtn}
            >
              <ChevronIcon direction="left" size={16} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                if (selectedMonth === 11) {
                  setSelectedMonth(0);
                  setSelectedYear(y => y + 1);
                } else {
                  setSelectedMonth(m => m + 1);
                }
              }}
              style={styles.calArrowBtn}
            >
              <ChevronIcon direction="right" size={16} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.weekHeaderRow}>
          {SHORT_DAY_LABELS.map(d => (
            <Text key={d} style={styles.weekHeaderCell}>
              {d}
            </Text>
          ))}
        </View>

        <View style={styles.calendarGrid}>
          {cells.map((dateKey, idx) => {
            if (!dateKey) {
              return <View key={`blank-${idx}`} style={styles.emptyCell} />;
            }
            const dayNum = Number(dateKey.slice(8, 10));
            const rec = attendanceMap.get(dateKey);
            const holiday = holidayMap.get(dateKey);
            const isLeave = leaveDates.has(dateKey);
            const isToday = dateKey === todayKey;
            const hasBreaks = Boolean(rec?.breaks && rec.breaks.length > 0);
            const timeLabel = rec?.checkIn
              ? formatTimeShortLower(rec.checkIn)
              : '';

            return (
              <TouchableOpacity
                key={dateKey}
                activeOpacity={hasBreaks ? 0.75 : 1}
                onPress={() => {
                  if (!rec || !hasBreaks) return;
                  setBreakModal({
                    visible: true,
                    date: dateKey,
                    breaks: rec.breaks,
                    totalMinutes: rec.total_break_minutes || 0,
                  });
                }}
                style={[
                  styles.dayCell,
                  holiday && styles.dayCellHoliday,
                  isLeave && styles.dayCellLeave,
                  rec?.checkIn && styles.dayCellPresent,
                  isToday && styles.dayCellToday,
                ]}
              >
                <View style={styles.dayTopRow}>
                  <Text
                    style={[
                      styles.dayNumber,
                      holiday && styles.dayNumberHoliday,
                      isLeave && styles.dayNumberLeave,
                      rec?.checkIn && styles.dayNumberPresent,
                    ]}
                  >
                    {dayNum}
                  </Text>
                  {hasBreaks && <View style={styles.breakDot} />}
                </View>
                {holiday ? (
                  <Text style={styles.dayTagHoliday}>HOL</Text>
                ) : isLeave ? (
                  <Text style={styles.dayTagLeave}>LEAVE</Text>
                ) : timeLabel ? (
                  <Text style={styles.dayTagTime} numberOfLines={1}>
                    {timeLabel}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Social Pulse */}
      <View style={styles.socialCard}>
        <View style={styles.socialHeader}>
          <View style={styles.socialIconBox}>
            <GiftIcon size={17} color={colors.primary} />
          </View>
          <View>
            <Text style={styles.socialTitle}>Social Pulse</Text>
            <Text style={styles.socialSub}>Today&apos;s celebrations</Text>
          </View>
        </View>
        {celebrationItems.length === 0 ? (
          <Text style={styles.emptySocialText}>
            No celebrations scheduled today.
          </Text>
        ) : (
          celebrationItems.map((item, idx) => (
            <View
              key={`${item.person.id}-${idx}`}
              style={styles.celebrationRow}
            >
              <View style={styles.celIconWrap}>
                {item.accent === 'pink' ? (
                  <GiftIcon size={16} color="#DB2777" />
                ) : item.accent === 'amber' ? (
                  <AwardIcon size={16} color="#D97706" />
                ) : (
                  <HeartIcon size={16} color="#E11D48" />
                )}
              </View>
              <View style={styles.celBody}>
                <Text style={styles.celName}>{item.person.name}</Text>
                <Text style={styles.celMeta}>
                  {item.badge} • {item.person.role}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>

      <BreakHistoryModal
        visible={breakModal.visible}
        date={breakModal.date}
        breaks={breakModal.breaks}
        totalMinutes={breakModal.totalMinutes}
        onClose={() =>
          setBreakModal({ visible: false, date: '', breaks: [], totalMinutes: 0 })
        }
      />

      <TimingConfirmModal
        visible={confirmModal.visible}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={
          confirmModal.type === 'late' ? 'Continue Check-In' : 'Proceed Check-Out'
        }
        onCancel={() =>
          setConfirmModal({ visible: false, type: null, title: '', message: '' })
        }
        onConfirm={() => {
          const t = confirmModal.type;
          setConfirmModal({ visible: false, type: null, title: '', message: '' });
          if (t === 'late') executeCheckIn();
          if (t === 'early') executeCheckOut();
        }}
      />
    </ScrollView>
  );
};

const getStyles = createThemedStyles(() => ({
  scroll: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 14,
    paddingBottom: 26,
    gap: 14,
  },
  datePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  primaryBtn: {
    backgroundColor: colors.primary,
  },
  checkoutBtn: {
    backgroundColor: '#0F766E',
  },
  disabledBtn: {
    backgroundColor: '#94A3B8',
  },
  breakBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  resumeBtn: {
    backgroundColor: '#D97706',
  },
  breakBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: colors.border,
  },
  actionWhiteText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  breakBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.primary,
  },
  breakBtnTextDisabled: {
    color: colors.textMuted,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    paddingHorizontal: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  calendarCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  calNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  calSelectPair: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  monthSelect: {
    flex: 1.3,
  },
  yearSelect: {
    flex: 0.9,
  },
  calArrowPair: {
    flexDirection: 'row',
    gap: 6,
  },
  calArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeaderRow: {
    flexDirection: 'row',
  },
  weekHeaderCell: {
    width: '14.285%',
    textAlign: 'center',
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.textMuted,
    paddingVertical: 4,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  emptyCell: {
    width: '14.285%',
    height: 50,
  },
  dayCell: {
    width: '14.285%',
    height: 50,
    padding: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    justifyContent: 'space-between',
  },
  dayCellHoliday: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  dayCellLeave: {
    backgroundColor: '#ECFEFF',
    borderColor: '#A5F3FC',
  },
  dayCellPresent: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  dayCellToday: {
    borderWidth: 1.6,
    borderColor: colors.primary,
  },
  dayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayNumber: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  dayNumberHoliday: { color: '#DC2626' },
  dayNumberLeave: { color: '#0E7490' },
  dayNumberPresent: { color: '#047857' },
  breakDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  dayTagHoliday: { fontSize: 8.5, fontWeight: '800', color: '#DC2626' },
  dayTagLeave: { fontSize: 8.5, fontWeight: '800', color: '#0E7490' },
  dayTagTime: { fontSize: 8.5, fontWeight: '700', color: '#047857' },
  socialCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
    gap: 10,
  },
  socialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  socialIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  socialTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  socialSub: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  emptySocialText: {
    fontSize: 12.5,
    color: colors.textSecondary,
  },
  celebrationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 10,
  },
  celIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celBody: {
    flex: 1,
  },
  celName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  celMeta: {
    fontSize: 11.5,
    color: colors.textSecondary,
  },
  errorBanner: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B91C1C',
  },
  retryBtn: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
}));
