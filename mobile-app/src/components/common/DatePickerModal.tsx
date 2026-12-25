import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import {
  formatDMY,
  getMonthCalendarCells,
  MONTHS,
  parseDMY,
  SHORT_MONTHS,
  SHORT_WEEKDAYS,
} from '../../utils/dateUtils';
import { CalendarIcon, ChevronIcon } from './AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface DatePickerModalProps {
  value: string;
  onChange: (dmy: string) => void;
  placeholder?: string;
  disabled?: boolean;
  maxDate?: Date;
  allowClear?: boolean;
}

export const DatePickerModal: React.FC<DatePickerModalProps> = ({
  value,
  onChange,
  placeholder = 'DD/MM/YYYY',
  disabled = false,
  maxDate,
  allowClear = false,
}) => {
  const styles = getStyles();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<'days' | 'months' | 'years'>('days');
  const [cursor, setCursor] = useState<Date>(() => parseDMY(value) || new Date());

  useEffect(() => {
    const parsed = parseDMY(value);
    if (parsed) {
      setCursor(parsed);
    }
  }, [value]);

  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const cells = getMonthCalendarCells(year, monthIndex);

  const currentYear = maxDate ? maxDate.getFullYear() : new Date().getFullYear();
  const selectableYears = Array.from(
    { length: 15 },
    (_, i) => (maxDate ? currentYear : currentYear + 2) - i,
  );

  const handleOpen = () => {
    if (disabled) return;
    setCursor(parseDMY(value) || new Date());
    setView('days');
    setOpen(true);
  };

  const handleDayPress = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map(Number);
    const chosen = new Date(y, m - 1, d);
    if (maxDate && chosen > maxDate) return;
    onChange(formatDMY(chosen));
    setOpen(false);
  };

  return (
    <>
      <TouchableOpacity
        onPress={handleOpen}
        disabled={disabled}
        activeOpacity={0.8}
        style={[styles.inputBox, disabled && styles.inputDisabled]}
        accessibilityRole="button"
      >
        <Text style={[styles.inputText, !value && styles.placeholder]}>
          {value || placeholder}
        </Text>
        <CalendarIcon size={16} color={colors.primary} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setOpen(false)}
          style={styles.backdrop}
        >
          <View
            style={styles.card}
            onStartShouldSetResponder={() => true}
          >
            {/* Header */}
            <View style={styles.header}>
              {view === 'days' ? (
                <>
                  <TouchableOpacity
                    onPress={() => setCursor(new Date(year, monthIndex - 1, 1))}
                    style={styles.arrowBtn}
                  >
                    <ChevronIcon direction="left" size={20} color={colors.primary} />
                  </TouchableOpacity>
                  <View style={styles.monthYearRow}>
                    <TouchableOpacity onPress={() => setView('months')}>
                      <Text style={styles.headerLink}>{MONTHS[monthIndex]}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setView('years')}>
                      <Text style={styles.headerLink}>{year}</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    onPress={() => setCursor(new Date(year, monthIndex + 1, 1))}
                    style={styles.arrowBtn}
                  >
                    <ChevronIcon direction="right" size={20} color={colors.primary} />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={styles.headerLink}>
                    {view === 'months' ? `Select Month (${year})` : 'Select Year'}
                  </Text>
                  <TouchableOpacity onPress={() => setView('days')}>
                    <Text style={styles.backText}>Back</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Body */}
            {view === 'years' ? (
              <ScrollView style={styles.pickerScroll}>
                <View style={styles.grid4}>
                  {selectableYears.map(yr => (
                    <TouchableOpacity
                      key={yr}
                      onPress={() => {
                        setCursor(new Date(yr, monthIndex, 1));
                        setView('months');
                      }}
                      style={[
                        styles.pillCell,
                        yr === year && styles.pillCellActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          yr === year && styles.pillTextActive,
                        ]}
                      >
                        {yr}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            ) : view === 'months' ? (
              <View style={styles.grid3}>
                {SHORT_MONTHS.map((mName, idx) => (
                  <TouchableOpacity
                    key={mName}
                    onPress={() => {
                      setCursor(new Date(year, idx, 1));
                      setView('days');
                    }}
                    style={[
                      styles.pillCell3,
                      idx === monthIndex && styles.pillCellActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        idx === monthIndex && styles.pillTextActive,
                      ]}
                    >
                      {mName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {SHORT_WEEKDAYS.map(day => (
                    <Text key={day} style={styles.weekLabel}>
                      {day}
                    </Text>
                  ))}
                </View>
                <View style={styles.daysGrid}>
                  {cells.map((cell, idx) => {
                    if (!cell) {
                      return <View key={`e-${idx}`} style={styles.dayCell} />;
                    }
                    const [cy, cm, cd] = cell.split('-').map(Number);
                    const cellDate = new Date(cy, cm - 1, cd);
                    const formatted = formatDMY(cellDate);
                    const selected = Boolean(value && value === formatted);
                    const isDisabled = Boolean(maxDate && cellDate > maxDate);

                    return (
                      <TouchableOpacity
                        key={cell}
                        disabled={isDisabled}
                        onPress={() => handleDayPress(cell)}
                        style={[
                          styles.dayCell,
                          selected && styles.dayCellSelected,
                          isDisabled && styles.dayCellDisabled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            selected && styles.dayTextSelected,
                          ]}
                        >
                          {cd}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <View style={styles.footerRow}>
              {allowClear && Boolean(value) && (
                <TouchableOpacity
                  onPress={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  style={styles.closeBtn}
                >
                  <Text style={styles.clearBtnText}>Clear Date</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const getStyles = createThemedStyles(() => ({
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    gap: 8,
  },
  inputDisabled: {
    opacity: 0.5,
  },
  inputText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.primary,
  },
  placeholder: {
    color: colors.textMuted,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  arrowBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: colors.tealBadgeBg,
  },
  monthYearRow: {
    flexDirection: 'row',
    gap: 8,
  },
  headerLink: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.primary,
  },
  backText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.secondary,
  },
  pickerScroll: {
    maxHeight: 220,
  },
  grid4: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  grid3: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillCell: {
    width: '22.5%',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  pillCell3: {
    width: '31%',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: colors.background,
  },
  pillCellActive: {
    backgroundColor: colors.primary,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  pillTextActive: {
    color: colors.surface,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekLabel: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  dayCellSelected: {
    backgroundColor: colors.primary,
  },
  dayCellDisabled: {
    opacity: 0.35,
  },
  dayText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  dayTextSelected: {
    color: colors.surface,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginTop: 12,
  },
  closeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  clearBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.dangerText,
  },
}));
