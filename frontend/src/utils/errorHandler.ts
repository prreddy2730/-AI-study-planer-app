import axios from 'axios';

export class AppError extends Error {
  constructor(
    message: string,
    public code: 'NETWORK' | 'AUTH' | 'PREMIUM' | 'VALIDATION' | 'SERVER' | 'FORBIDDEN',
    public statusCode?: number,
    public fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const normaliseError = (error: unknown): AppError => {
  if (axios.isAxiosError(error)) {
    const s = error.response?.status;
    const resData = error.response?.data as
      | { message?: string; error?: string; data?: unknown; errors?: Record<string, string> }
      | undefined;

    const serverMessage =
      typeof resData === 'object' && resData !== null
        ? resData.message || resData.error || (typeof resData.data === 'string' ? resData.data : undefined)
        : undefined;

    if (error.code === 'ECONNABORTED' || error.message?.toLowerCase().includes('timeout')) {
      return new AppError('AI request timed out. Please try again.', 'NETWORK');
    }

    if (!error.response) return new AppError('Unable to reach the server. Please check your connection.', 'NETWORK');
    if (s === 400) {
      const fieldErrors =
        typeof resData?.data === 'object' && resData.data !== null && !Array.isArray(resData.data)
          ? (resData.data as Record<string, string>)
          : undefined;
      return new AppError(serverMessage || 'Invalid request. Please check your input.', 'VALIDATION', 400, fieldErrors);
    }
    if (s === 401) return new AppError('Session expired — please sign in again.', 'AUTH', 401);
    // 403 in this app means the session token is invalid or the student record doesn't exist yet.
    // It is NOT a premium paywall — the AI chat is available to all authenticated users.
    if (s === 403) return new AppError('Session expired — please sign out and sign in again.', 'AUTH', 403);
    if (s === 404) return new AppError(serverMessage || 'The requested resource was not found.', 'SERVER', 404);
    if (s === 409) return new AppError(serverMessage || 'Resource already exists.', 'VALIDATION', 409);
    if (s === 422) return new AppError(serverMessage || 'Validation failed', 'VALIDATION', 422, resData?.errors || (resData?.data as Record<string, string> | undefined));
    if (s === 429) return new AppError('Too many requests. Please wait a moment and try again.', 'SERVER', 429);
    if (s !== undefined && s >= 500) return new AppError(serverMessage || 'Something went wrong on the server. Please try again.', 'SERVER', s);
    // Preserve the status code for any other HTTP error so callers can branch on it.
    if (s !== undefined) return new AppError(serverMessage || 'Request failed. Please try again.', 'SERVER', s);
  }

  return new AppError('Unexpected error', 'SERVER');
};
