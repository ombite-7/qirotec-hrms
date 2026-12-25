import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowLeftIcon,
  UserIcon,
} from '../../components/auth/AuthIcons';
import { UnderlineInput } from '../../components/auth/AuthInputs';
import { AuthLayout } from '../../components/auth/AuthLayout';
import { LoginSuccessModal } from '../../components/auth/LoginSuccessModal';
import { useOptionalAuth } from '../../contexts/AuthContext';
import { ApiError } from '../../services/api/apiClient';
import { ApiAuthSession, login as apiLogin } from '../../services/api/authApi';
import { colors } from '../../theme/colors';
import { createThemedStyles } from '../../theme/themedStyles';

interface LoginScreenProps {
  onNavigateForgotPassword: () => void;
  onLoginSuccess: (session: ApiAuthSession) => void;
  prefillEmail?: string;
  externalError?: string;
  onClearExternalError?: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onNavigateForgotPassword,
  onLoginSuccess,
  prefillEmail = '',
  externalError = '',
  onClearExternalError,
}) => {
  const styles = getStyles();
  const auth = useOptionalAuth();
  const [email, setEmail] = useState(prefillEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState<ApiAuthSession | null>(null);
  const [showPortalInfo, setShowPortalInfo] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const displayedError = error || externalError;

  useEffect(() => {
    if (prefillEmail) {
      setEmail(prefillEmail);
    }
  }, [prefillEmail]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async () => {
    if (loading || successData) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both email and password.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setError('');
    onClearExternalError?.();
    setLoading(true);
    try {
      const session = auth
        ? await auth.authenticate(trimmedEmail, password)
        : await apiLogin(trimmedEmail, password);
      setSuccessData(session);
      redirectTimerRef.current = setTimeout(() => {
        onLoginSuccess(session);
      }, 1900);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'TIMEOUT') {
        setError('Request timed out. Please check your connection and try again.');
      } else if (err instanceof ApiError && err.code === 'NETWORK_ERROR') {
        setError('Unable to reach server. Check your connection and try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <LoginSuccessModal
        visible={Boolean(successData)}
        name={successData?.name || ''}
        role={successData?.role || ''}
      />

      <AuthLayout
        title="LOGIN"
        activeTab="login"
        onTabPress={tab => {
          if (tab === 'recover') {
            onNavigateForgotPassword();
          }
        }}
        avatarIcon={<UserIcon size={30} color="#FFFFFF" />}
      >
        <View style={styles.form}>
          {Boolean(displayedError) && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorText}>{displayedError}</Text>
            </View>
          )}

          <UnderlineInput
            value={email}
            onChangeText={val => {
              setEmail(val);
              if (error) setError('');
              if (externalError) onClearExternalError?.();
            }}
            placeholder="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            iconName="user"
          />

          <UnderlineInput
            value={password}
            onChangeText={val => {
              setPassword(val);
              if (error) setError('');
              if (externalError) onClearExternalError?.();
            }}
            placeholder="Password"
            isPassword
            showPassword={showPassword}
            onTogglePassword={() => setShowPassword(prev => !prev)}
            autoCapitalize="none"
            returnKeyType="done"
            onSubmitEditing={handleSubmit}
            iconName="lock"
          />

          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={onNavigateForgotPassword}
              activeOpacity={0.7}
              accessibilityRole="link"
            >
              <Text style={styles.forgotLink}>Forgot Password?</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading || Boolean(successData)}
              activeOpacity={0.85}
              style={[
                styles.loginButton,
                (loading || Boolean(successData)) && styles.buttonDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="LOGIN"
            >
              <Text style={styles.loginButtonText}>
                {loading ? '...' : 'LOGIN'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => setShowPortalInfo(true)}
          activeOpacity={0.7}
          style={styles.backHomeLink}
          accessibilityRole="button"
        >
          <ArrowLeftIcon size={16} color={colors.secondary} />
          <Text style={styles.backHomeText}>Back home</Text>
        </TouchableOpacity>
      </AuthLayout>

      {/* Portal Info / Legal Modal for "Back home" action */}
      <Modal
        visible={showPortalInfo}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPortalInfo(false)}
      >
        <View style={styles.infoBackdrop}>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>Qirotech Innovation Pvt. Ltd.</Text>
            <Text style={styles.infoBody}>
              Welcome to the Qirotec HRMS mobile portal. Sign in with your
              organization credentials to access your role-based workspace.
            </Text>
            <Text style={styles.infoMeta}>
              For account access or password issues, use Forgot Password or
              contact your HR administrator.
            </Text>
            <TouchableOpacity
              onPress={() => setShowPortalInfo(false)}
              activeOpacity={0.85}
              style={styles.infoCloseBtn}
            >
              <Text style={styles.infoCloseText}>Return to Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
};

const getStyles = createThemedStyles(() => ({
  form: {
    gap: 22,
  },
  errorBanner: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorText: {
    color: colors.dangerText,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  forgotLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.secondary,
  },
  loginButton: {
    backgroundColor: colors.secondary,
    paddingHorizontal: 30,
    paddingVertical: 11,
    borderRadius: 999,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.8,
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
  infoBackdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  infoCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 24,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  infoTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  infoBody: {
    fontSize: 13.5,
    color: colors.textPrimary,
    lineHeight: 20,
  },
  infoMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  infoCloseBtn: {
    marginTop: 6,
    backgroundColor: colors.primary,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
  },
  infoCloseText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
}));
