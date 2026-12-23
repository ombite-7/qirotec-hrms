import { DEFAULT_REQUEST_TIMEOUT_MS, getApiBaseUrl } from '../../config/env';
import { getAuthToken } from '../storage/tokenStorage';

export type ApiErrorCode =
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'UNAUTHORIZED'
  | 'HTTP_ERROR';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
  timeoutMs?: number;
  token?: string;
  skipAuth?: boolean;
  skipUnauthorizedHandler?: boolean;
}

export type UnauthorizedHandler = () => void | Promise<void>;

/**
 * Normalized API error carrying HTTP status, structured code, and parsed response payload.
 */
export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;
  data?: unknown;

  constructor(
    message: string,
    status: number,
    code: ApiErrorCode,
    data?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

let unauthorizedHandler: UnauthorizedHandler | null = null;
let isHandlingUnauthorized = false;

/**
 * Registers a global callback invoked when an authenticated request receives HTTP 401.
 * Returns an unsubscribe callback.
 */
export const setUnauthorizedHandler = (
  handler: UnauthorizedHandler | null,
): (() => void) => {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
};

const notifyUnauthorized = async (): Promise<void> => {
  if (!unauthorizedHandler || isHandlingUnauthorized) {
    return;
  }
  isHandlingUnauthorized = true;
  try {
    await unauthorizedHandler();
  } catch {
    // Ignore errors inside external session cleanup handlers
  } finally {
    isHandlingUnauthorized = false;
  }
};

const buildUrl = (
  path: string,
  query?: Record<string, string | number | boolean | undefined | null>,
): string => {
  const baseUrl = getApiBaseUrl().replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fullUrl = `${baseUrl}${normalizedPath}`;

  if (!query) {
    return fullUrl;
  }

  const pairs = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    );

  return pairs.length > 0 ? `${fullUrl}?${pairs.join('&')}` : fullUrl;
};

const isFormDataBody = (body: unknown): body is FormData =>
  typeof FormData !== 'undefined' && body instanceof FormData;

const parseResponseBody = async (response: Response): Promise<unknown> => {
  const rawText = await response.text();
  if (!rawText) {
    return null;
  }
  try {
    return JSON.parse(rawText);
  } catch {
    return rawText;
  }
};

const extractErrorMessage = (
  data: unknown,
  fallbackStatusText: string,
  status: number,
): string => {
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) {
      return record.message;
    }
    if (typeof record.error === 'string' && record.error.trim()) {
      return record.error;
    }
  }
  if (typeof data === 'string' && data.trim()) {
    return data.trim();
  }
  return fallbackStatusText || `Request failed with status ${status}`;
};

/**
 * Centralized HTTP client wrapping fetch with JWT Bearer injection, JSON/FormData
 * serialization, request timeouts, normalized ApiError handling, and 401 notification.
 */
export const request = async <T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> => {
  const {
    method = 'GET',
    body,
    headers: customHeaders = {},
    query,
    timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
    token: tokenOverride,
    skipAuth = false,
    skipUnauthorizedHandler = false,
  } = options;

  const url = buildUrl(path, query);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (!skipAuth) {
    const token = tokenOverride ?? (await getAuthToken());
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let requestBody: RequestInit['body'];
  if (body !== undefined) {
    if (isFormDataBody(body)) {
      // Omit Content-Type so fetch attaches the multipart boundary automatically
      delete headers['Content-Type'];
      delete headers['content-type'];
      requestBody = body;
    } else if (typeof body === 'string') {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      requestBody = body;
    } else {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      requestBody = JSON.stringify(body);
    }
  }

  const controller = new AbortController();
  let didTimeout = false;
  const timerId = setTimeout(() => {
    didTimeout = true;
    controller.abort();
  }, timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: requestBody,
      signal: controller.signal,
    });
  } catch (error) {
    if (didTimeout) {
      throw new ApiError('Request timed out. Please try again.', 408, 'TIMEOUT');
    }
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Network request failed';
    throw new ApiError(message, 0, 'NETWORK_ERROR', error);
  } finally {
    clearTimeout(timerId);
  }

  const parsedData = await parseResponseBody(response);

  if (!response.ok) {
    const message = extractErrorMessage(
      parsedData,
      response.statusText,
      response.status,
    );

    if (response.status === 401) {
      if (!skipUnauthorizedHandler) {
        await notifyUnauthorized();
      }
      throw new ApiError(message, 401, 'UNAUTHORIZED', parsedData);
    }

    throw new ApiError(message, response.status, 'HTTP_ERROR', parsedData);
  }

  return parsedData as T;
};

export const apiClient = {
  request,
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(
    path: string,
    options?: Omit<ApiRequestOptions, 'method' | 'body'>,
  ) => request<T>(path, { ...options, method: 'DELETE' }),
};
