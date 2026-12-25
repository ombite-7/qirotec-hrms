import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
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
  SearchIcon,
  UsersIcon,
} from '../../components/common/AppIcons';
import { DatePickerModal } from '../../components/common/DatePickerModal';
import { SelectModal, SelectOption } from '../../components/common/SelectModal';
import { BreakHistoryModal } from '../../components/employee/BreakHistoryModal';
import { TimingConfirmModal } from '../../components/employee/TimingConfirmModal';
import {
  getLeaderAttendanceByDateApi,
  getLeaderAttendanceRangeApi,
  getLeaderCelebrationsApi,
  getLeaderHolidaysRangeApi,
  getLeaderMyLeavesForCalendarApi,
  getLeaderTeamAttendanceApi,
  leaderCheckInApi,
  leaderCheckOutApi,
  leaderEndBreakApi,
  leaderStartBreakApi,
} from '../../services/api/leaderApi';
import {
  AttendanceRecord,
  BreakSession,
  CelebrationPerson,
  CelebrationsResponse,
  HolidayRecord,
  LeaveRecord,
} from '../../services/mockEmployeeService';
import { TeamAttendanceResponse } from '../../services/mockLeaderService';
import { colors } from '../../theme/colors';
import {
  convertDMYToYMD,
  formatDMY,
  formatFullHeaderDate,
  formatTime12h,
  formatTimeShortLower,
  getISTDate,
  getMonthCalendarCells,
  getTodayISTKey,
  MONTHS,
  toYMD,
} from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface LeaderAttendanceScreenProps {
  initialMode?: 'self' | 'team';
  initialStatus?: string;
  onClearFilter?: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', message: string) => void;
}

const SHORT_DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const TEAM_STATUS_FILTERS = ['All', 'Present', 'Late', 'Leave', 'Absent'] as const;

