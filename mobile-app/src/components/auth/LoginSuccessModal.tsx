import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { formatRoleLabel } from '../../utils/roleRouting';
import { CheckCircleIcon, RoleBadgeIcon } from './AuthIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface LoginSuccessModalProps {
  visible: boolean;
  name: string;
  role: string;
}

export const LoginSuccessModal: React.FC<LoginSuccessModalProps> = ({
  visible,
  name,
  role,
}) => {
  const styles = getStyles();
  const progress = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;

  useEffect(() => {
    if (!visible) {
      progress.setValue(0);
      scale.setValue(0.94);
      return;
    }

    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        tension: 90,
        friction: 10,
      }),
      Animated.timing(progress, {
        toValue: 1,
        duration: 1600,
        useNativeDriver: false,
      }),
    ]).start();
  }, [visible, progress, scale]);

  const progressWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const roleLabel = formatRoleLabel(role);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
          <View style={styles.topAccentBar} />

          <View style={styles.checkCircle}>
            <CheckCircleIcon size={34} color={colors.primary} />
          </View>

          <View style={styles.textBlock}>
            <Text style={styles.title}>Login Successful!</Text>
            <Text style={styles.subtitle}>
              Welcome back, <Text style={styles.userName}>{name}</Text>
            </Text>
          </View>

          <View style={styles.roleBadge}>
            <RoleBadgeIcon role={role} size={15} color={colors.primary} />
            <Text style={styles.roleBadgeText}>{roleLabel}</Text>
          </View>

          <View style={styles.redirectSection}>
            <Text style={styles.redirectText}>REDIRECTING TO YOUR DASHBOARD…</Text>
            <View style={styles.progressTrack}>
              <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 28,
    paddingVertical: 32,
    alignItems: 'center',
    gap: 18,
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.2,
    shadowRadius: 32,
    elevation: 14,
  },
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 32,
    right: 32,
    height: 3,
    backgroundColor: colors.primary,
    borderBottomLeftRadius: 999,
    borderBottomRightRadius: 999,
  },
  checkCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#475569',
    textAlign: 'center',
  },
  userName: {
    fontWeight: '700',
    color: colors.primary,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  roleBadgeText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.3,
  },
  redirectSection: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
  },
  redirectText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.8,
    color: '#64748B',
    textAlign: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.elevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.secondary,
  },
}));
