import { useEffect } from 'react';
import { useOptionalAuth } from '../contexts/AuthContext';
import { EmployeeNotification } from '../services/mockEmployeeService';

/**
 * Consumes any pending push notification tap once the authenticated role
 * navigator is mounted and ready, guarding against cross-user taps.
 */
export const usePendingPushNavigation = (
  sessionUserId: string,
  onNavigate: (notif: EmployeeNotification) => void,
): void => {
  const auth = useOptionalAuth();
  const pending = auth?.pendingNotification ?? null;
  const consume = auth?.consumePendingNotification;

  useEffect(() => {
    if (!pending || !consume) {
      return;
    }
    if (pending.recipient && pending.recipient !== sessionUserId) {
      consume();
      return;
    }
    consume();
    onNavigate(pending);
  }, [consume, onNavigate, pending, sessionUserId]);
};
