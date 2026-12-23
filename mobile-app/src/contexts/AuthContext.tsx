import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { setUnauthorizedHandler } from '../services/api/apiClient';
import {
  ApiAuthSession,
  login as apiLogin,
  logout as apiLogout,
  restoreSession as apiRestoreSession,
} from '../services/api/authApi';
import {
  registerDeviceTokenApi,
  unregisterDeviceTokenApi,
} from '../services/api/fcmApi';
import {
  emitIncomingNotification,
  LiveEmployeeNotification,
} from '../services/api/notificationsApi';
import {
  cleanupFcmListeners,
  ensureAndroidNotificationChannel,
  getFcmToken,
  getInitialTapNotification,
  requestNotificationPermission,
  subscribeFcmTokenRefresh,
  subscribeForegroundFcmMessages,
  subscribeNotificationOpenedApp,
} from '../services/notifications/fcmService';
import { socketService } from '../services/socket/socketService';
import { clearAuthSession } from '../services/storage/tokenStorage';

export interface AuthContextValue {
  session: ApiAuthSession | null;
  isRestoring: boolean;
  sessionMessage: string;
  clearSessionMessage: () => void;
  pendingNotification: LiveEmployeeNotification | null;
  consumePendingNotification: () => void;
  authenticate: (email: string, password: string) => Promise<ApiAuthSession>;
  completeLogin: (authSession: ApiAuthSession) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [session, setSession] = useState<ApiAuthSession | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');
  const [pendingNotification, setPendingNotification] =
    useState<LiveEmployeeNotification | null>(null);

  const activeUserIdRef = useRef<string | null>(null);
  const activeAuthTokenRef = useRef<string | null>(null);
  const registeredFcmRef = useRef<{ userId: string; token: string } | null>(null);
  const tokenRefreshUnsubRef = useRef<(() => void) | null>(null);
  const foregroundUnsubRef = useRef<(() => void) | null>(null);
  const syncingSessionKeyRef = useRef<string | null>(null);
  const handledTapIdsRef = useRef<Set<string>>(new Set());

  const clearSessionMessage = useCallback(() => {
    setSessionMessage('');
  }, []);

  const consumePendingNotification = useCallback(() => {
    setPendingNotification(null);
  }, []);

  const queueTapNotification = useCallback(
    (notif: LiveEmployeeNotification | null) => {
      if (!notif?._id || handledTapIdsRef.current.has(notif._id)) {
        return;
      }
      handledTapIdsRef.current.add(notif._id);
      if (handledTapIdsRef.current.size > 100) {
        const oldest = handledTapIdsRef.current.values().next().value;
        if (oldest) {
          handledTapIdsRef.current.delete(oldest);
        }
      }
      setPendingNotification(notif);
    },
    [],
  );

  const teardownFcmLifecycle = useCallback(() => {
    cleanupFcmListeners([
      tokenRefreshUnsubRef.current,
      foregroundUnsubRef.current,
    ]);
    tokenRefreshUnsubRef.current = null;
    foregroundUnsubRef.current = null;
    syncingSessionKeyRef.current = null;
  }, []);

  const registerFcmTokenForUser = useCallback(
    async (userId: string, authToken: string, fcmToken: string) => {
      if (
        activeUserIdRef.current !== userId ||
        activeAuthTokenRef.current !== authToken
      ) {
        return;
      }
      if (
        registeredFcmRef.current?.userId === userId &&
        registeredFcmRef.current?.token === fcmToken
      ) {
        return;
      }
      const platform = Platform.OS === 'ios' ? 'ios' : 'android';
      await registerDeviceTokenApi(fcmToken, platform, authToken);
      if (activeUserIdRef.current === userId) {
        registeredFcmRef.current = { userId, token: fcmToken };
      }
    },
    [],
  );

  const syncFcmForSession = useCallback(
    async (authSession: ApiAuthSession) => {
      const sessionKey = `${authSession.id}:${authSession.token}`;
      if (syncingSessionKeyRef.current === sessionKey) {
        return;
      }
      syncingSessionKeyRef.current = sessionKey;

      try {
        ensureAndroidNotificationChannel();
        const granted = await requestNotificationPermission();
        if (!granted || activeUserIdRef.current !== authSession.id) {
          return;
        }

        const fcmToken = await getFcmToken();
        if (fcmToken && activeUserIdRef.current === authSession.id) {
          await registerFcmTokenForUser(
            authSession.id,
            authSession.token,
            fcmToken,
          );
        }

        teardownFcmLifecycle();
        if (activeUserIdRef.current !== authSession.id) {
          return;
        }

        foregroundUnsubRef.current = subscribeForegroundFcmMessages(incoming => {
          const currentUserId = activeUserIdRef.current;
          if (!currentUserId) {
            return;
          }
          if (incoming.recipient && incoming.recipient !== currentUserId) {
            return;
          }
          emitIncomingNotification(incoming);
        });

        tokenRefreshUnsubRef.current = subscribeFcmTokenRefresh(
          async refreshedToken => {
            const currentUserId = activeUserIdRef.current;
            const currentJwt = activeAuthTokenRef.current;
            if (!currentUserId || !currentJwt) {
              return;
            }
            try {
              await registerFcmTokenForUser(
                currentUserId,
                currentJwt,
                refreshedToken,
              );
            } catch {
              // Keep FCM failures non-blocking
            }
          },
        );
      } catch {
        // Keep FCM optional; never block login or session restoration
      } finally {
        if (syncingSessionKeyRef.current === sessionKey) {
          syncingSessionKeyRef.current = null;
        }
      }
    },
    [registerFcmTokenForUser, teardownFcmLifecycle],
  );

