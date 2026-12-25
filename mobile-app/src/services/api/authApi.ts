import { UserRole } from '../../utils/roleRouting';
import {
  clearAuthSession,
  getAuthSession,
  saveAuthSession,
  StoredAuthSession,
} from '../storage/tokenStorage';
import { apiClient, ApiError } from './apiClient';

export interface LoginResponse {
  token: string;
  role: UserRole;
  position?: string;
  name: string;
}

export interface BackendUserProfile {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  position?: string;
  employeeId?: string;
  department?: string;
  location?: string;
  profileVerified?: boolean;
  reportingManager?: { _id?: string; name?: string; email?: string; position?: string } | null;
  technicalReporting?: { _id?: string; name?: string; email?: string; position?: string } | null;
  administrativeReporting?: { _id?: string; name?: string; email?: string; position?: string } | null;
}

export type ApiAuthSession = StoredAuthSession;

const buildHydratedSession = (
  token: string,
  profile: BackendUserProfile,
  loginFallback?: Partial<LoginResponse>,
): ApiAuthSession => {
  if (!profile?._id || !profile?.email) {
    throw new ApiError(
      'Authenticated user profile is missing required identity fields.',
      500,
      'HTTP_ERROR',
      profile,
    );
  }

  return {
    token,
    id: String(profile._id),
    name: profile.name || loginFallback?.name || '',
    email: profile.email,
    role: profile.role || loginFallback?.role || 'employee',
    position: profile.position ?? loginFallback?.position ?? '',
    employeeId: profile.employeeId,
    department: profile.department,
    location: profile.location,
    profileVerified: profile.profileVerified,
  };
};

/**
 * Fetches the authenticated user's profile from `GET /api/auth/profile`.
 */
export const getProfile = async (
  tokenOverride?: string,
  options?: { skipUnauthorizedHandler?: boolean },
): Promise<BackendUserProfile> => {
  return apiClient.get<BackendUserProfile>('/auth/profile', {
    token: tokenOverride,
    skipUnauthorizedHandler: options?.skipUnauthorizedHandler,
  });
};

/**
 * Authenticates via `POST /api/auth/login`, then hydrates `id` and `email` from
 * `GET /api/auth/profile` before saving the session in secure storage.
 */
export const login = async (
  email: string,
  password: string,
): Promise<ApiAuthSession> => {
  const loginRes = await apiClient.post<LoginResponse>(
    '/auth/login',
    {
      email: email.trim(),
      password,
    },
    {
      skipAuth: true,
      skipUnauthorizedHandler: true,
    },
  );

  if (!loginRes?.token) {
    throw new ApiError(
      'Authentication token missing from login response.',
      500,
      'HTTP_ERROR',
      loginRes,
    );
  }

  const profile = await getProfile(loginRes.token, {
    skipUnauthorizedHandler: true,
  });
  const session = buildHydratedSession(loginRes.token, profile, loginRes);
  await saveAuthSession(session);
  return session;
};

/**
 * Restores a persisted session from Keychain and re-validates it via `GET /api/auth/profile`.
 * Clears stored credentials and returns null when no session exists or the token fails 401.
 */
export const restoreSession = async (): Promise<ApiAuthSession | null> => {
  const stored = await getAuthSession();
  if (!stored?.token) {
    return null;
  }

  try {
    const profile = await getProfile(stored.token, {
      skipUnauthorizedHandler: true,
    });
    const hydrated = buildHydratedSession(stored.token, profile, {
      name: stored.name,
      role: stored.role,
      position: stored.position,
    });
    await saveAuthSession(hydrated);
    return hydrated;
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      await clearAuthSession();
      return null;
    }
    return stored;
  }
};

/**
 * Requests a password-reset OTP email via `POST /api/auth/forgot-password`.
 */
export const forgotPassword = async (
  email: string,
): Promise<{ message: string; demoOtp?: string }> => {
  return apiClient.post<{ message: string; demoOtp?: string }>(
    '/auth/forgot-password',
    { email: email.trim() },
    { skipAuth: true, skipUnauthorizedHandler: true },
  );
};

/**
 * Resets the user's password with OTP verification via `POST /api/auth/reset-password`.
 */
export const resetPassword = async (
  email: string,
  otp: string,
  newPassword: string,
): Promise<{ message: string }> => {
  return apiClient.post<{ message: string }>(
    '/auth/reset-password',
    {
      email: email.trim(),
      otp: otp.trim(),
      newPassword,
    },
    { skipAuth: true, skipUnauthorizedHandler: true },
  );
};

/**
 * Calls `POST /api/auth/logout` and always clears the local Keychain session.
 */
export const logout = async (): Promise<{ message: string }> => {
  try {
    const response = await apiClient.post<{ message: string }>(
      '/auth/logout',
      {},
      { skipAuth: true, skipUnauthorizedHandler: true },
    );
    return response;
  } catch {
    return { message: 'Logged out' };
  } finally {
    await clearAuthSession();
  }
};
