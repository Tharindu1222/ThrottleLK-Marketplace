import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { INTERNAL_RATE_LIMIT_HEADER, isInternalApiRequest } from './rate-limit';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const SAME_ORIGIN_SITES = new Set(['same-origin', 'none']);

/**
 * Server-to-server / third-party callbacks: no browser Origin by design.
 * - PayHere: form-encoded IPN
 * - Google: Next route exchanges the auth code with the API (no cookies)
 */
const EXEMPT_PATH =
  /\/(?:payhere\/(?:notify|return)|auth\/google\/callback)\/?$/;

export type CsrfVerdict = 'ok' | 'csrf' | 'media-type';

function headerValue(
  headers: Request['headers'],
  name: string,
): string | undefined {
  const raw = headers[name];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function originOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isHealthPath(path: string): boolean {
  return /(?:^|\/)health\/?$/.test(path);
}

/**
 * Pure decision used by the middleware (and unit tests).
 * - Safe methods and /health pass.
 * - JSON only: urlencoded bodies are refused on mutating routes.
 * - Bearer tokens and the internal key have no ambient-cookie CSRF risk.
 * - Otherwise the browser must prove same-origin: Sec-Fetch-Site same-origin/none,
 *   or Origin/Referer matching WEB_URL (this also covers same-site API hosts).
 */
export function evaluateCsrf(
  req: Pick<Request, 'method' | 'path' | 'headers'>,
  webUrl = process.env.WEB_URL ?? 'http://localhost:3000',
): CsrfVerdict {
  if (!UNSAFE_METHODS.has(req.method.toUpperCase())) return 'ok';
  if (isHealthPath(req.path) || EXEMPT_PATH.test(req.path)) return 'ok';

  const contentType = headerValue(req.headers, 'content-type')?.toLowerCase();
  if (contentType?.startsWith('application/x-www-form-urlencoded')) {
    return 'media-type';
  }

  const authorization = headerValue(req.headers, 'authorization');
  if (authorization && /^bearer\s+\S+/i.test(authorization)) return 'ok';
  if (isInternalApiRequest(req.headers[INTERNAL_RATE_LIMIT_HEADER])) {
    return 'ok';
  }

  const fetchSite = headerValue(req.headers, 'sec-fetch-site')?.toLowerCase();
  if (fetchSite && SAME_ORIGIN_SITES.has(fetchSite)) return 'ok';

  const expected = originOf(webUrl);
  if (!expected) return 'csrf';
  const origin = headerValue(req.headers, 'origin');
  if (origin) return originOf(origin) === expected ? 'ok' : 'csrf';
  const referer = originOf(headerValue(req.headers, 'referer'));
  return referer === expected ? 'ok' : 'csrf';
}

export function createCsrfMiddleware(webUrl?: string): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const verdict = evaluateCsrf(req, webUrl);
    if (verdict === 'ok') return next();
    if (verdict === 'media-type') {
      res.status(415).json({
        success: false,
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: 'Requests must use application/json',
        },
      });
      return;
    }
    res.status(403).json({
      success: false,
      error: { code: 'CSRF_REJECTED', message: 'Request origin not allowed' },
    });
  };
}