  useEffect(() => {
    let active = true;
    const unsubOpened = subscribeNotificationOpenedApp(notif => {
      if (active) {
        queueTapNotification(notif);
      }
    });

    getInitialTapNotification()
      .then(initialNotif => {
        if (active && initialNotif) {
          queueTapNotification(initialNotif);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      cleanupFcmListeners([unsubOpened]);
    };
  }, [queueTapNotification]);

  useEffect(() => {
    let active = true;

    const bootstrapSession = async () => {
      try {
        const restored = await apiRestoreSession();
        if (!active) {
          return;
        }
        if (restored) {
          activeUserIdRef.current = restored.id;
          activeAuthTokenRef.current = restored.token;
          setSession(restored);
          socketService.connect(restored.token);
          syncFcmForSession(restored).catch(() => undefined);
        } else {
          activeUserIdRef.current = null;
          activeAuthTokenRef.current = null;
          registeredFcmRef.current = null;
          teardownFcmLifecycle();
          setSession(null);
          socketService.disconnect();
        }
      } catch {
        if (active) {
          activeUserIdRef.current = null;
          activeAuthTokenRef.current = null;
          registeredFcmRef.current = null;
          teardownFcmLifecycle();
          setSession(null);
          socketService.disconnect();
        }
      } finally {
        if (active) {
          setIsRestoring(false);
        }
      }
    };

    bootstrapSession();

    return () => {
      active = false;
      teardownFcmLifecycle();
    };
  }, [syncFcmForSession, teardownFcmLifecycle]);

  useEffect(() => {
    const unsubscribe = setUnauthorizedHandler(async () => {
      teardownFcmLifecycle();
      activeUserIdRef.current = null;
      activeAuthTokenRef.current = null;
      registeredFcmRef.current = null;
      setPendingNotification(null);
      socketService.disconnect();
      try {
        await clearAuthSession();
      } catch {
        // Ignore Keychain cleanup errors on forced expiry
      }
      setSession(null);
      setSessionMessage('Your session has expired. Please sign in again.');
    });

    return () => {
      unsubscribe();
    };
  }, [teardownFcmLifecycle]);

  useEffect(() => {
    if (session?.token) {
      activeUserIdRef.current = session.id;
      activeAuthTokenRef.current = session.token;
      socketService.connect(session.token);
    } else {
      activeUserIdRef.current = null;
      activeAuthTokenRef.current = null;
      socketService.disconnect();
    }
  }, [session?.id, session?.token]);

  const authenticate = useCallback(
    async (email: string, password: string): Promise<ApiAuthSession> => {
      setSessionMessage('');
      return apiLogin(email, password);
    },
    [],
  );

  const completeLogin = useCallback(
    (authSession: ApiAuthSession) => {
      setSessionMessage('');
      teardownFcmLifecycle();
      activeUserIdRef.current = authSession.id;
      activeAuthTokenRef.current = authSession.token;
      setSession(authSession);
      socketService.connect(authSession.token);
      syncFcmForSession(authSession).catch(() => undefined);
    },
    [syncFcmForSession, teardownFcmLifecycle],
  );

  const logout = useCallback(async (): Promise<void> => {
    setSessionMessage('');
    const currentUserId = activeUserIdRef.current;
    const currentJwt = activeAuthTokenRef.current;
    const registered = registeredFcmRef.current;
    const tokenToUnregister =
      currentUserId &&
      currentJwt &&
      registered?.userId === currentUserId &&
      registered?.token
        ? registered.token
        : null;

    teardownFcmLifecycle();
    activeUserIdRef.current = null;
    activeAuthTokenRef.current = null;
    registeredFcmRef.current = null;
    setPendingNotification(null);
    socketService.disconnect();

    if (tokenToUnregister && currentJwt) {
      try {
        await unregisterDeviceTokenApi(tokenToUnregister, currentJwt);
      } catch {
        // Never block logout if FCM unregistration fails
      }
    }

    try {
      await apiLogout();
    } finally {
      setSession(null);
    }
  }, [teardownFcmLifecycle]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isRestoring,
      sessionMessage,
      clearSessionMessage,
      pendingNotification,
      consumePendingNotification,
      authenticate,
      completeLogin,
      logout,
    }),
    [
      session,
      isRestoring,
      sessionMessage,
      clearSessionMessage,
      pendingNotification,
      consumePendingNotification,
      authenticate,
      completeLogin,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useOptionalAuth = (): AuthContextValue | null =>
  useContext(AuthContext);

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
};
