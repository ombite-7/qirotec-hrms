import * as Keychain from 'react-native-keychain';
import { UserRole } from '../../utils/roleRouting';

export const AUTH_KEYCHAIN_SERVICE = 'com.qirotechrmsmobile.auth';

export interface StoredAuthSession {
  token: string;
  id: string;
  name: string;
  email: string;
  role: UserRole;
  position: string;
  employeeId?: string;
  department?: string;
  location?: string;
  profileVerified?: boolean;
}

const getSetOptions = (): Keychain.SetOptions => {
  const accessible = (Keychain as Partial<typeof Keychain>).ACCESSIBLE
    ?.WHEN_UNLOCKED_THIS_DEVICE_ONLY;
  return {
    service: AUTH_KEYCHAIN_SERVICE,
    ...(accessible ? { accessible } : {}),
  };
};

/**
 * Persists the JWT and hydrated user session securely in device Keychain / Keystore.
 */
export const saveAuthSession = async (
  session: StoredAuthSession,
): Promise<void> => {
  if (!session?.token) {
    throw new Error('Cannot store an empty authentication token.');
  }

  const accountKey = session.email || session.id || 'qirotec-session';
  const result = await Keychain.setGenericPassword(
    accountKey,
    JSON.stringify(session),
    getSetOptions(),
  );

  if (!result) {
    throw new Error('Failed to persist session in secure storage.');
  }
};

/**
 * Reads and validates the stored JWT session from secure storage.
 */
export const getAuthSession = async (): Promise<StoredAuthSession | null> => {
  try {
    const credentials = await Keychain.getGenericPassword({
      service: AUTH_KEYCHAIN_SERVICE,
    });

    if (!credentials || !credentials.password) {
      return null;
    }

    const parsed = JSON.parse(credentials.password) as Partial<StoredAuthSession>;
    if (
      !parsed ||
      typeof parsed.token !== 'string' ||
      !parsed.token ||
      typeof parsed.id !== 'string' ||
      !parsed.id ||
      typeof parsed.email !== 'string' ||
      !parsed.email
    ) {
      return null;
    }

    return parsed as StoredAuthSession;
  } catch {
    return null;
  }
};

/**
 * Returns only the stored Bearer JWT if a valid session exists.
 */
export const getAuthToken = async (): Promise<string | null> => {
  const session = await getAuthSession();
  return session?.token ?? null;
};

/**
 * Removes any stored JWT session from secure storage.
 */
export const clearAuthSession = async (): Promise<void> => {
  await Keychain.resetGenericPassword({ service: AUTH_KEYCHAIN_SERVICE });
};
