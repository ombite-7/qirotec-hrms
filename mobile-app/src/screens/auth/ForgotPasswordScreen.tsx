import React, { useEffect, useRef, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  ArrowLeftIcon,
  ShieldCheckIcon,
} from '../../components/auth/AuthIcons';
import { UnderlineInput } from '../../components/auth/AuthInputs';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { ApiError } from '../../services/api/apiClient';
import { forgotPassword } from '../../services/api/authApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface ForgotPasswordScreenProps {
  onNavigateLogin: () => void;
  onOtpSent: (email: string) => void;
}

export const ForgotPasswordScreen: React.FC<ForgotPasswordScreenProps> = ({
  onNavigateLogin,
  onOtpSent,
}) => {
  const styles = getStyles();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleEmailSubmit = async () => {
    if (loading) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setIsError(true);
      setMessage('Please enter your email address.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setIsError(true);
      setMessage('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    setMessage('');
    setIsError(false);
    setDemoOtpHint('');

    try {
      const res = await forgotPassword(trimmedEmail);
      setMessage(res.message);
      if (res.demoOtp) {
        setDemoOtpHint(`OTP: ${res.demoOtp}`);
      }
      timerRef.current = setTimeout(() => {
        onOtpSent(trimmedEmail.toLowerCase());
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
    <AuthLayout
      title="RECOVERY"
      activeTab="recover"
      onTabPress={tab => {
        if (tab === 'login') {
          onNavigateLogin();
        }
      }}
      avatarIcon={<ShieldCheckIcon size={30} color="#FFFFFF" />}
    >
      <View style={styles.form}>
        <UnderlineInput
          value={email}
          onChangeText={val => {
            setEmail(val);
            if (message) setMessage('');
          }}
          placeholder="Registered Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={handleEmailSubmit}
          iconName="mail"
        />

        <TouchableOpacity
          onPress={handleEmailSubmit}
          disabled={loading}
          activeOpacity={0.85}
          style={[styles.sendButton, loading && styles.buttonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="SEND OTP"
        >
          <Text style={styles.sendButtonText}>
            {loading ? '...' : 'SEND OTP'}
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
            {Boolean(demoOtpHint) && (
              <Text style={styles.demoHint}>{demoOtpHint}</Text>
            )}
          </View>
        )}
      </View>

      <View style={styles.signInRow}>
        <Text style={styles.rememberText}>Remembered? </Text>
        <TouchableOpacity onPress={onNavigateLogin} activeOpacity={0.7}>
          <Text style={styles.signInLink}>Sign In</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={onNavigateLogin}
        activeOpacity={0.7}
        style={styles.backHomeLink}
      >
        <ArrowLeftIcon size={16} color={colors.secondary} />
        <Text style={styles.backHomeText}>Back home</Text>
      </TouchableOpacity>
    </AuthLayout>
  );
};

const getStyles = createThemedStyles(() => ({
  form: {
    gap: 24,
  },
  sendButton: {
    backgroundColor: colors.secondary,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.26,
    shadowRadius: 10,
    elevation: 4,
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  sendButtonText: {
    color: colors.surface,
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  messageBox: {
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    gap: 4,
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
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  messageTextInfo: {
    color: colors.primary,
  },
  messageTextError: {
    color: colors.dangerText,
  },
  demoHint: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.secondary,
    textAlign: 'center',
  },
  signInRow: {
    marginTop: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rememberText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  signInLink: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
  },
  backHomeLink: {
    marginTop: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  backHomeText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.secondary,
  },
}));
