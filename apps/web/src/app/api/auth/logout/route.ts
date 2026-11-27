import { NextResponse } from 'next/server';

const COOKIE_NAMES = [
  '__Host-tlk_access',
  '__Host-tlk_refresh',
  'tlk_access',
  'tlk_refresh',
] as const;

/**
 * Same-origin fallback so the browser's HttpOnly session cookies are cleared
 * even when the API is down or the logout call fails.
 */
export function POST() {
  const res = NextResponse.json({ success: true, data: { ok: true } });
  res.headers.set('Cache-Control', 'no-store');
  for (const name of COOKIE_NAMES) {
    // __Host- cookies require Secure; plain names clear in both variants.
    const variants = name.startsWith('__Host-') ? [true] : [true, false];
    for (const secure of variants) {
      res.headers.append(
        'Set-Cookie',
        `${name}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`,
      );
    }
  }
  return res;
}
