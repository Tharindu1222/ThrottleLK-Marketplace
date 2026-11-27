import type { CookieOptions } from 'express';

export function authCookieNames(production: boolean) {
  return {
    access: production ? '__Host-tlk_access' : 'tlk_access',
    refresh: production ? '__Host-tlk_refresh' : 'tlk_refresh',
  };
}

export function authCookieOptions(input: {
  production: boolean;
  maxAgeMs: number;
}): CookieOptions {
  return {
    httpOnly: true,
    secure: input.production,
    sameSite: 'lax',
    path: '/',
    maxAge: input.maxAgeMs,
  };
}

export function readCookie(
  cookieHeader: string | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function isProductionEnv(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.NODE_ENV === 'production';
}

/**
 * Secure flag and __Host- names apply in production or whenever the public web
 * origin is HTTPS (e.g. staging with NODE_ENV!=production).
 */
export function useSecureCookies(env: NodeJS.ProcessEnv = process.env): boolean {
  return (
    isProductionEnv(env) ||
    (env.WEB_URL ?? '').trim().toLowerCase().startsWith('https://')
  );
}

/**
 * Read an auth cookie. Secure deployments accept only the __Host- name, so a
 * planted plain `tlk_*` cookie from a sibling subdomain is never trusted.
 */
export function readAuthCookie(
  cookieHeader: string | undefined,
  kind: 'access' | 'refresh',
  env: NodeJS.ProcessEnv = process.env,
): string | undefined {
  return readCookie(
    cookieHeader,
    authCookieNames(useSecureCookies(env))[kind],
  );
}
