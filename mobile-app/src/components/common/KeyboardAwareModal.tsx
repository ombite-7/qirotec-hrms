import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface KeyboardAwareModalProps {
  visible: boolean;
  onRequestClose: () => void;
  animationType?: 'none' | 'slide' | 'fade';
  contentStyle?: ViewStyle;
  children: React.ReactNode;
}

/**
 * Responsive modal container that keeps inputs and submit buttons visible above
 * the software keyboard across small, medium, and large Android devices.
 */
export const KeyboardAwareModal: React.FC<KeyboardAwareModalProps> = ({
  visible,
  onRequestClose,
  animationType = 'slide',
  contentStyle,
  children,
}) => {
  const styles = getStyles();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={animationType}
      statusBarTranslucent
      onRequestClose={onRequestClose}
    >
      <SafeAreaView style={styles.backdrop} edges={['top', 'bottom', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.kav}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={[styles.scrollContent, contentStyle]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const getStyles = createThemedStyles(() => ({
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
  },
  kav: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
}));
