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

  it('treats a missing API (a static host page, a proxy error) as unreachable', async () => {
    const page = createApiClient('/api', (() =>
      Promise.resolve(
        new Response('<!doctype html><title>Not found</title>', { status: 404 }),
      )) as unknown as typeof fetch);
    await expect(page.get('/config')).rejects.toBeInstanceOf(NetworkError);
    const spaFallback = createApiClient('/api', (() =>
      Promise.resolve(
        new Response('<!doctype html>', { status: 200 }),
      )) as unknown as typeof fetch);
    await expect(spaFallback.get('/auth/me')).rejects.toBeInstanceOf(NetworkError);
    const proxy = createApiClient('/api', (() =>
      Promise.resolve(new Response('Bad gateway', { status: 502 }))) as unknown as typeof fetch);
    await expect(proxy.get('/health')).rejects.toBeInstanceOf(NetworkError);
  });

  it('never touches the network in a build without online features', async () => {
    let calls = 0;
    const offline = createApiClient(
      '/api',
      (() => {
        calls += 1;
        return Promise.resolve(new Response('{}'));
      }) as unknown as typeof fetch,
      false,
    );
    await expect(offline.get('/leaderboards/global')).rejects.toBeInstanceOf(NetworkError);
    await expect(offline.post('/auth/login', {})).rejects.toBeInstanceOf(NetworkError);
    expect(calls).toBe(0);
  });
});
