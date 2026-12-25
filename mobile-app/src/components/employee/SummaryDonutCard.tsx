import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { CheckSquareIcon } from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

export interface DonutSlice {
  name: string;
  value: number;
  color: string;
}

interface SummaryDonutCardProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  slices: DonutSlice[];
  totalCount: number;
  centerLabel?: string;
  onSlicePress?: (slice: DonutSlice) => void;
}

interface ArcSegment {
  key: string;
  startDeg: number;
  sweepDeg: number;
  color: string;
}

const RING_SIZE = 120;
const HALF_SIZE = RING_SIZE / 2;
const RING_STROKE = 14;
const INNER_SIZE = RING_SIZE - RING_STROKE * 2;

export const SummaryDonutCard: React.FC<SummaryDonutCardProps> = ({
  title,
  actionLabel = 'View All',
  onAction,
  slices,
  totalCount,
  centerLabel = 'Assigned Tasks',
  onSlicePress,
}) => {
  const styles = getStyles();
  const sumValues = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0);

  const segments: ArcSegment[] = [];
  if (sumValues > 0) {
    let cursorDeg = 0;
    slices.forEach(slice => {
      const value = Math.max(0, slice.value);
      if (value === 0) return;
      const totalSweep = (value / sumValues) * 360;
      if (totalSweep > 180) {
        segments.push({
          key: `${slice.name}-a`,
          startDeg: cursorDeg,
          sweepDeg: 180,
          color: slice.color,
        });
        segments.push({
          key: `${slice.name}-b`,
          startDeg: cursorDeg + 180,
          sweepDeg: totalSweep - 180,
          color: slice.color,
        });
      } else {
        segments.push({
          key: slice.name,
          startDeg: cursorDeg,
          sweepDeg: totalSweep,
          color: slice.color,
        });
      }
      cursorDeg += totalSweep;
    });
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconBadge}>
            <CheckSquareIcon size={15} color={colors.primary} />
          </View>
          <Text style={styles.title}>{title}</Text>
        </View>
        {onAction && (
          <TouchableOpacity onPress={onAction} activeOpacity={0.7}>
            <Text style={styles.actionText}>{actionLabel} →</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.body}>
        {/* True Circular Segmented Donut Visualization */}
        <View style={styles.ringWrap}>
          <View style={styles.ringBaseTrack} />
          {segments.map(seg => (
            <View
              key={seg.key}
              style={[
                styles.fullBox,
                { transform: [{ rotate: `${seg.startDeg}deg` }] },
              ]}
            >
              <View style={styles.rightHalfClip}>
                <View
                  style={[
                    styles.rotatedInnerBox,
                    { transform: [{ rotate: `${seg.sweepDeg}deg` }] },
                  ]}
                >
                  <View style={styles.leftHalfClip}>
                    <View
                      style={[styles.segmentRing, { borderColor: seg.color }]}
                    />
                  </View>
                </View>
              </View>
            </View>
          ))}
          <View style={styles.ringInnerCutout}>
            <Text style={styles.totalVal}>{totalCount}</Text>
            <Text style={styles.centerLabel}>{centerLabel}</Text>
          </View>
        </View>

        {/* Legend Rows */}
        <View style={styles.legendList}>
          {slices.map(item => {
            const pct =
              totalCount > 0
                ? ((item.value / totalCount) * 100).toFixed(1)
                : '0.0';
            return (
              <TouchableOpacity
                key={item.name}
                disabled={!onSlicePress || item.value === 0}
                onPress={() => onSlicePress?.(item)}
                activeOpacity={0.7}
                style={styles.legendRow}
              >
                <View style={styles.legendLeft}>
                  <View style={[styles.dot, { backgroundColor: item.color }]} />
                  <Text
                    style={[
                      styles.legendName,
                      item.value === 0 && styles.legendNameMuted,
                    ]}
                  >
                    {item.name}
                  </Text>
                </View>
                <Text style={styles.legendVal}>
                  {item.value}{' '}
                  <Text style={styles.legendPct}>({pct}%)</Text>
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const getStyles = createThemedStyles(() => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  actionText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ringBaseTrack: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: HALF_SIZE,
    borderWidth: RING_STROKE,
    borderColor: colors.border,
  },
  fullBox: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
  },
  rightHalfClip: {
    position: 'absolute',
    left: HALF_SIZE,
    top: 0,
    width: HALF_SIZE,
    height: RING_SIZE,
    overflow: 'hidden',
  },
  rotatedInnerBox: {
    position: 'absolute',
    left: -HALF_SIZE,
    top: 0,
    width: RING_SIZE,
    height: RING_SIZE,
  },
  leftHalfClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: HALF_SIZE,
    height: RING_SIZE,
    overflow: 'hidden',
  },
  segmentRing: {
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: HALF_SIZE,
    borderWidth: RING_STROKE,
  },
  ringInnerCutout: {
    width: INNER_SIZE,
    height: INNER_SIZE,
    borderRadius: INNER_SIZE / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  totalVal: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  centerLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  legendList: {
    flex: 1,
    gap: 12,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  legendNameMuted: {
    color: colors.textSecondary,
  },
  legendVal: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  legendPct: {
    fontWeight: '500',
    color: colors.textSecondary,
  },
}));
