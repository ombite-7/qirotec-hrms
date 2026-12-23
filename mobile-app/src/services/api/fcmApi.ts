import { apiClient } from './apiClient';

export type DevicePlatform = 'android' | 'ios';

export interface DeviceTokenResponse {
  message: string;
  deviceToken?: {
    _id?: string;
    token: string;
    platform: DevicePlatform;
    isActive: boolean;
  };
}

export interface UnregisterDeviceTokenResponse {
  message: string;
  unregistered: boolean;
}

/**
 * Registers the current device's FCM token for the authenticated user.
 */
export const registerDeviceTokenApi = async (
  token: string,
  platform: DevicePlatform = 'android',
  authToken?: string,
): Promise<DeviceTokenResponse> => {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    throw new Error('Device token is required');
  }
  return apiClient.post<DeviceTokenResponse>(
    '/notifications/device-token',
    {
      token: cleanToken,
      platform,
    },
    {
      token: authToken,
      skipUnauthorizedHandler: true,
    },
  );
};

/**
 * Unregisters (deactivates) the current device's FCM token before local JWT cleanup.
 */
export const unregisterDeviceTokenApi = async (
  token: string,
  authToken?: string,
): Promise<UnregisterDeviceTokenResponse> => {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return { message: 'No device token to unregister', unregistered: false };
  }
  return apiClient.request<UnregisterDeviceTokenResponse>(
    '/notifications/device-token',
    {
      method: 'DELETE',
      body: { token: cleanToken },
      token: authToken,
      skipUnauthorizedHandler: true,
    },
  );
};
