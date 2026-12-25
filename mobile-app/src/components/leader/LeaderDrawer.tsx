import React from 'react';
import {
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors } from '../../theme/colors';
import {
  AlertTriangleIcon,
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LayersIcon,
  LogOutIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
} from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

const fullLogo = require('../../assets/images/qirotech-full-logo.png');

export type LeaderWorkspaceRoute =
  | 'Dashboard'
  | 'Attendance'
  | 'Contact Employee'
  | 'My Teams'
  | 'My Projects'
  | 'Assign Task'
  | 'Work Activity Logs'
  | 'Issues'
  | 'Leaves'
  | 'Hiring Requirements'
  | 'Profile'
  | 'Notifications';

interface LeaderDrawerItem {
  id: Exclude<LeaderWorkspaceRoute, 'Notifications'>;
  label: string;
}

export const LEADER_DRAWER_ITEMS: LeaderDrawerItem[] = [
  { id: 'Dashboard', label: 'Dashboard' },
  { id: 'Attendance', label: 'Attendance' },
  { id: 'Contact Employee', label: 'Employee Management' },
  { id: 'My Teams', label: 'Teams' },
  { id: 'My Projects', label: 'Projects' },
  { id: 'Assign Task', label: 'Assigned Task' },
  { id: 'Work Activity Logs', label: 'Work Activity Logs' },
  { id: 'Issues', label: 'Issues' },
  { id: 'Leaves', label: 'Leaves' },
  { id: 'Hiring Requirements', label: 'Hiring Requirement' },
  { id: 'Profile', label: 'Profile' },
];

const renderDrawerIcon = (id: LeaderDrawerItem['id'], active: boolean) => {
  const iconColor = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'Dashboard':
      return <HomeIcon size={18} color={iconColor} />;
    case 'Attendance':
      return <CalendarIcon size={18} color={iconColor} />;
    case 'Contact Employee':
      return <UsersIcon size={18} color={iconColor} />;
    case 'My Teams':
      return <LayersIcon size={18} color={iconColor} />;
    case 'My Projects':
      return <BriefcaseIcon size={18} color={iconColor} />;
    case 'Assign Task':
      return <CheckSquareIcon size={18} color={iconColor} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={iconColor} />;
    case 'Issues':
      return <AlertTriangleIcon size={18} color={iconColor} />;
    case 'Leaves':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'Hiring Requirements':
      return <UserCheckIcon size={18} color={iconColor} />;
    case 'Profile':
    default:
      return <UserIcon size={18} color={iconColor} />;
  }
};

interface LeaderDrawerProps {
  visible: boolean;
  activeTab: LeaderWorkspaceRoute;
  userName?: string;
  userEmail?: string;
  onSelectTab: (tab: LeaderWorkspaceRoute) => void;
  onLogout?: () => void;
  onClose: () => void;
}

export const LeaderDrawer: React.FC<LeaderDrawerProps> = ({
  visible,
  activeTab,
  userName = 'Leader',
  userEmail = '',
  onSelectTab,
  onLogout,
  onClose,
}) => {
  const styles = getStyles();
  const initials = (userName || 'L')
    .split(' ')
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlayRow}>
        <View style={styles.drawerPanel}>
          <View style={styles.logoHeader}>
            <Image
              source={fullLogo}
              style={styles.fullLogo}
              resizeMode="contain"
            />
            <TouchableOpacity
              onPress={onClose}
              testID="leader-close-drawer-button"
              accessibilityLabel="Close navigation menu"
              style={styles.closeBtn}
            >
              <Text style={styles.closeGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {LEADER_DRAWER_ITEMS.map(item => {
              const isActive = activeTab === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  activeOpacity={0.82}
                  testID={`leader-drawer-item-${item.id}`}
                  style={[styles.menuItem, isActive && styles.menuItemActive]}
                >
                  {renderDrawerIcon(item.id, isActive)}
                  <Text
                    style={[
                      styles.menuLabel,
                      isActive && styles.menuLabelActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.drawerFooter}>
            <TouchableOpacity
              onPress={() => {
                onSelectTab('Profile');
                onClose();
              }}
              activeOpacity={0.82}
              testID="leader-drawer-profile-footer"
              style={styles.profileFooterBtn}
            >
              <View style={styles.footerAvatar}>
                <Text style={styles.footerAvatarText}>{initials}</Text>
              </View>
              <View style={styles.footerProfileInfo}>
                <Text style={styles.footerUserName} numberOfLines={1}>
                  {userName}
                </Text>
                {userEmail ? (
                  <Text style={styles.footerUserEmail} numberOfLines={1}>
                    {userEmail}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>

            {onLogout && (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onLogout();
                }}
                activeOpacity={0.82}
                testID="leader-drawer-logout-button"
                style={styles.signOutBtn}
              >
                <LogOutIcon size={17} color={colors.dangerText} />
                <Text style={styles.signOutText}>Sign Out</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.waveFooter} pointerEvents="none">
            <View style={styles.waveBack} />
            <View style={styles.waveFront} />
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={1}
          onPress={onClose}
          style={styles.backdropRest}
        />
      </View>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  overlayRow: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.backdrop,
  },
  drawerPanel: {
    width: '70%',
    maxWidth: 262,
    height: '100%',
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  backdropRest: {
    flex: 1,
  },
  logoHeader: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    paddingLeft: 16,
    paddingRight: 44,
    paddingTop: 30,
    paddingBottom: 14,
    position: 'relative',
  },
  fullLogo: {
    width: 196,
    height: 58,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 10,
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeGlyph: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textMuted,
  },
  menuScroll: {
    flex: 1,
  },
  menuScrollContent: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 16,
    gap: 5,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 13,
  },
  menuItemActive: {
    backgroundColor: colors.primary,
  },
  menuLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  menuLabelActive: {
    color: '#FFFFFF',
  },
  drawerFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
    gap: 6,
    backgroundColor: colors.surface,
  },
  profileFooterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.background,
  },
  footerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  footerProfileInfo: {
    flex: 1,
  },
  footerUserName: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  footerUserEmail: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 11,
    backgroundColor: colors.dangerBg,
  },
  signOutText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.dangerText,
  },
  waveFooter: {
    height: 46,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.surface,
  },
  waveBack: {
    position: 'absolute',
    left: -30,
    right: -10,
    bottom: -36,
    height: 70,
    borderTopLeftRadius: 140,
    borderTopRightRadius: 120,
    backgroundColor: 'rgba(26, 157, 194, 0.14)',
  },
  waveFront: {
    position: 'absolute',
    left: -10,
    right: -30,
    bottom: -44,
    height: 70,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 160,
    backgroundColor: 'rgba(18, 99, 126, 0.18)',
  },
}));
