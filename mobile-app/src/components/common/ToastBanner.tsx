import React, { useEffect, useRef } from 'react';
import { Animated, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

export interface ToastState {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastBannerProps {
  toast: ToastState | null;
  onDismiss: () => void;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ toast, onDismiss }) => {
  const styles = getStyles();
  const translateY = useRef(new Animated.Value(-24)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!toast) return;
    translateY.setValue(-24);
    opacity.setValue(0);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 12,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(onDismiss, 3200);
    return () => clearTimeout(timer);
  }, [toast, onDismiss, translateY, opacity]);

  if (!toast) return null;

  const badgeStyle =
    toast.type === 'success'
      ? styles.successAccent
      : toast.type === 'error'
        ? styles.errorAccent
        : styles.infoAccent;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { opacity, transform: [{ translateY }] },
      ]}
      pointerEvents="box-none"
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={onDismiss}
        style={styles.card}
        accessibilityRole="alert"
      >
        <View style={[styles.accentBar, badgeStyle]} />
        <Text style={styles.message}>{toast.message}</Text>
        <Text style={styles.closeText}>✕</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const getStyles = createThemedStyles(() => ({
  wrapper: {
    position: 'absolute',
    top: 14,
    left: 16,
    right: 16,
    zIndex: 999,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 18,
    elevation: 10,
  },
  accentBar: {
    width: 4,
    height: 22,
    borderRadius: 999,
  },
  successAccent: {
    backgroundColor: colors.success,
  },
  errorAccent: {
    backgroundColor: colors.dangerText,
  },
  infoAccent: {
    backgroundColor: colors.secondary,
  },
  message: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    paddingLeft: 4,
  },
}));
