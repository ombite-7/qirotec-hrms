import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AuthProvider,
  useAuth,
  useOptionalAuth,
} from '../contexts/AuthContext';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ResetPasswordScreen } from '../screens/auth/ResetPasswordScreen';
import { RoleLandingPreviewScreen } from '../screens/auth/RoleLandingPreviewScreen';
import { colors } from '../theme/colors';
import { isLeaderRole } from '../utils/roleRouting';
import { AdminNavigator } from './AdminNavigator';
import { EmployeeNavigator } from './EmployeeNavigator';
import { HRNavigator } from './HRNavigator';
import { LeaderNavigator } from './LeaderNavigator';
import { ManagerNavigator } from './ManagerNavigator';
import { createThemedStyles } from '../theme/themedStyles';

type UnauthScreen = 'login' | 'forgotPassword' | 'resetPassword';

const AuthNavigatorContent: React.FC = () => {
  const styles = getStyles();
  const {
    session,
    isRestoring,
    sessionMessage,
    clearSessionMessage,
    completeLogin,
    logout,
  } = useAuth();
  const [screen, setScreen] = useState<UnauthScreen>('login');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [prefillEmail, setPrefillEmail] = useState('');

  const navigateToLogin = useCallback((emailToPrefill = '') => {
    setPrefillEmail(emailToPrefill);
    setScreen('login');
  }, []);

  const handleLogoutComplete = useCallback(async () => {
    const emailToPrefill = session?.email || '';
    await logout();
    navigateToLogin(emailToPrefill);
  }, [logout, navigateToLogin, session?.email]);

  useEffect(() => {
    if (session) {
      return;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'resetPassword') {
        setScreen('forgotPassword');
        return true;
      }
      if (screen === 'forgotPassword') {
        setScreen('login');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [screen, session]);

  if (isRestoring) {
    return (
      <SafeAreaView style={styles.restoringContainer} testID="auth-restoring">
        <View style={styles.restoringInner}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (session) {
    const normalizedRole = String(session.role || '').trim().toLowerCase();

    if (normalizedRole === 'admin') {
      return (
        <AdminNavigator
          session={session}
          onLogout={handleLogoutComplete}
        />
      );
    }

    if (normalizedRole === 'manager') {
      return (
        <ManagerNavigator
          session={session}
          onLogout={handleLogoutComplete}
        />
      );
    }

    if (normalizedRole === 'hr') {
      return (
        <HRNavigator
          session={session}
          onLogout={handleLogoutComplete}
        />
      );
    }

    if (isLeaderRole(session)) {
      return (
        <LeaderNavigator
          session={session}
          onLogout={handleLogoutComplete}
        />
      );
    }

    if (!isLeaderRole(session) && normalizedRole === 'employee') {
      return (
        <EmployeeNavigator
          session={session}
          onLogout={handleLogoutComplete}
        />
      );
    }

    return (
      <RoleLandingPreviewScreen
        session={session}
        onLogout={handleLogoutComplete}
      />
    );
  }

  if (screen === 'forgotPassword') {
    return (
      <ForgotPasswordScreen
        onNavigateLogin={() => navigateToLogin()}
        onOtpSent={email => {
          setRecoveryEmail(email);
          setScreen('resetPassword');
        }}
      />
    );
  }

  if (screen === 'resetPassword') {
    return (
      <ResetPasswordScreen
        email={recoveryEmail}
        onNavigateLogin={emailToPrefill => navigateToLogin(emailToPrefill)}
        onNavigateForgotPassword={() => setScreen('forgotPassword')}
      />
    );
  }

  return (
    <LoginScreen
      prefillEmail={prefillEmail}
      externalError={sessionMessage}
      onClearExternalError={clearSessionMessage}
      onNavigateForgotPassword={() => {
        clearSessionMessage();
        setScreen('forgotPassword');
      }}
      onLoginSuccess={authSession => {
        completeLogin(authSession);
      }}
    />
  );
};

export const AuthNavigator: React.FC = () => {
  const existingAuth = useOptionalAuth();
  if (existingAuth) {
    return <AuthNavigatorContent />;
  }
  return (
    <AuthProvider>
      <AuthNavigatorContent />
    </AuthProvider>
  );
};

const getStyles = createThemedStyles(() => ({
  restoringContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },
  restoringInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