const formatDurationMinutes = (mins: number): string => {
  if (!mins || mins <= 0) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

const flattenCelebrations = (data: CelebrationsResponse | null) => {
  if (!data) return [];
  const rows: { person: CelebrationPerson; badge: string; accent: 'pink' | 'amber' | 'rose' }[] = [];
  data.birthdays.forEach(p => rows.push({ person: p, badge: 'Happy Birthday!', accent: 'pink' }));
  data.workAnniversaries.forEach(p =>
    rows.push({
      person: p,
      badge: 'Work Anniversary',
      accent: 'amber',
    }),
  );
  data.marriageAnniversaries.forEach(p =>
    rows.push({ person: p, badge: 'Wedding Anniversary', accent: 'rose' }),
  );
  return rows;
};

export const LeaderAttendanceScreen: React.FC<LeaderAttendanceScreenProps> = ({
  initialMode,
  initialStatus,
  onClearFilter,
  onShowToast,
}) => {
  const styles = getStyles();
  const istNow = getISTDate();
  const [mode, setMode] = useState<'self' | 'team'>(
    initialMode || (initialStatus ? 'team' : 'self'),
  );

  // Self Attendance state
  const [selectedMonth, setSelectedMonth] = useState(istNow.getMonth());
  const [selectedYear, setSelectedYear] = useState(istNow.getFullYear());
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  const [monthlyRecords, setMonthlyRecords] = useState<AttendanceRecord[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [myLeaves, setMyLeaves] = useState<LeaveRecord[]>([]);
  const [celebrations, setCelebrations] = useState<CelebrationsResponse | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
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

  // Team Attendance state
  const [teamDateDMY, setTeamDateDMY] = useState<string>(formatDMY(getTodayISTKey()));
  const [teamData, setTeamData] = useState<TeamAttendanceResponse | null>(null);
  const [teamSearch, setTeamSearch] = useState('');
  const [teamDept, setTeamDept] = useState('All');
  const [teamStatusFilter, setTeamStatusFilter] = useState<string>(initialStatus || 'All');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    } else if (initialStatus) {
      setMode('team');
    }
    if (initialStatus) {
      setTeamStatusFilter(initialStatus);
    }
  }, [initialMode, initialStatus]);

  const loadSelfData = useCallback(async () => {
    const firstDay = new Date(selectedYear, selectedMonth, 1);
    const lastDay = new Date(selectedYear, selectedMonth + 1, 0);
    const startStr = toYMD(firstDay);
    const endStr = toYMD(lastDay);
    const todayKey = getTodayISTKey();

    const [todayRes, rangeRes, holidayRes, leaveRes, celRes] = await Promise.all([
      getLeaderAttendanceByDateApi(todayKey),
      getLeaderAttendanceRangeApi(startStr, endStr),
      getLeaderHolidaysRangeApi(startStr, endStr),
      getLeaderMyLeavesForCalendarApi(),
      getLeaderCelebrationsApi(),
    ]);

    setTodayRecord(todayRes);
    setMonthlyRecords(rangeRes);
    setHolidays(holidayRes);
    setMyLeaves(leaveRes);
    setCelebrations(celRes);
  }, [selectedMonth, selectedYear]);

  const loadTeamData = useCallback(async (dmy: string) => {
    const ymd = convertDMYToYMD(dmy) || getTodayISTKey();
    const res = await getLeaderTeamAttendanceApi(ymd);
    setTeamData(res);
  }, []);

  const loadAll = useCallback(async () => {
    setLoadError('');
    try {
      await Promise.all([loadSelfData(), loadTeamData(teamDateDMY)]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load attendance';
      setLoadError(msg);
      onShowToast('error', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadSelfData, loadTeamData, onShowToast, teamDateDMY]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const executeCheckIn = async () => {
    setActionLoading(true);
    try {
      const att = await leaderCheckInApi();
      setTodayRecord(att);
      onShowToast('success', 'Checked in successfully');
      await loadSelfData();
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Check-in failed');
    } finally {
      setActionLoading(false);
    }
  };

  const executeCheckOut = async () => {
    setActionLoading(true);
    try {
      const att = await leaderCheckOutApi();
      setTodayRecord(att);
      onShowToast('success', 'Checked out successfully');
      await loadSelfData();
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Check-out failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePrimaryAttendancePress = () => {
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
            'Standard office shift starts at 10:00 AM IST. Your check-in will be marked Late.',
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
      if (todayRecord.is_on_break) {
        const att = await leaderEndBreakApi();
        setTodayRecord(att);
        onShowToast('success', 'Break ended');
      } else {
        const att = await leaderStartBreakApi();
        setTodayRecord(att);
        onShowToast('success', 'Break started');
      }
      await loadSelfData();
    } catch (e) {
      onShowToast('error', e instanceof Error ? e.message : 'Break action failed');
    } finally {
      setActionLoading(false);
    }
  };

  const goPrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(y => y - 1);
    } else {
      setSelectedMonth(m => m - 1);
    }
  };

  const goNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(y => y + 1);
    } else {
      setSelectedMonth(m => m + 1);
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
  monthlyRecords.forEach(rec => attendanceMap.set(rec.date, rec));

  const holidayMap = new Map<string, HolidayRecord>();
  holidays.forEach(h => holidayMap.set(h.date, h));

  const approvedLeaveDates = new Set<string>();
  myLeaves.forEach(leave => {
    if (leave.status !== 'Approved') return;
    const cursor = new Date(`${leave.fromDate}T00:00:00`);
    const end = new Date(`${leave.toDate}T00:00:00`);
    while (cursor <= end) {
      approvedLeaveDates.add(toYMD(cursor));
      cursor.setDate(cursor.getDate() + 1);
    }
  });

  const cells = getMonthCalendarCells(selectedYear, selectedMonth);
  const todayKey = getTodayISTKey();
  const isCheckedIn = Boolean(todayRecord?.checkIn);
  const isCheckedOut = Boolean(todayRecord?.checkOut);
  const isOnBreak = Boolean(todayRecord?.is_on_break);
  const celebrationItems = flattenCelebrations(celebrations);

  // Team Attendance derived lists
  const teamEmployees = teamData?.employees || [];
  const deptOptions: SelectOption<string>[] = [
    { label: 'All Departments', value: 'All' },
    ...Array.from(new Set(teamEmployees.map(e => e.department).filter(Boolean))).map(d => ({
      label: d,
      value: d,
    })),
  ];

  const filteredTeamEmployees = teamEmployees.filter(emp => {
    const q = teamSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      emp.name.toLowerCase().includes(q) ||
      emp.employeeId.toLowerCase().includes(q) ||
      emp.position.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q);
    const matchesDept = teamDept === 'All' || emp.department === teamDept;
    const matchesStatus =
      teamStatusFilter === 'All' ||
      (emp.isOnHoliday ? teamStatusFilter === 'Holiday' : emp.status === teamStatusFilter);
    return matchesSearch && matchesDept && matchesStatus;
  });

  return (
    <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadAll();
          }}
          colors={[colors.primary]}
        />
      }
    >
      {/* Page Header */}
      {Boolean(loadError) && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{loadError}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              loadAll();
            }}
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={styles.headerBlock}>
        <View style={styles.headerIconBox}>
          <CalendarIcon size={24} color={colors.primary} />
        </View>
        <View style={styles.headerTextWrap}>
          <Text style={styles.pageTitle}>Attendance</Text>
          <View style={styles.datePill}>
            <CalendarIcon size={13} color={colors.primary} />
            <Text style={styles.datePillText}>{formatFullHeaderDate(istNow)}</Text>
          </View>
        </View>
      </View>

      {/* Segmented Switch: My Attendance vs Team Attendance */}
      <View style={styles.segmentWrap}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setMode('self')}
          testID="leader-att-mode-self"
          style={[styles.segmentBtn, mode === 'self' && styles.segmentBtnActive]}
        >
          <Text
            style={[
              styles.segmentLabel,
              mode === 'self' && styles.segmentLabelActive,
            ]}
          >
            My Attendance
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setMode('team')}
          testID="leader-att-mode-team"
          style={[styles.segmentBtn, mode === 'team' && styles.segmentBtnActive]}
        >
          <Text
            style={[
              styles.segmentLabel,
              mode === 'team' && styles.segmentLabelActive,
            ]}
          >
            Team Attendance
          </Text>
        </TouchableOpacity>
      </View>

      {mode === 'self' ? (
        <>
          {/* Equal Horizontal Check-In / Out & Take Break Controls */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              onPress={handlePrimaryAttendancePress}
              disabled={actionLoading || (isCheckedIn && isCheckedOut)}
              activeOpacity={0.85}
              testID="leader-self-checkin-btn"
              style={[
                styles.actionBtn,
                styles.primaryActionBtn,
                isCheckedIn && !isCheckedOut && styles.checkoutActionBtn,
                isCheckedIn && isCheckedOut && styles.disabledActionBtn,
              ]}
            >
              {isCheckedIn ? (
                <LogOutIcon size={16} color="#FFFFFF" />
              ) : (
                <LogInIcon size={16} color="#FFFFFF" />
              )}
              <Text style={styles.actionBtnTextWhite}>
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
              testID="leader-self-break-btn"
              style={[
                styles.actionBtn,
                isOnBreak ? styles.resumeBreakBtn : styles.takeBreakBtn,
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
                  isOnBreak && styles.actionBtnTextWhite,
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
              { label: 'Holiday', dotColor: '#EF4444' },
              { label: 'Present', dotColor: '#10B981' },
              { label: 'Leave', dotColor: '#1A9DC2' },
              { label: 'Today', dotColor: '#12637E' },
            ].map(item => (
              <View key={item.label} style={styles.legendItem}>
                <View
                  style={[styles.legendDot, { backgroundColor: item.dotColor }]}
                />
                <Text style={styles.legendLabel}>{item.label}</Text>
              </View>
            ))}
          </View>

          {/* Monthly Calendar Card */}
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
                  onPress={goPrevMonth}
                  style={styles.calArrowBtn}
                  accessibilityLabel="Previous month"
                >
                  <ChevronIcon direction="left" size={16} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={goNextMonth}
                  style={styles.calArrowBtn}
                  accessibilityLabel="Next month"
                >
                  <ChevronIcon direction="right" size={16} color={colors.primary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.weekHeaderRow}>
              {SHORT_DAY_LABELS.map(day => (
                <Text key={day} style={styles.weekHeaderCell}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {cells.map((dateKey, index) => {
                if (!dateKey) {
                  return <View key={`blank-${index}`} style={styles.emptyCell} />;
                }
                const dayNum = Number(dateKey.slice(8, 10));
                const rec = attendanceMap.get(dateKey);
                const holiday = holidayMap.get(dateKey);
                const isLeave = approvedLeaveDates.has(dateKey);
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
                      {hasBreaks && <View style={styles.breakIndicatorDot} />}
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

          {/* Social Pulse Card */}
          <View style={styles.socialCard}>
            <View style={styles.socialHeader}>
              <View style={styles.socialIconBox}>
                <GiftIcon size={17} color={colors.primary} />
              </View>
              <View>
                <Text style={styles.socialTitle}>Social Pulse</Text>
                <Text style={styles.socialSub}>Today&apos;s team celebrations</Text>
              </View>
            </View>

            {celebrationItems.length === 0 ? (
              <Text style={styles.emptySocialText}>
                No team milestones scheduled today.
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
                      {item.badge} • {item.person.role || 'Team'}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>
        </>
      ) : (
        <>
          {/* Team Attendance View */}
          {teamStatusFilter !== 'All' && (
            <View style={styles.activeFilterBar}>
              <Text style={styles.activeFilterText}>
                Filtered by Status: {teamStatusFilter}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setTeamStatusFilter('All');
                  onClearFilter?.();
                }}
              >
                <Text style={styles.clearFilterLink}>Clear Filter</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Date Picker & Read-Only Notice */}
          <View style={styles.teamFilterCard}>
            <View style={styles.teamDateRow}>
              <View style={styles.teamDateField}>
                <Text style={styles.filterLabel}>ATTENDANCE DATE</Text>
                <DatePickerModal
                  value={teamDateDMY}
                  onChange={nextDmy => {
                    setTeamDateDMY(nextDmy);
                    loadTeamData(nextDmy);
                  }}
                  placeholder="Select date"
                />
              </View>
              <View style={styles.teamDeptField}>
                <Text style={styles.filterLabel}>DEPARTMENT</Text>
                <SelectModal
                  value={teamDept}
                  options={deptOptions}
                  onChange={setTeamDept}
                  title="Filter Department"
                />
              </View>
            </View>

            <View style={styles.searchInputRow}>
              <SearchIcon size={16} color={colors.textMuted} />
              <TextInput
                value={teamSearch}
                onChangeText={setTeamSearch}
                placeholder="Search employee name, ID, role..."
                placeholderTextColor={colors.textMuted}
                style={styles.searchInput}
                testID="leader-team-att-search"
              />
            </View>

            {/* Status Filter Chips */}
            <ScrollView
keyboardShouldPersistTaps="handled"
keyboardDismissMode="on-drag"
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              {TEAM_STATUS_FILTERS.map(status => {
                const active = teamStatusFilter === status;
                return (
                  <TouchableOpacity
                    key={status}
                    onPress={() => setTeamStatusFilter(status)}
                    testID={`leader-team-att-status-${status}`}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {status}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {teamData?.isOnHoliday && (
            <View style={styles.holidayAlert}>
              <CalendarIcon size={17} color="#DC2626" />
              <View style={styles.holidayAlertBody}>
                <Text style={styles.holidayAlertTitle}>
                  Holiday / Weekly Off ({teamData.holidayName || 'Non-working day'})
                </Text>
                <Text style={styles.holidayAlertSub}>
                  Scheduled company holiday for {teamDateDMY}.
                </Text>
              </View>
            </View>
          )}

          {/* Team Summary Strip */}
          {teamData && (
            <View style={styles.summaryStrip}>
              {[
                { label: 'Present', count: teamData.summary.presentCount, color: '#15803D' },
                { label: 'Late', count: teamData.summary.lateCount, color: '#D97706' },
                { label: 'Leave', count: teamData.summary.leaveCount, color: colors.primary },
                { label: 'Absent', count: teamData.summary.absentCount, color: colors.dangerText },
              ].map(stat => (
                <TouchableOpacity
                  key={stat.label}
                  onPress={() =>
                    setTeamStatusFilter(prev =>
                      prev === stat.label ? 'All' : stat.label,
                    )
                  }
                  style={styles.summaryTile}
                >
                  <Text style={[styles.summaryNum, { color: stat.color }]}>
                    {stat.count}
                  </Text>
                  <Text style={styles.summaryLabel}>{stat.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Read-only Roster Notice */}
          <View style={styles.readOnlyNote}>
            <UsersIcon size={14} color={colors.primary} />
            <Text style={styles.readOnlyNoteText}>
              Daily team attendance summary (view-only for Team Leads).
            </Text>
          </View>

          {/* Team Attendance List */}
          {loading ? (
            <Text style={styles.emptyTeamText}>Loading team attendance…</Text>
          ) : filteredTeamEmployees.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTeamText}>
                No team attendance records match your filters.
              </Text>
            </View>
          ) : (
            filteredTeamEmployees.map(member => {
              const effectiveStatus = member.isOnHoliday ? 'Holiday' : member.status;
              const badgeStyle =
                effectiveStatus === 'Present'
                  ? styles.badgePresent
                  : effectiveStatus === 'Late'
                    ? styles.badgeLate
                    : effectiveStatus === 'Leave'
                      ? styles.badgeLeave
                      : styles.badgeAbsent;
              const badgeTextStyle =
                effectiveStatus === 'Present'
                  ? styles.badgePresentText
                  : effectiveStatus === 'Late'
                    ? styles.badgeLateText
                    : effectiveStatus === 'Leave'
                      ? styles.badgeLeaveText
                      : styles.badgeAbsentText;

              return (
                <View key={member._id} style={styles.memberCard}>
                  <View style={styles.memberTopRow}>
                    <View style={styles.memberInfoCol}>
                      <Text style={styles.memberName}>{member.name}</Text>
                      <Text style={styles.memberSub}>
                        {member.employeeId} • {member.department} • {member.position}
                      </Text>
                    </View>
                    <View style={[styles.memberStatusBadge, badgeStyle]}>
                      <Text style={[styles.memberStatusText, badgeTextStyle]}>
                        {effectiveStatus}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.memberMetricsRow}>
                    <View style={styles.metricCol}>
                      <Text style={styles.metricLabel}>CHECK-IN</Text>
                      <Text style={styles.metricVal}>
                        {member.checkIn ? formatTime12h(member.checkIn) : '—'}
                      </Text>
                    </View>
                    <View style={styles.metricCol}>
                      <Text style={styles.metricLabel}>CHECK-OUT</Text>
                      <Text style={styles.metricVal}>
                        {member.checkOut ? formatTime12h(member.checkOut) : '—'}
                      </Text>
                    </View>
                    <View style={styles.metricCol}>
                      <Text style={styles.metricLabel}>WORK HOURS</Text>
                      <Text style={styles.metricVal}>
                        {formatDurationMinutes(member.total_working_minutes)}
                      </Text>
                    </View>
                  </View>

                  {member.remarks ? (
                    <Text style={styles.memberRemarks}>{member.remarks}</Text>
                  ) : null}
                </View>
              );
            })
          )}
        </>
      )}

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
  headerBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    gap: 5,
  },
  pageTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.5,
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
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.primary,
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  segmentLabelActive: {
    color: '#FFFFFF',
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
  primaryActionBtn: {
    backgroundColor: colors.primary,
  },
  checkoutActionBtn: {
    backgroundColor: '#0F766E',
  },
  disabledActionBtn: {
    backgroundColor: '#94A3B8',
  },
  takeBreakBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  resumeBreakBtn: {
    backgroundColor: '#D97706',
  },
  breakBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: colors.border,
  },
  actionBtnTextWhite: {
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
    padding: 2,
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
  dayNumberHoliday: {
    color: '#DC2626',
  },
  dayNumberLeave: {
    color: '#0E7490',
  },
  dayNumberPresent: {
    color: '#047857',
  },
  breakIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  dayTagHoliday: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  dayTagLeave: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#0E7490',
  },
  dayTagTime: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#047857',
  },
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
    fontWeight: '500',
    color: colors.textSecondary,
  },
  emptySocialText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: colors.textSecondary,
    paddingVertical: 6,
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
    fontWeight: '500',
    color: colors.textSecondary,
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.infoBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.infoBorder,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  activeFilterText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  clearFilterLink: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.dangerText,
  },
  teamFilterCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 13,
    gap: 10,
  },
  teamDateRow: {
    flexDirection: 'row',
    gap: 10,
  },
  teamDateField: {
    flex: 1,
    gap: 4,
  },
  teamDeptField: {
    flex: 1,
    gap: 4,
  },
  filterLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.textMuted,
    letterSpacing: 0.4,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.background,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 11,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  chipRow: {
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  holidayAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
  },
  holidayAlertBody: {
    flex: 1,
  },
  holidayAlertTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991B1B',
  },
  holidayAlertSub: {
    fontSize: 11.5,
    color: '#B91C1C',
    marginTop: 2,
  },
  summaryStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryTile: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  summaryNum: {
    fontSize: 18,
    fontWeight: '900',
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  readOnlyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 4,
  },
  readOnlyNoteText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  emptyTeamText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  memberCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
  },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  memberInfoCol: {
    flex: 1,
    gap: 2,
  },
  memberName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  memberSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  memberStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 99,
    borderWidth: 1,
  },
  badgePresent: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  badgeLate: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  badgeLeave: {
    backgroundColor: colors.infoBg,
    borderColor: colors.infoBorder,
  },
  badgeAbsent: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  memberStatusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  badgePresentText: {
    color: '#15803D',
  },
  badgeLateText: {
    color: '#B45309',
  },
  badgeLeaveText: {
    color: colors.primary,
  },
  badgeAbsentText: {
    color: colors.dangerText,
  },
  memberMetricsRow: {
    flexDirection: 'row',
    backgroundColor: colors.background,
    borderRadius: 11,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  metricCol: {
    flex: 1,
    gap: 2,
  },
  metricLabel: {
    fontSize: 9.5,
    fontWeight: '800',
    color: colors.textMuted,
  },
  metricVal: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  memberRemarks: {
    fontSize: 11.5,
    fontWeight: '500',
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
