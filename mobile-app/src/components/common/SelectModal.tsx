import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import { ChevronIcon } from './AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

export interface SelectOption<T extends string | number> {
  label: string;
  value: T;
  disabled?: boolean;
}

interface SelectModalProps<T extends string | number> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  title?: string;
  placeholder?: string;
  disabled?: boolean;
  compact?: boolean;
}

export function SelectModal<T extends string | number>({
  value,
  options,
  onChange,
  title = 'Select Option',
  placeholder = 'Select...',
  disabled = false,
  compact = false,
}: SelectModalProps<T>) {
  const styles = getStyles();
  const [open, setOpen] = useState(false);
  const selected = options.find(opt => opt.value === value);

  return (
    <>
      <TouchableOpacity
        onPress={() => !disabled && setOpen(true)}
        disabled={disabled}
        activeOpacity={0.8}
        style={[
          styles.trigger,
          compact && styles.triggerCompact,
          disabled && styles.triggerDisabled,
        ]}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <Text
          numberOfLines={1}
          style={[styles.triggerText, !selected && styles.placeholderText]}
        >
          {selected ? selected.label : placeholder}
        </Text>
        <ChevronIcon direction="down" size={16} color={colors.primary} />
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
            style={styles.sheet}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{title}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.closeBtn}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={options}
              keyExtractor={item => String(item.value)}
              style={styles.list}
              renderItem={({ item }) => {
                const active = item.value === value;
                const isDisabled = Boolean(item.disabled);
                return (
                  <TouchableOpacity
                    disabled={isDisabled}
                    onPress={() => {
                      if (isDisabled) return;
                      onChange(item.value);
                      setOpen(false);
                    }}
                    style={[
                      styles.optionRow,
                      active && styles.optionRowActive,
                      isDisabled && styles.optionRowDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        active && styles.optionTextActive,
                        isDisabled && styles.optionTextDisabled,
                      ]}
                    >
                      {item.label}
                    </Text>
                    {active && <Text style={styles.check}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

const getStyles = createThemedStyles(() => ({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  triggerCompact: {
    minHeight: 38,
    paddingHorizontal: 10,
  },
  triggerDisabled: {
    opacity: 0.5,
  },
  triggerText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  placeholderText: {
    color: colors.textMuted,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '65%',
    overflow: 'hidden',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  closeBtn: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    paddingHorizontal: 4,
  },
  list: {
    padding: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 10,
  },
  optionRowActive: {
    backgroundColor: colors.tealBadgeBg,
  },
  optionRowDisabled: {
    opacity: 0.45,
  },
  optionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  optionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  optionTextDisabled: {
    color: colors.textMuted,
  },
  check: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primary,
  },
}));
