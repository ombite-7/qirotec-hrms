import React from 'react';
import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../../theme/colors';
import { AlertTriangleIcon } from '../common/AppIcons';
import { createThemedStyles } from '../../theme/themedStyles';

interface TimingConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  showCancel?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const TimingConfirmModal: React.FC<TimingConfirmModalProps> = ({
  visible,
  title,
  message,
  confirmLabel,
  showCancel = true,
  onConfirm,
  onCancel,
}) => {
  const styles = getStyles();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.topBar} />
          <View style={styles.header}>
            <View style={styles.iconBox}>
              <AlertTriangleIcon size={18} color={colors.primary} />
            </View>
            <Text style={styles.title}>{title}</Text>
          </View>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            {showCancel && (
              <TouchableOpacity
                onPress={onCancel}
                style={styles.cancelBtn}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={onConfirm}
              style={styles.confirmBtn}
              activeOpacity={0.85}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    maxWidth: 370,
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 22,
    overflow: 'hidden',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: colors.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
    marginTop: 4,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.tealBadgeBg,
    borderWidth: 1,
    borderColor: colors.tealBadgeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  message: {
    fontSize: 13.5,
    fontWeight: '500',
    lineHeight: 20,
    color: colors.textSecondary,
    marginBottom: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  confirmBtn: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: colors.primary,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.surface,
  },
}));
