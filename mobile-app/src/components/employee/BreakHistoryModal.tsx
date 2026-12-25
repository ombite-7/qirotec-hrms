import React from 'react';
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BreakSession } from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { formatTimeShortLower } from '../../utils/dateUtils';
import { CoffeeIcon } from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface BreakHistoryModalProps {
  visible: boolean;
  date: string;
  breaks: BreakSession[];
  totalMinutes: number;
  onClose: () => void;
}

export const BreakHistoryModal: React.FC<BreakHistoryModalProps> = ({
  visible,
  date,
  breaks,
  totalMinutes,
  onClose,
}) => {
  const styles = getStyles();
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const formattedTotal = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        style={styles.backdrop}
      >
        <View
          style={styles.card}
          onStartShouldSetResponder={() => true}
        >
          <View style={styles.topAccent} />

          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.coffeeCircle}>
                <CoffeeIcon size={18} color="#D97706" />
              </View>
              <View>
                <Text style={styles.title}>Break History</Text>
                <Text style={styles.dateText}>{date}</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryLabel}>Total Break Time</Text>
            <Text style={styles.summaryVal}>{formattedTotal}</Text>
          </View>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {breaks.length === 0 ? (
              <Text style={styles.emptyText}>No break sessions recorded.</Text>
            ) : (
              breaks.map((b, idx) => {
                const startTime = formatTimeShortLower(b.start);
                const endTime = b.end ? formatTimeShortLower(b.end) : 'Ongoing';
                const diffMin =
                  b.start && b.end
                    ? Math.round(
                        (new Date(b.end).getTime() - new Date(b.start).getTime()) /
                          60000,
                      )
                    : null;

                return (
                  <View key={`${b.start}-${idx}`} style={styles.sessionCard}>
                    <View style={styles.indexBadge}>
                      <Text style={styles.indexText}>#{idx + 1}</Text>
                    </View>
                    <View style={styles.sessionInfo}>
                      <View style={styles.timeRow}>
                        <Text style={styles.timeText}>{startTime}</Text>
                        <Text style={styles.arrow}>→</Text>
                        <Text
                          style={[
                            styles.timeText,
                            !b.end && styles.ongoingText,
                          ]}
                        >
                          {endTime}
                        </Text>
                      </View>
                      {diffMin !== null && (
                        <Text style={styles.durationText}>
                          Duration:{' '}
                          {diffMin >= 60
                            ? `${Math.floor(diffMin / 60)}h ${diffMin % 60}m`
                            : `${diffMin} min`}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  topAccent: {
    height: 5,
    backgroundColor: '#F59E0B',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  coffeeCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.elevated,
  },
  closeText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.textSecondary,
  },
  summaryPill: {
    marginHorizontal: 20,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#B45309',
  },
  summaryVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#D97706',
  },
  list: {
    maxHeight: 260,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    gap: 10,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 20,
    fontSize: 13,
    color: colors.textSecondary,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  indexBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  sessionInfo: {
    flex: 1,
    gap: 2,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  ongoingText: {
    color: '#D97706',
  },
  arrow: {
    color: colors.textMuted,
    fontWeight: '700',
  },
  durationText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
}));
