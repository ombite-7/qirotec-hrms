import React, { useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { BellIcon, RefreshIcon } from '../../components/common/AppIcons';
import { EmployeeNotification } from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { formatISTDMY, formatTime12h } from '../../utils/dateUtils';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeNotificationsScreenProps {
  notifications: EmployeeNotification[];
  loading?: boolean;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onRefresh: () => Promise<void> | void;
  onNotificationNavigate: (notification: EmployeeNotification) => void;
}

type NotificationFilter = 'all' | 'unread' | 'read';

export const EmployeeNotificationsScreen: React.FC<
  EmployeeNotificationsScreenProps
> = ({
  notifications,
  loading = false,
  onMarkRead,
  onMarkAllRead,
  onRefresh,
  onNotificationNavigate,
}) => {
  const styles = getStyles();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const unreadCount = notifications.filter(n => !n.readStatus).length;
  const readCount = notifications.length - unreadCount;

  const filteredNotifications = notifications.filter(n => {
    if (filter === 'unread') return !n.readStatus;
    if (filter === 'read') return Boolean(n.readStatus);
    return true;
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handlePressNotification = (notification: EmployeeNotification) => {
    if (!notification.readStatus) {
      onMarkRead(notification._id);
    }
    onNotificationNavigate(notification);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          colors={[colors.primary]}
        />
      }
    >
      <View style={styles.headerBlock}>
        <View style={styles.headerTopRow}>
          <Text style={styles.unreadSub}>
            {unreadCount > 0
              ? `You have ${unreadCount} unread message${unreadCount > 1 ? 's' : ''}`
              : 'All caught up!'}
          </Text>

          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live</Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            onPress={onMarkAllRead}
            disabled={unreadCount === 0}
            activeOpacity={0.8}
            style={[
              styles.markAllBtn,
              unreadCount === 0 && styles.markAllDisabled,
            ]}
          >
            <Text
              style={[
                styles.markAllText,
                unreadCount === 0 && styles.markAllTextDisabled,
              ]}
            >
              Mark all as read
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleRefresh}
            activeOpacity={0.8}
            style={styles.refreshBtn}
          >
            <RefreshIcon size={15} color={colors.primary} />
            <Text style={styles.refreshText}>Refresh</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Bar */}
      <View style={styles.filterRow}>
        {(
          [
            { id: 'all', label: `All (${notifications.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'read', label: `Read (${readCount})` },
          ] as { id: NotificationFilter; label: string }[]
        ).map(tab => {
          const active = filter === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setFilter(tab.id)}
              activeOpacity={0.8}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Notification Feed */}
      <View style={styles.feedCard}>
        {loading ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Loading notifications...</Text>
          </View>
        ) : filteredNotifications.length === 0 ? (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIconBox}>
              <BellIcon size={24} color={colors.textMuted} />
            </View>
            <Text style={styles.emptyTitle}>
              {notifications.length === 0
                ? 'All caught up!'
                : filter === 'unread'
                  ? 'No unread notifications'
                  : 'No read notifications yet'}
            </Text>
            <Text style={styles.emptySub}>
              {notifications.length === 0
                ? "You don't have any notifications right now."
                : 'Switch filters above to view other notifications.'}
            </Text>
          </View>
        ) : (
          filteredNotifications.map((notification, index) => {
            const isUnread = !notification.readStatus;
            const isLast = index === filteredNotifications.length - 1;

            return (
              <TouchableOpacity
                key={notification._id}
                onPress={() => handlePressNotification(notification)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Open notification: ${notification.message}`}
                style={[
                  styles.row,
                  isUnread && styles.rowUnread,
                  isLast && styles.rowLast,
                ]}
              >
                <View
                  style={[
                    styles.iconTile,
                    isUnread ? styles.iconTileUnread : styles.iconTileRead,
                  ]}
                >
                  <BellIcon
                    size={16}
                    color={isUnread ? colors.primary : colors.textMuted}
                  />
                </View>

                <View style={styles.rowBody}>
                  <Text style={[styles.msg, isUnread && styles.msgUnread]}>
                    {notification.message}
                  </Text>
                  <View style={styles.rowMeta}>
                    <Text style={styles.time}>
                      {formatISTDMY(notification.timestamp)} ·{' '}
                      {formatTime12h(notification.timestamp)}
                    </Text>
                    {isUnread && (
                      <TouchableOpacity
                        onPress={() => onMarkRead(notification._id)}
                        style={styles.inlineMarkBtn}
                      >
                        <Text style={styles.inlineMarkText}>Mark read</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {isUnread && <View style={styles.unreadDot} />}
              </TouchableOpacity>
            );
          })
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
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: colors.textPrimary,
    letterSpacing: -0.4,
  },
  unreadSub: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondary,
    marginTop: 2,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F0FDF4',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.success,
  },
  liveText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#16A34A',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  markAllBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  markAllDisabled: {
    opacity: 0.55,
  },
  markAllText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  markAllTextDisabled: {
    color: colors.textMuted,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  refreshText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: colors.primary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  feedCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  emptyBox: {
    padding: 34,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  emptySub: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowUnread: {
    backgroundColor: 'rgba(18, 99, 126, 0.04)',
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileUnread: {
    backgroundColor: 'rgba(18, 99, 126, 0.1)',
  },
  iconTileRead: {
    backgroundColor: colors.background,
  },
  rowBody: {
    flex: 1,
    gap: 6,
  },
  msg: {
    fontSize: 13.5,
    color: colors.textPrimary,
    lineHeight: 19,
  },
  msgUnread: {
    fontWeight: '700',
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  time: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
  },
  inlineMarkBtn: {
    backgroundColor: colors.tealBadgeBg,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  inlineMarkText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: colors.primary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary,
    marginTop: 5,
  },
}));
