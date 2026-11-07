import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApiClient, isRetryable, NetworkError } from './api';

describe('createApiClient', () => {
  it('sends JSON with credentials and parses responses', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify({ ok: 1 }), { status: 200 })),
    );
    const api = createApiClient('/api', fetchMock as unknown as typeof fetch);
    expect(await api.post('/x', { a: 1 })).toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledWith('/api/x', {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: '{"a":1}',
    });
  });

  it('turns error bodies into ApiError and failures into NetworkError', async () => {
    const failing = createApiClient('/api', (() =>
      Promise.resolve(
        new Response(JSON.stringify({ error: { code: 'USERNAME_TAKEN', message: 'Taken.' } }), {
          status: 409,
        }),
      )) as unknown as typeof fetch);
    await expect(failing.get('/x')).rejects.toMatchObject({ status: 409, code: 'USERNAME_TAKEN' });

    const down = createApiClient('/api', (() =>
      Promise.reject(new TypeError('x'))) as unknown as typeof fetch);
    await expect(down.get('/x')).rejects.toBeInstanceOf(NetworkError);
  });

  it('handles 204', async () => {
    const api = createApiClient('/api', (() =>
      Promise.resolve(new Response(null, { status: 204 }))) as unknown as typeof fetch);
    expect(await api.post('/logout')).toBeUndefined();
  });

  it('classifies retryable errors', () => {
    expect(isRetryable(new NetworkError(null))).toBe(true);
    expect(isRetryable(new ApiError(503, 'x', 'x'))).toBe(true);
    expect(isRetryable(new ApiError(429, 'x', 'x'))).toBe(true);
    expect(isRetryable(new ApiError(422, 'x', 'x'))).toBe(false);
    expect(isRetryable(new ApiError(401, 'x', 'x'))).toBe(false);
  });
});
