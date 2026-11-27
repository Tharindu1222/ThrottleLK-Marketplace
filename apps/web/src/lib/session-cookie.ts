/** Mirrors the API: production or an https WEB_URL means __Host- cookies only. */
export function useSecureCookies(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    (process.env.WEB_URL ?? '').trim().toLowerCase().startsWith('https://')
  );
}

export function accessCookieName(): string {
  return useSecureCookies() ? '__Host-tlk_access' : 'tlk_access';
}

export function refreshCookieName(): string {
  return useSecureCookies() ? '__Host-tlk_refresh' : 'tlk_refresh';
}

export function readAccessCookie(jar: {
  get(name: string): { value: string } | undefined;
}): string | undefined {
  return jar.get(accessCookieName())?.value;
}
