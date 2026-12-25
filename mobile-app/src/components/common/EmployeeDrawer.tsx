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
  UserIcon,
} from './AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

const fullLogo = require('../../assets/images/qirotech-full-logo.png');

export type EmployeeWorkspaceRoute =
  | 'dashboard'
  | 'attendance'
  | 'tasks'
  | 'projects'
  | 'teams'
  | 'worklogs'
  | 'issues'
  | 'leaves'
  | 'holidays'
  | 'profile'
  | 'documents'
  | 'salary'
  | 'contacts'
  | 'notifications';

interface DrawerItem {
  id: EmployeeWorkspaceRoute;
  label: string;
}

const DRAWER_MENU_ITEMS: DrawerItem[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'tasks', label: 'My Tasks' },
  { id: 'projects', label: 'My Projects' },
  { id: 'teams', label: 'My Teams' },
  { id: 'worklogs', label: 'Work Activity Logs' },
  { id: 'issues', label: 'Raise Ticket' },
  { id: 'leaves', label: 'Apply Leave' },
  { id: 'profile', label: 'Profile' },
];

const renderDrawerIcon = (id: EmployeeWorkspaceRoute, active: boolean) => {
  const iconColor = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'dashboard':
      return <HomeIcon size={18} color={iconColor} />;
    case 'attendance':
      return <CalendarIcon size={18} color={iconColor} />;
    case 'tasks':
      return <CheckSquareIcon size={18} color={iconColor} />;
    case 'projects':
      return <BriefcaseIcon size={18} color={iconColor} />;
    case 'teams':
      return <LayersIcon size={18} color={iconColor} />;
    case 'worklogs':
      return <ClockIcon size={18} color={iconColor} />;
    case 'issues':
      return <AlertTriangleIcon size={18} color={iconColor} />;
    case 'leaves':
      return <FileTextIcon size={18} color={iconColor} />;
    case 'profile':
    default:
      return <UserIcon size={18} color={iconColor} />;
  }
};

interface EmployeeDrawerProps {
  visible: boolean;
  activeTab: EmployeeWorkspaceRoute;
  userName?: string;
  userEmail?: string;
  onSelectTab: (tab: EmployeeWorkspaceRoute) => void;
  onLogout?: () => void;
  onClose: () => void;
}

export const EmployeeDrawer: React.FC<EmployeeDrawerProps> = ({
  visible,
  activeTab,
  userName = 'Employee',
  userEmail = '',
  onSelectTab,
  onLogout,
  onClose,
}) => {
  const styles = getStyles();
  const initials = (userName || 'U')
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
          {/* Centered Brand Logo Section matching Website Sidebar */}
          <View style={styles.logoHeader}>
            <Image
              source={fullLogo}
              style={styles.fullLogo}
              resizeMode="contain"
            />
            <TouchableOpacity
              onPress={onClose}
              testID="close-drawer-button"
              accessibilityLabel="Close navigation menu"
              style={styles.closeBtn}
            >
              <Text style={styles.closeGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Menu Options (exact 9 items matching website sidebar) */}
          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {DRAWER_MENU_ITEMS.map(item => {
              const isActive =
                activeTab === item.id ||
                (item.id === 'profile' && activeTab === 'documents');
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  activeOpacity={0.82}
                  testID={`drawer-item-${item.id}`}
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

          {/* Bottom Profile & Sign Out Footer + Wave */}
          <View style={styles.drawerFooter}>
            <TouchableOpacity
              onPress={() => {
                onSelectTab('profile');
                onClose();
              }}
              activeOpacity={0.82}
              testID="drawer-profile-footer"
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
                testID="drawer-logout-button"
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
    height: 46,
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
