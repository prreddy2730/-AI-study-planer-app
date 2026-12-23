import axios, {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from 'axios';
import {CONFIG} from '@/constants/config';
import {getJwt, clearSessionData, saveJwt} from '@/auth/tokenStorage';
import {
  getCurrentIdToken,
  firebaseSignOut,
  restoreGoogleSessionQuietly,
} from '@/auth/firebaseAuth';
import type {ApiError} from '@/types/api.types';

/**
 * Axios instance that communicates directly with the Spring Boot backend.
 * Unlike the web app there is NO Next.js proxy — mobile sends
 * Authorization: Bearer <jwt> directly to Render.
 *
 * The host comes from CONFIG.BACKEND_URL — see mobile/src/constants/config.ts.
 */
const apiClient: AxiosInstance = axios.create({
  baseURL: CONFIG.BACKEND_URL,
  timeout: CONFIG.REQUEST_TIMEOUT_MS,
  headers: {'Content-Type': 'application/json'},
});

// ─── Request interceptor: attach JWT & let FormData set its own boundary ─────
function isFormDataBody(data: unknown): boolean {
  if (!data || typeof data !== 'object') {
    return false;
  }
  return (
    (typeof FormData !== 'undefined' && data instanceof FormData) ||
    typeof (data as {getParts?: unknown}).getParts === 'function'
  );
}

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const jwt = await getJwt();
    if (jwt) {
      config.headers.Authorization = `Bearer ${jwt}`;
    }
    if (isFormDataBody(config.data)) {
      if (typeof config.headers.delete === 'function') {
        config.headers.delete('Content-Type');
      } else {
        delete config.headers['Content-Type'];
      }
    }
    console.log('[API REQ]', config.method?.toUpperCase(), config.url);
    return config;
  },
  error => Promise.reject(error),
);

// ─── Response interceptor: handle 401, normalize errors ──────────────────────
let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (jwt: string) => void;
  reject: (error: unknown) => void;
}> = [];

function flushQueue(error: unknown, token: string | null) {
  pendingQueue.forEach(p => {
    if (error) {
      p.reject(error);
    } else {
      p.resolve(token!);
    }
  });
  pendingQueue = [];
}

apiClient.interceptors.response.use(
  response => {
    console.log('[API RES]', response.status, response.config.url);
    return response;
  },
  async (error: AxiosError) => {
    console.log('[API ERR]', error.response?.status, error.config?.url);
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    // ── 401: Token refresh flow ──────────────────────────────────────────────
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      if (isRefreshing) {
        // Wait for the in-flight refresh to complete
        return new Promise<string>((resolve, reject) => {
          pendingQueue.push({resolve, reject});
        }).then(newJwt => {
          originalRequest.headers.Authorization = `Bearer ${newJwt}`;
          return apiClient(originalRequest);
        });
      }

      isRefreshing = true;
      try {
        // Get a fresh Firebase ID token; fallback to silent Google restore if needed
        let firebaseToken = await getCurrentIdToken(true);
        if (!firebaseToken) {
          firebaseToken = await restoreGoogleSessionQuietly();
        }
        if (!firebaseToken) {
          throw new Error('No Firebase user — cannot refresh');
        }

        // Call backend refresh endpoint using the Firebase-Token header
        // (mirrors what the Next.js proxy does server-side)
        const refreshResponse = await axios.post<{
          data: {token: string; student: unknown};
        }>(
          `${CONFIG.BACKEND_URL}/api/auth/refresh`,
          {},
          {
            headers: {
              'Firebase-Token': firebaseToken,
              'Content-Type': 'application/json',
            },
            timeout: CONFIG.REQUEST_TIMEOUT_MS,
          },
        );

        const newJwt = refreshResponse.data.data.token;
        await saveJwt(newJwt);
        flushQueue(null, newJwt);
        originalRequest.headers.Authorization = `Bearer ${newJwt}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        if (axios.isAxiosError(refreshError) && [401, 403].includes(refreshError.response?.status ?? 0)) {
          await clearSessionData();
          await firebaseSignOut();
        }
        return Promise.reject(normalizeError(refreshError));
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(normalizeError(error));
  },
);

/**
 * Normalize Axios errors into a consistent ApiError shape.
 * Never logs tokens or sensitive data.
 */
export function normalizeError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const isNetworkError = !error.response;
    const isTimeout =
      error.code === 'ECONNABORTED' || error.message?.includes('timeout');

    const serverMessage =
      (error.response?.data as { message?: string; error?: string })?.message ??
      (error.response?.data as { message?: string; error?: string })?.error;

    let message = 'Something went wrong. Please try again.';

    if (isTimeout) {
      message =
        'Request timed out. The server may be warming up — please try again in a moment.';
    } else if (isNetworkError) {
      message = 'No internet connection. Please check your network.';
    } else {
      switch (status) {
        case 400:
          message = serverMessage || 'Invalid request. Please check your input.';
          break;
        case 401:
          message = 'Session expired. Please log in again.';
          break;
        case 403:
          message = serverMessage || 'You do not have permission to do this.';
          break;
        case 404:
          message = serverMessage || 'Resource not found.';
          break;
        case 409:
          message = serverMessage || 'Resource already exists.';
          break;
        case 422:
          message = serverMessage || 'Validation failed. Please check your input.';
          break;
        case 429:
          message = serverMessage || 'Too many requests. Please slow down.';
          break;
        case 500:
          message = serverMessage || 'Server error. Please try again later.';
          break;
        default:
          message =
            serverMessage ??
            'An unexpected error occurred.';
      }
    }

    return {
      message,
      status,
      isNetworkError,
      isTimeout,
    };
  }

  return {
    message:
      error instanceof Error ? error.message : 'An unexpected error occurred.',
    status: 0,
    isNetworkError: false,
    isTimeout: false,
  };
}

export default apiClient;
