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

// Exact 10 MANAGER_TABS from admin-dashboard.jsx + Notifications
export type ManagerWorkspaceRoute =
  | 'Dashboard'
  | 'Attendance'
  | 'Employee Management'
  | 'Work Activity Logs'
  | 'Salary'
  | 'Leave Management'
  | 'Generate Letter'
  | 'Hiring'
  | 'Profile Verification'
  | 'Profile'
  | 'Notifications';

export interface ManagerDrawerItem {
  id: Exclude<ManagerWorkspaceRoute, 'Notifications'>;
  label: string;
}

export const MANAGER_DRAWER_ITEMS: ManagerDrawerItem[] = [
  { id: 'Dashboard', label: 'Dashboard' },
  { id: 'Attendance', label: 'Attendance' },
  { id: 'Employee Management', label: 'Employee Management' },
  { id: 'Work Activity Logs', label: 'Work Activity Logs' },
  { id: 'Salary', label: 'Salary' },
  { id: 'Leave Management', label: 'Leave Management' },
  { id: 'Generate Letter', label: 'Generate Letter' },
  { id: 'Hiring', label: 'Hiring' },
  { id: 'Profile Verification', label: 'Profile Verification' },
  { id: 'Profile', label: 'Profile' },
];

const renderIcon = (id: ManagerDrawerItem['id'], active: boolean) => {
  const c = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'Dashboard':
      return <HomeIcon size={18} color={c} />;
    case 'Attendance':
      return <CalendarIcon size={18} color={c} />;
    case 'Employee Management':
      return <UsersIcon size={18} color={c} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={c} />;
    case 'Salary':
      return <BanknoteIcon size={18} color={c} />;
    case 'Leave Management':
    case 'Generate Letter':
      return <FileTextIcon size={18} color={c} />;
    case 'Hiring':
      return <UserCheckIcon size={18} color={c} />;
    case 'Profile Verification':
      return <ShieldCheckIcon size={18} color={c} />;
    case 'Profile':
    default:
      return <UserIcon size={18} color={c} />;
  }
};

interface ManagerDrawerProps {
  visible: boolean;
  activeTab: ManagerWorkspaceRoute;
  userName?: string;
  userEmail?: string;
  onSelectTab: (tab: ManagerWorkspaceRoute) => void;
  onLogout?: () => void;
  onClose: () => void;
}

export const ManagerDrawer: React.FC<ManagerDrawerProps> = ({
  visible,
  activeTab,
  userName = 'Manager',
  userEmail = '',
  onSelectTab,
  onLogout,
  onClose,
}) => {
  const styles = getStyles();
  const initials = (userName || 'MG')
    .split(' ')
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.panel}>
          <View style={styles.logoWrap}>
            <Image source={fullLogo} style={styles.logo} resizeMode="contain" />
            <Text style={styles.panelLabel}>MANAGER PANEL</Text>
          </View>

          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuContent}
            showsVerticalScrollIndicator={false}
          >
            {MANAGER_DRAWER_ITEMS.map(item => {
              const active = activeTab === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  activeOpacity={0.82}
                  testID={`manager-drawer-${item.id}`}
                  style={[styles.menuItem, active && styles.menuItemActive]}
                >
                  <View style={styles.iconBox}>{renderIcon(item.id, active)}</View>
                  <Text
                    style={[styles.menuLabel, active && styles.menuLabelActive]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              onPress={() => {
                onSelectTab('Profile');
                onClose();
              }}
              style={styles.profileRow}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={styles.profileMeta}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {userName}
                </Text>
                {userEmail ? (
                  <Text style={styles.profileEmail} numberOfLines={1}>
                    {userEmail}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
            {onLogout ? (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onLogout();
                }}
                testID="manager-drawer-logout"
                style={styles.logoutBtn}
              >
                <LogOutIcon size={16} color={colors.dangerText} />
                <Text style={styles.logoutText}>Sign Out</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      </View>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  overlay: { flex: 1, flexDirection: 'row', backgroundColor: colors.backdrop },
  backdrop: { flex: 1 },
  panel: {
    width: '70%',
    maxWidth: 262,
    backgroundColor: colors.surface,
    height: '100%',
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  logoWrap: {
    paddingTop: 30,
    paddingBottom: 12,
    paddingLeft: 16,
    paddingRight: 20,
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
    gap: 2,
  },
  logo: { width: 196, height: 58 },
  panelLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
    letterSpacing: 2.2,
  },
  menuScroll: { flex: 1 },
  menuContent: { padding: 12, gap: 4 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  menuItemActive: { backgroundColor: colors.primary },
  iconBox: { width: 24, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { fontSize: 13.5, fontWeight: '700', color: colors.textSecondary, flex: 1 },
  menuLabelActive: { color: '#FFFFFF' },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: 14,
    gap: 10,
    backgroundColor: colors.surface,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '900', color: colors.primary },
  profileMeta: { flex: 1 },
  profileName: { fontSize: 13.5, fontWeight: '800', color: colors.textPrimary },
  profileEmail: { fontSize: 11.5, color: colors.textSecondary },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: colors.dangerBg,
    borderRadius: 11,
    paddingVertical: 10,
  },
  logoutText: { fontSize: 13, fontWeight: '800', color: colors.dangerText },
}));
