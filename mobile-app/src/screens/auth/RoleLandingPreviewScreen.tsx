import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RoleBadgeIcon } from '../../components/auth/AuthIcons';
import { useOptionalAuth } from '../../contexts/AuthContext';
import { logout as apiLogout } from '../../services/api/authApi';
import { AuthSession } from '../../services/mockAuthService';
import { socketService } from '../../services/socket/socketService';
import { colors } from '../../theme/colors';
import { formatRoleLabel, getDashboardRoute } from '../../utils/roleRouting';
import { createThemedStyles } from '../../theme/themedStyles';

const qiroFullLogo = require('../../assets/images/qirotech-full-logo.png');

interface RoleLandingPreviewScreenProps {
  session: AuthSession;
  onLogout: () => void;
}

export const RoleLandingPreviewScreen: React.FC<RoleLandingPreviewScreenProps> = ({
  session,
  onLogout,
}) => {
  const styles = getStyles();
  const auth = useOptionalAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const route = getDashboardRoute({
    role: session.role,
    position: session.position,
  });
  const roleLabel = formatRoleLabel(session.role);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      if (!auth) {
        socketService.disconnect();
        await apiLogout();
      }
      await onLogout();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.card}>
          <Image
            source={qiroFullLogo}
            style={styles.logo}
            resizeMode="contain"
          />

          <View style={styles.badge}>
            <RoleBadgeIcon role={session.role} size={15} color={colors.primary} />
            <Text style={styles.badgeText}>{roleLabel}</Text>
          </View>

          <Text style={styles.welcome}>Welcome, {session.name}</Text>
          <Text style={styles.meta}>{session.email}</Text>

          <View style={styles.infoBox}>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Position</Text>
              <Text style={styles.infoValue}>{session.position}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Target Dashboard Route</Text>
              <Text style={styles.infoRoute}>{route}</Text>
            </View>
          </View>

          <Text style={styles.notice}>
            Module 1 (Login & Authentication) complete. Role-specific dashboard
            screens will be implemented in subsequent modules.
          </Text>

          <TouchableOpacity
            onPress={handleLogout}
            disabled={loggingOut}
            activeOpacity={0.85}
            style={styles.logoutBtn}
            accessibilityRole="button"
            accessibilityLabel="Logout"
          >
            <Text style={styles.logoutText}>
              {loggingOut ? 'Logging out...' : 'Logout'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const getStyles = createThemedStyles(() => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 26,
    alignItems: 'center',
    gap: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 5,
  },
  logo: {
    width: 180,
    height: 54,
    marginBottom: 4,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  welcome: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  meta: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  infoBox: {
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 10,
    marginTop: 6,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  infoRoute: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
  notice: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  logoutBtn: {
    marginTop: 8,
    width: '100%',
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  logoutText: {
    color: colors.dangerText,
    fontSize: 14,
    fontWeight: '800',
  },
}));
