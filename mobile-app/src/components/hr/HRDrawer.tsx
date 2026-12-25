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
  BanknoteIcon,
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LogOutIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
} from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

const fullLogo = require('../../assets/images/qirotech-full-logo.png');

export type HRWorkspaceRoute =
  | 'Dashboard'
  | 'Attendance'
  | 'Employee Management'
  | 'Employee Attendance'
  | 'Work Activity Logs'
  | 'Salary Management'
  | 'Leave Management'
  | 'Generate Letter'
  | 'Hiring'
  | 'Profile Verification'
  | 'Profile'
  | 'Notifications';

interface HRDrawerItem {
  id: Exclude<HRWorkspaceRoute, 'Notifications'>;
  label: string;
}

export const HR_DRAWER_ITEMS: HRDrawerItem[] = [
  { id: 'Dashboard', label: 'Dashboard' },
  { id: 'Attendance', label: 'Attendance' },
  { id: 'Employee Management', label: 'Employee Management' },
  { id: 'Employee Attendance', label: 'Employee Attendance' },
  { id: 'Work Activity Logs', label: 'Work Activity Logs' },
  { id: 'Salary Management', label: 'Salary Management' },
  { id: 'Leave Management', label: 'Leave Management' },
  { id: 'Generate Letter', label: 'Generate Letter' },
  { id: 'Hiring', label: 'Hiring' },
  { id: 'Profile Verification', label: 'Profile Verification' },
  { id: 'Profile', label: 'Profile' },
];

const renderDrawerIcon = (id: HRDrawerItem['id'], active: boolean) => {
  const iconColor = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'Dashboard':
      return <HomeIcon size={18} color={iconColor} />;
    case 'Attendance':
      return <CalendarIcon size={18} color={iconColor} />;
    case 'Employee Management':
      return <UsersIcon size={18} color={iconColor} />;
    case 'Employee Attendance':
      return <ClockIcon size={18} color={iconColor} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={iconColor} />;
    case 'Salary Management':
      return <BanknoteIcon size={18} color={iconColor} />;
    case 'Leave Management':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'Generate Letter':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'Hiring':
      return <UserCheckIcon size={18} color={iconColor} />;
    case 'Profile Verification':
      return <ShieldCheckIcon size={18} color={iconColor} />;
    case 'Profile':
    default:
      return <UserIcon size={18} color={iconColor} />;
  }
};

interface HRDrawerProps {
  visible: boolean;
  activeTab: HRWorkspaceRoute;
  userName?: string;
  userEmail?: string;
  onSelectTab: (tab: HRWorkspaceRoute) => void;
  onLogout?: () => void;
  onClose: () => void;
}

export const HRDrawer: React.FC<HRDrawerProps> = ({
  visible,
  activeTab,
  userName = 'HR Manager',
  userEmail = '',
  onSelectTab,
  onLogout,
  onClose,
}) => {
  const styles = getStyles();
  const initials = (userName || 'HR')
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
              testID="hr-close-drawer-button"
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
            {HR_DRAWER_ITEMS.map(item => {
              const isActive = activeTab === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  activeOpacity={0.82}
                  testID={`hr-drawer-item-${item.id}`}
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
              testID="hr-drawer-profile-footer"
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
                testID="hr-drawer-logout-button"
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
    paddingBottom: 14,
    gap: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 13,
    height: 42,
    borderRadius: 12,
  },
  menuItemActive: {
    backgroundColor: colors.primary,
  },
  menuLabel: {
    flex: 1,
    fontSize: 13.5,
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
    height: 42,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: colors.surface,
  },
  waveBack: {
    position: 'absolute',
    left: -30,
    right: -10,
    bottom: -36,
    height: 66,
    borderTopLeftRadius: 140,
    borderTopRightRadius: 120,
    backgroundColor: 'rgba(26, 157, 194, 0.14)',
  },
  waveFront: {
    position: 'absolute',
    left: -10,
    right: -30,
    bottom: -44,
    height: 66,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 160,
    backgroundColor: 'rgba(18, 99, 126, 0.18)',
  },
}));
