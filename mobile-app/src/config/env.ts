import { Platform } from 'react-native';

/**
 * Local development API base URLs (no production endpoints configured).
 * - Android emulator reaches host localhost via `10.0.2.2`.
 * - Physical Android device over USB with `adb reverse tcp:5000 tcp:5000` uses `localhost`.
 * - iOS simulator reaches host localhost directly via `localhost`.
 */
export const DEV_ANDROID_EMULATOR_API_BASE_URL = 'http://10.0.2.2:5000/api';
export const DEV_ANDROID_PHYSICAL_API_BASE_URL = 'http://localhost:5000/api';
export const DEV_ANDROID_API_BASE_URL = DEV_ANDROID_EMULATOR_API_BASE_URL;
export const DEV_IOS_API_BASE_URL = 'http://localhost:5000/api';
export const DEFAULT_REQUEST_TIMEOUT_MS = 15000;

export type AndroidDevTarget = 'auto' | 'emulator' | 'physical';

interface AndroidPlatformConstantsLike {
  Brand?: string;
  Manufacturer?: string;
  Model?: string;
  Fingerprint?: string;
}

const EMULATOR_MARKERS = [
  'generic',
  'unknown',
  'emulator',
  'sdk_gphone',
  'emu64',
  'google_sdk',
  'android sdk built for',
  'genymotion',
  'vbox',
  'ranchu',
  'goldfish',
];

let androidDevTargetOverride: AndroidDevTarget = 'auto';

const isDevRuntime = (): boolean =>
  typeof __DEV__ === 'undefined' ? true : Boolean(__DEV__);

/**
 * Allows explicitly selecting `'emulator'`, `'physical'`, or `'auto'` during development.
 */
export const setAndroidDevTarget = (target: AndroidDevTarget): void => {
  androidDevTargetOverride = target;
};

/**
 * Detects whether Android runtime metadata indicates a physical USB device vs emulator.
 * Falls back to emulator (`false`) when hardware constants are unavailable (e.g. Jest mocks).
 */
export const isPhysicalAndroidDevice = (): boolean => {
  if (Platform.OS !== 'android') {
    return false;
  }

  const constants = (
    Platform as { constants?: AndroidPlatformConstantsLike }
  ).constants;

  const brand = String(constants?.Brand || '').toLowerCase();
  const manufacturer = String(constants?.Manufacturer || '').toLowerCase();
  const model = String(constants?.Model || '').toLowerCase();
  const fingerprint = String(constants?.Fingerprint || '').toLowerCase();

  // If Android hardware metadata is absent (for example in unit tests), keep emulator default.
  if (!brand && !manufacturer && !model && !fingerprint) {
    return false;
  }

  const combined = `${brand} ${manufacturer} ${model} ${fingerprint}`;
  return !EMULATOR_MARKERS.some(marker => combined.includes(marker));
};

/**
 * Returns the local development API base URL for the active mobile platform.
 * - Android physical device (USB `adb reverse tcp:5000 tcp:5000`): `http://localhost:5000/api`
 * - Android emulator: `http://10.0.2.2:5000/api`
 * - iOS simulator: `http://localhost:5000/api`
 * Refuses to resolve a production endpoint in non-dev builds until explicitly configured.
 */
export const getApiBaseUrl = (
  target: AndroidDevTarget = androidDevTargetOverride,
): string => {
  if (!isDevRuntime()) {
    throw new Error(
      'Production API URL is not configured. Only local development is enabled.',
    );
  }

  if (Platform.OS !== 'android') {
    return DEV_IOS_API_BASE_URL;
  }

  if (target === 'physical') {
    return DEV_ANDROID_PHYSICAL_API_BASE_URL;
  }
  if (target === 'emulator') {
    return DEV_ANDROID_EMULATOR_API_BASE_URL;
  }

  return isPhysicalAndroidDevice()
    ? DEV_ANDROID_PHYSICAL_API_BASE_URL
    : DEV_ANDROID_EMULATOR_API_BASE_URL;
};

/**
 * Derives the Socket.IO server origin from an API base URL (strips trailing `/api` and path).
 */
export const deriveSocketOrigin = (apiBaseUrl: string): string => {
  const trimmed = String(apiBaseUrl || '').trim().replace(/\/+$/, '');
  const withoutApi = trimmed.replace(/\/api$/i, '');
  const originMatch = withoutApi.match(/^(https?:\/\/[^/?#]+)/i);

  return originMatch ? originMatch[1] : withoutApi;
};

/**
 * Returns the Socket.IO origin derived from the active development API base URL.
 */
export const getSocketBaseUrl = (
  target: AndroidDevTarget = androidDevTargetOverride,
): string => deriveSocketOrigin(getApiBaseUrl(target));
