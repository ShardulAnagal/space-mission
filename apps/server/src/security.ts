import type { FastifyInstance } from 'fastify';
import { HttpError } from './errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function originOf(value: string | undefined): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

/**
 * CSRF protection: state-changing requests must come from an allowed origin. Browsers always
 * send `Origin` on cross-site POSTs (and on same-origin ones in modern browsers); `Referer` is
 * the fallback. Requests with neither are rejected. Works together with SameSite=Lax cookies.
 */
export function installOriginCheck(app: FastifyInstance, allowedOrigins: readonly string[]): void {
  const allowed = new Set(allowedOrigins);
  app.addHook('onRequest', async (request) => {
    if (SAFE_METHODS.has(request.method)) return;
    const origin = originOf(request.headers.origin) ?? originOf(request.headers.referer);
    if (!origin || !allowed.has(origin)) {
      request.log.warn({ origin: request.headers.origin, url: request.url }, 'rejected origin');
      throw new HttpError(403, 'BAD_ORIGIN', 'Request origin not allowed.');
    }
  });
}
