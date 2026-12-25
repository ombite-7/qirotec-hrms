import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { EmployeeNotification } from '../../services/mockEmployeeService';
import { colors } from '../../theme/colors';
import { formatISTDMY, formatTime12h } from '../../utils/dateUtils';
import {
  BellIcon,
  LogOutIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
} from './AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface EmployeeHeaderProps {
  userName: string;
  userEmail: string;
  screenTitle?: string;
  notifications: EmployeeNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNotificationNavigate: (notification: EmployeeNotification) => void;
  onViewAllNotifications?: () => void;
  onProfileClick?: () => void;
  onOpenDrawer?: () => void;
  onLogout: () => void;
}

export const EmployeeHeader: React.FC<EmployeeHeaderProps> = ({
  userName,
  userEmail,
  screenTitle = 'Dashboard',
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNotificationNavigate,
  onViewAllNotifications,
  onProfileClick,
  onOpenDrawer,
  onLogout,
}) => {
  const styles = getStyles();
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { isDark, themeColors, toggleTheme } = useTheme();

  const unreadCount = notifications.filter(n => !n.readStatus).length;
  const initials = (userName || 'U')
    .split(' ')
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <>
      <View
        style={[
          styles.header,
          {
            backgroundColor: themeColors.background,
            borderBottomColor: themeColors.border,
          },
        ]}
      >
        <View style={styles.brandGroup}>
          {onOpenDrawer && (
            <TouchableOpacity
              onPress={onOpenDrawer}
              activeOpacity={0.8}
              testID="open-drawer-button"
              accessibilityRole="button"
              accessibilityLabel="Open navigation menu"
              style={[
                styles.menuBtn,
                {
                  backgroundColor: themeColors.surface,
                  borderColor: themeColors.border,
                },
              ]}
            >
              <MenuIcon size={18} color={themeColors.primary} />
            </TouchableOpacity>
          )}
          <Text
            testID="header-screen-title"
            numberOfLines={1}
            style={[styles.screenTitle, { color: themeColors.textPrimary }]}
          >
            {screenTitle}
          </Text>
        </View>

        <View style={styles.rightActions}>
          <TouchableOpacity
            onPress={() => setNotifOpen(true)}
            style={[
              styles.bellBtn,
              {
                backgroundColor: themeColors.surface,
                borderColor: themeColors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <BellIcon size={20} color={themeColors.primary} />
            {unreadCount > 0 ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            ) : (
              <View style={styles.liveDot} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={toggleTheme}
            style={[
              styles.bellBtn,
              {
                backgroundColor: themeColors.surface,
                borderColor: themeColors.border,
              },
            ]}
            testID="theme-toggle-button"
            accessibilityRole="button"
            accessibilityLabel={
              isDark ? 'Switch to light theme' : 'Switch to dark theme'
            }
          >
            {isDark ? (
              <SunIcon size={18} color="#F59E0B" />
            ) : (
              <MoonIcon size={17} color={themeColors.primary} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setMenuOpen(true)}
            style={styles.accountBtn}
            testID="header-account-button"
            accessibilityRole="button"
            accessibilityLabel="Open account menu"
          >
            <View
              style={[
                styles.avatar,
                {
                  borderColor: themeColors.primary,
                  backgroundColor: themeColors.elevated,
                },
              ]}
            >
              <Text style={[styles.avatarText, { color: themeColors.primary }]}>
                {initials}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notifications Drawer Modal */}
      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setNotifOpen(false)}
          style={styles.modalBackdrop}
        >
          <View
            style={styles.notifCard}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.notifHeader}>
              <View>
                <Text style={styles.notifTitle}>Notifications</Text>
                {unreadCount > 0 && (
                  <Text style={styles.notifUnreadSub}>
                    You have {unreadCount} unread message{unreadCount > 1 ? 's' : ''}
                  </Text>
                )}
              </View>
              <TouchableOpacity onPress={() => setNotifOpen(false)}>
                <Text style={styles.closeX}>✕</Text>
              </TouchableOpacity>
            </View>

            {notifications.length === 0 ? (
              <View style={styles.emptyNotif}>
                <Text style={styles.emptyNotifTitle}>All caught up!</Text>
                <Text style={styles.emptyNotifSub}>
                  You don't have any notifications right now.
                </Text>
              </View>
            ) : (
              <FlatList
                data={notifications}
                keyExtractor={item => item._id}
                style={styles.notifList}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => {
                      if (!item.readStatus) {
                        onMarkRead(item._id);
                      }
                      setNotifOpen(false);
                      onNotificationNavigate(item);
                    }}
                    style={[
                      styles.notifRow,
                      !item.readStatus && styles.notifRowUnread,
                    ]}
                  >
                    <View style={styles.notifIconTile}>
                      <BellIcon size={14} color={colors.primary} />
                    </View>
                    <View style={styles.notifTextCol}>
                      <Text
                        style={[
                          styles.notifMsg,
                          !item.readStatus && styles.notifMsgUnread,
                        ]}
                      >
                        {item.message}
                      </Text>
                      <Text style={styles.notifTime}>
                        {formatISTDMY(item.timestamp)} · {formatTime12h(item.timestamp)}
                      </Text>
                    </View>
                    {!item.readStatus && <View style={styles.unreadDot} />}
                  </TouchableOpacity>
                )}
              />
            )}

            {notifications.length > 0 && (
              <View style={styles.notifFooter}>
                <TouchableOpacity
                  disabled={unreadCount === 0}
                  onPress={onMarkAllRead}
                >
                  <Text
                    style={[
                      styles.markAllText,
                      unreadCount === 0 && styles.markAllDisabled,
                    ]}
                  >
                    Mark all as read
                  </Text>
                </TouchableOpacity>
                {onViewAllNotifications && (
                  <TouchableOpacity
                    testID="notif-view-all-btn"
                    onPress={() => {
                      setNotifOpen(false);
                      onViewAllNotifications();
                    }}
                  >
                    <Text style={styles.viewAllText}>
                      View All ({notifications.length})
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Account Menu Modal */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setMenuOpen(false)}
          style={styles.modalBackdrop}
        >
          <View
            style={styles.accountCard}
            onStartShouldSetResponder={() => true}
          >
            <View style={styles.accountInfo}>
              <View style={styles.accountNameRow}>
                <Text style={styles.accountName}>{userName}</Text>
              </View>
              <Text style={styles.accountEmail}>{userEmail}</Text>
            </View>
            {onProfileClick && (
              <TouchableOpacity
                onPress={() => {
                  setMenuOpen(false);
                  onProfileClick();
                }}
                testID="account-menu-profile"
                style={styles.profileMenuRow}
              >
                <UserIcon size={16} color={colors.primary} />
                <Text style={styles.profileMenuText}>My Profile</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                setMenuOpen(false);
                onLogout();
              }}
              style={styles.logoutRow}
            >
              <LogOutIcon size={16} color={colors.dangerText} />
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const getStyles = createThemedStyles(() => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadBadge: {
    position: 'absolute',
    top: 3,
    right: 3,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    fontWeight: '800',
  },
  liveDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: colors.success,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  accountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    justifyContent: 'flex-start',
    paddingTop: 64,
    paddingHorizontal: 16,
  },
  notifCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    maxHeight: '70%',
    overflow: 'hidden',
  },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  notifTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  notifUnreadSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.secondary,
    marginTop: 2,
  },
  closeX: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textSecondary,
    padding: 4,
  },
  emptyNotif: {
    padding: 32,
    alignItems: 'center',
  },
  emptyNotifTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  emptyNotifSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  notifList: {
    maxHeight: 340,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  notifRowUnread: {
    backgroundColor: 'rgba(18, 99, 126, 0.04)',
  },
  notifIconTile: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.tealBadgeBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifTextCol: {
    flex: 1,
  },
  notifMsg: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  notifMsgUnread: {
    fontWeight: '700',
  },
  notifTime: {
    fontSize: 11,
    color: colors.textMuted,
    marginTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.secondary,
    marginTop: 5,
  },
  notifFooter: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  markAllDisabled: {
    color: colors.textMuted,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.secondary,
  },
  accountCard: {
    alignSelf: 'flex-end',
    width: 240,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  accountInfo: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 4,
  },
  accountNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  accountName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.textPrimary,
    flex: 1,
  },
  accountEmail: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  profileMenuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  profileMenuText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  logoutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  logoutText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.dangerText,
  },
}));
