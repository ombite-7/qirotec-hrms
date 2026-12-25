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
  BriefcaseIcon,
  CalendarIcon,
  CheckSquareIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LayersIcon,
  LogOutIcon,
  ShieldCheckIcon,
  UserCheckIcon,
  UserIcon,
  UsersIcon,
} from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

const fullLogo = require('../../assets/images/qirotech-full-logo.png');

export type AdminWorkspaceRoute =
  | 'Dashboard'
  | 'Employee Management'
  | 'Attendance'
  | 'Holiday Calendar'
  | 'Leaves'
  | 'Salary Management'
  | 'Teams'
  | 'Projects'
  | 'Tasks'
  | 'Work Activity Logs'
  | 'Profile Verification'
  | 'Generate Letter'
  | 'Hiring & Vacancies'
  | 'Hiring'
  | 'Reports'
  | 'Profile'
  | 'Notifications';

export interface AdminDrawerItem {
  id: Exclude<AdminWorkspaceRoute, 'Notifications'>;
  label: string;
}

export const ADMIN_DRAWER_ITEMS: AdminDrawerItem[] = [
  { id: 'Dashboard', label: 'Dashboard' },
  { id: 'Employee Management', label: 'Employee Management' },
  { id: 'Attendance', label: 'Attendance' },
  { id: 'Holiday Calendar', label: 'Holiday Calendar' },
  { id: 'Leaves', label: 'Leave Management' },
  { id: 'Salary Management', label: 'Salary Management' },
  { id: 'Teams', label: 'Teams' },
  { id: 'Projects', label: 'Projects' },
  { id: 'Tasks', label: 'Tasks' },
  { id: 'Work Activity Logs', label: 'Work Activity Logs' },
  { id: 'Profile Verification', label: 'Profile Verification' },
  { id: 'Generate Letter', label: 'Generate Letter' },
  { id: 'Hiring & Vacancies', label: 'Hiring & Vacancies' },
  { id: 'Hiring', label: 'Hiring' },
  { id: 'Reports', label: 'Reports' },
  { id: 'Profile', label: 'Profile' },
];

const renderIcon = (id: AdminDrawerItem['id'], active: boolean) => {
  const c = active ? '#FFFFFF' : colors.primary;
  switch (id) {
    case 'Dashboard':
      return <HomeIcon size={18} color={c} />;
    case 'Employee Management':
      return <UsersIcon size={18} color={c} />;
    case 'Attendance':
    case 'Holiday Calendar':
      return <CalendarIcon size={18} color={c} />;
    case 'Leaves':
    case 'Generate Letter':
    case 'Reports':
      return <FileTextIcon size={18} color={c} />;
    case 'Salary Management':
      return <BanknoteIcon size={18} color={c} />;
    case 'Teams':
      return <LayersIcon size={18} color={c} />;
    case 'Projects':
    case 'Hiring & Vacancies':
      return <BriefcaseIcon size={18} color={c} />;
    case 'Tasks':
      return <CheckSquareIcon size={18} color={c} />;
    case 'Work Activity Logs':
      return <ClockIcon size={18} color={c} />;
    case 'Profile Verification':
      return <ShieldCheckIcon size={18} color={c} />;
    case 'Profile':
      return <UserIcon size={18} color={c} />;
    case 'Hiring':
    default:
      return <UserCheckIcon size={18} color={c} />;
  }
};

interface AdminDrawerProps {
  visible: boolean;
  activeTab: AdminWorkspaceRoute;
  userName?: string;
  userEmail?: string;
  onSelectTab: (tab: AdminWorkspaceRoute) => void;
  onLogout?: () => void;
  onClose: () => void;
}

export const AdminDrawer: React.FC<AdminDrawerProps> = ({
  visible,
  activeTab,
  userName = 'Admin User',
  userEmail = '',
  onSelectTab,
  onLogout,
  onClose,
}) => {
  const styles = getStyles();
  const initials = (userName || 'AD')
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
          </View>

          <ScrollView
            style={styles.menuScroll}
            contentContainerStyle={styles.menuContent}
            showsVerticalScrollIndicator={false}
          >
            {ADMIN_DRAWER_ITEMS.map(item => {
              const active = activeTab === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  activeOpacity={0.82}
                  testID={`admin-drawer-${item.id}`}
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
            <View style={styles.profileRow}>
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
            </View>
            {onLogout ? (
              <TouchableOpacity
                onPress={() => {
                  onClose();
                  onLogout();
                }}
                testID="admin-drawer-logout"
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
    paddingBottom: 14,
    paddingLeft: 16,
    paddingRight: 20,
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: colors.background,
  },
  logo: { width: 196, height: 58 },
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
