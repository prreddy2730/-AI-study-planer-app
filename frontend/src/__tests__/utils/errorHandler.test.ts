/* eslint-disable @typescript-eslint/no-explicit-any */
import { AxiosError, AxiosResponse } from 'axios';
import { normaliseError, AppError } from '@/utils/errorHandler';

describe('errorHandler - normaliseError', () => {
  const createMockAxiosError = (
    status?: number,
    data?: unknown,
    code?: string,
    message = 'Request failed'
  ): AxiosError => {
    const response = status
      ? ({
          status,
          statusText: String(status),
          data,
          headers: {},
          config: {} as any,
        } as AxiosResponse)
      : undefined;

    const error = new AxiosError(message, code, {} as any, {}, response);
    return error;
  };

  test('extracts custom server message and field errors on HTTP 400 Bad Request', () => {
    const error = createMockAxiosError(400, {
      success: false,
      message: 'Phone number is already associated with another account',
      data: { phoneNumber: 'Phone number is already in use' },
    });

    const result = normaliseError(error);
    expect(result).toBeInstanceOf(AppError);
    expect(result.message).toBe('Phone number is already associated with another account');
    expect(result.code).toBe('VALIDATION');
    expect(result.statusCode).toBe(400);
    expect(result.fieldErrors).toEqual({ phoneNumber: 'Phone number is already in use' });
  });

  test('falls back to default message on 400 if no server message provided', () => {
    const error = createMockAxiosError(400, {});
    const result = normaliseError(error);
    expect(result.message).toBe('Invalid request. Please check your input.');
    expect(result.code).toBe('VALIDATION');
  });

  test('extracts custom server message on HTTP 404 Not Found', () => {
    const error = createMockAxiosError(404, {
      success: false,
      message: 'Subject not found',
    });

    const result = normaliseError(error);
    expect(result.message).toBe('Subject not found');
    expect(result.statusCode).toBe(404);
  });

  test('extracts custom server message on HTTP 409 Conflict', () => {
    const error = createMockAxiosError(409, {
      success: false,
      message: 'Subject with this name already exists',
    });

    const result = normaliseError(error);
    expect(result.message).toBe('Subject with this name already exists');
    expect(result.code).toBe('VALIDATION');
    expect(result.statusCode).toBe(409);
  });

  test('handles network error (no response)', () => {
    const error = createMockAxiosError(undefined, undefined, undefined, 'Network Error');
    const result = normaliseError(error);
    expect(result.code).toBe('NETWORK');
    expect(result.message).toBe('Unable to reach the server. Please check your connection.');
  });

  test('handles timeout error', () => {
    const error = createMockAxiosError(undefined, undefined, 'ECONNABORTED', 'timeout of 45000ms exceeded');
    const result = normaliseError(error);
    expect(result.code).toBe('NETWORK');
    expect(result.message).toBe('AI request timed out. Please try again.');
  });

  test('handles 401 and 403 auth errors', () => {
    const err401 = createMockAxiosError(401);
    expect(normaliseError(err401).code).toBe('AUTH');

    const err403 = createMockAxiosError(403);
    expect(normaliseError(err403).code).toBe('AUTH');
  });

  test('handles non-Axios generic error', () => {
    const generic = new Error('Random error');
    const result = normaliseError(generic);
    expect(result).toBeInstanceOf(AppError);
    expect(result.message).toBe('Unexpected error');
  });
});
