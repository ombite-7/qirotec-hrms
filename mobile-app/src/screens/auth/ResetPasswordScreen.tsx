import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronLeftIcon,
  ShieldCheckIcon,
} from '../../components/auth/AuthIcons';
import { RoundedInput } from '../../components/auth/AuthInputs';
import { ApiError } from '../../services/api/apiClient';
import { resetPassword } from '../../services/api/authApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface ResetPasswordScreenProps {
  email: string;
  onNavigateLogin: (prefillEmail?: string) => void;
  onNavigateForgotPassword: () => void;
}

export const ResetPasswordScreen: React.FC<ResetPasswordScreenProps> = ({
  email,
  onNavigateLogin,
  onNavigateForgotPassword,
}) => {
  const styles = getStyles();
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleReset = async () => {
    if (loading) return;

    if (!email) {
      setIsError(true);
      setMessage('Email missing. Please restart password reset.');
      return;
    }

    if (!otp.trim() || !newPassword) {
      setIsError(true);
      setMessage('Email, OTP, and new password are required.');
      return;
    }

    setLoading(true);
    setMessage('');
    setIsError(false);

    try {
      const res = await resetPassword(email, otp, newPassword);
      setMessage(res.message);
      timerRef.current = setTimeout(() => {
        onNavigateLogin(email);
      }, 2000);
    } catch (err) {
      setIsError(true);
      if (err instanceof ApiError && err.code === 'TIMEOUT') {
        setMessage('Request timed out. Please try again.');
      } else if (err instanceof ApiError && err.code === 'NETWORK_ERROR') {
        setMessage('Unable to reach server. Check your connection and try again.');
      } else {
        setMessage(err instanceof Error ? err.message : 'Something went wrong.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View pointerEvents="none" style={styles.bubbleTopLeft} />
      <View pointerEvents="none" style={styles.bubbleBottomRight} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            {/* Top Security Header matching ResetPassword right panel */}
            <View style={styles.securityHeader}>
              <View style={styles.securityBadge}>
                <ShieldCheckIcon size={30} color="#FFFFFF" />
              </View>
              <Text style={styles.securityTitle}>Finalize Security</Text>
              <Text style={styles.securitySubtitle}>
                Please enter the code sent to your email and choose a strong new
                password to regain access to your account.
              </Text>
            </View>

            {/* Form Section */}
            <View style={styles.formContainer}>
              <View style={styles.headingBlock}>
                <Text style={styles.heading}>Reset Password</Text>
                <Text style={styles.subheading}>
                  Enter the OTP sent to{' '}
                  <Text style={styles.emailHighlight}>
                    {email || 'your email'}
                  </Text>
                </Text>
              </View>

              <View style={styles.inputs}>
                <RoundedInput
                  label="One-Time Password (OTP)"
                  value={otp}
                  onChangeText={val => {
                    setOtp(val.replace(/[^0-9]/g, ''));
                    if (message) setMessage('');
                  }}
                  placeholder="Enter 6-digit OTP"
                  keyboardType="number-pad"
                  maxLength={6}
                  returnKeyType="next"
                  iconName="key"
                />

                <RoundedInput
                  label="New Password"
                  value={newPassword}
                  onChangeText={val => {
                    setNewPassword(val);
                    if (message) setMessage('');
                  }}
                  placeholder="••••••••"
                  isPassword
                  showPassword={showPassword}
                  onTogglePassword={() => setShowPassword(prev => !prev)}
                  autoCapitalize="none"
                  returnKeyType="done"
                  onSubmitEditing={handleReset}
                  iconName="lock"
                />
              </View>

              <TouchableOpacity
                onPress={handleReset}
                disabled={loading}
                activeOpacity={0.85}
                style={[styles.submitButton, loading && styles.buttonDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Reset Password"
              >
                <Text style={styles.submitText}>
                  {loading ? 'Resetting...' : 'Reset Password'}
                </Text>
              </TouchableOpacity>

              {Boolean(message) && (
                <View
                  style={[
                    styles.messageBox,
                    isError ? styles.messageBoxError : styles.messageBoxInfo,
                  ]}
                  accessibilityRole="alert"
                >
                  <Text
                    style={[
                      styles.messageText,
                      isError ? styles.messageTextError : styles.messageTextInfo,
                    ]}
                  >
                    {message}
                  </Text>
                </View>
              )}

              <View style={styles.footerActions}>
                <TouchableOpacity
                  onPress={() => onNavigateLogin()}
                  activeOpacity={0.7}
                  style={styles.backButton}
                >
                  <ChevronLeftIcon size={20} color={colors.secondary} />
                  <Text style={styles.backButtonText}>Back to Login</Text>
                </TouchableOpacity>

                {!email && (
                  <TouchableOpacity
                    onPress={onNavigateForgotPassword}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.restartLink}>Restart Recovery</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const getStyles = createThemedStyles(() => ({
  safeArea: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  bubbleTopLeft: {
    position: 'absolute',
    top: -90,
    left: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.secondary,
    opacity: 0.1,
  },
  bubbleBottomRight: {
    position: 'absolute',
    bottom: -110,
    right: -80,
    width: 270,
    height: 270,
    borderRadius: 135,
    backgroundColor: colors.primary,
    opacity: 0.06,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.12,
    shadowRadius: 28,
    elevation: 8,
  },
  securityHeader: {
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 24,
    alignItems: 'center',
    gap: 10,
  },
  securityBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    padding: 14,
    borderRadius: 20,
  },
  securityTitle: {
    color: colors.surface,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  securitySubtitle: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
  },
  formContainer: {
    padding: 24,
    gap: 20,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 6,
  },
  heading: {
    fontSize: 26,
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: -0.4,
  },
  subheading: {
    fontSize: 13.5,
    fontWeight: '500',
    color: colors.secondary,
    textAlign: 'center',
  },
  emailHighlight: {
    color: colors.primary,
    fontWeight: '700',
  },
  inputs: {
    gap: 18,
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 5,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  submitText: {
    color: colors.surface,
    fontSize: 16,
    fontWeight: '800',
  },
  messageBox: {
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
  },
  messageBoxInfo: {
    backgroundColor: colors.infoBg,
    borderColor: colors.infoBorder,
  },
  messageBoxError: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  messageText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  messageTextInfo: {
    color: colors.primary,
  },
  messageTextError: {
    color: colors.dangerText,
  },
  footerActions: {
    paddingTop: 4,
    gap: 10,
    alignItems: 'center',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.secondary,
  },
  restartLink: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.primary,
  },
}));
