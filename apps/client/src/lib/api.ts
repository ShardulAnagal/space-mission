/** Small typed fetch wrapper for the game's API (same origin through the Vite proxy). */
import type { ApiErrorBody } from '@space-mission/shared';
import { ONLINE_FEATURES_BUILT_IN, reportReachable } from './online';

export const API_BASE: string = import.meta.env.VITE_API_BASE_URL ?? '/api';

/** The server answered with an error status. `code` is the API's stable error code. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** The server could not be reached at all. */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('Could not reach the server.', { cause });
    this.name = 'NetworkError';
  }
}

/** Worth retrying later: offline, a server error, or rate limited. */
export function isRetryable(error: unknown): boolean {
  return (
    error instanceof NetworkError ||
    (error instanceof ApiError && (error.status >= 500 || error.status === 429))
  );
}

function isErrorBody(data: unknown): data is ApiErrorBody {
  return typeof data === 'object' && data !== null && 'error' in data;
}

export interface ApiClient {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  delete<T>(path: string, body?: unknown): Promise<T>;
}

export function createApiClient(
  base: string = API_BASE,
  fetchImpl: typeof fetch = (...args) => fetch(...args),
  online: boolean = ONLINE_FEATURES_BUILT_IN,
): ApiClient {
  async function request<T>(
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<T> {
    // Static portal / playtest builds have no server: never touch the network.
    if (!online) throw new NetworkError(new Error('Online features are not part of this build'));
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, {
        method,
        credentials: 'include',
        headers: body === undefined ? {} : { 'content-type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch (error) {
      reportReachable(false);
      throw new NetworkError(error);
    }
    if (response.status === 204) {
      reportReachable(true);
      return undefined as T;
    }
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      data = undefined;
    }
    // The API always answers in JSON. Anything else (a static host's 404 page, a proxy's 502)
    // means the API isn't there, which is the same as unreachable.
    const fromApi = data !== undefined && (response.ok || isErrorBody(data));
    if (!fromApi || response.status === 502 || response.status === 503 || response.status === 504) {
      reportReachable(false);
      throw new NetworkError(new Error(`No API response (${response.status})`));
    }
    reportReachable(true);
    if (!response.ok) {
      const error = (data as Partial<ApiErrorBody> | undefined)?.error;
      throw new ApiError(
        response.status,
        error?.code ?? 'HTTP_ERROR',
        error?.message ?? `Request failed (${response.status})`,
      );
    }
    return data as T;
  }
  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    delete: (path, body) => request('DELETE', path, body),
  };
}
