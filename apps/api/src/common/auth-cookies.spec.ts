import {
  authCookieNames,
  authCookieOptions,
  readAuthCookie,
  useSecureCookies,
} from './auth-cookies';

describe('authCookieOptions', () => {
  it('sets HttpOnly, SameSite=Lax, and Path=/', () => {
    const opts = authCookieOptions({ production: false, maxAgeMs: 1000 });
    expect(opts.httpOnly).toBe(true);
    expect(opts.sameSite).toBe('lax');
    expect(opts.path).toBe('/');
    expect(opts.secure).toBe(false);
  });

  it('uses Secure and __Host- names in production', () => {
    const opts = authCookieOptions({ production: true, maxAgeMs: 1000 });
    expect(opts.secure).toBe(true);
    expect(authCookieNames(true).access).toBe('__Host-tlk_access');
    expect(authCookieNames(true).refresh).toBe('__Host-tlk_refresh');
  });
});

describe('useSecureCookies', () => {
  it('is true in production or with an https WEB_URL', () => {
    expect(useSecureCookies({ NODE_ENV: 'production' })).toBe(true);
    expect(
      useSecureCookies({ NODE_ENV: 'development', WEB_URL: 'https://x.lk' }),
    ).toBe(true);
    expect(
      useSecureCookies({
        NODE_ENV: 'development',
        WEB_URL: 'http://localhost:3000',
      }),
    ).toBe(false);
  });
});

describe('readAuthCookie', () => {
  const header = 'tlk_access=plain; __Host-tlk_access=host; tlk_refresh=r';

  it('accepts only __Host- names in production', () => {
    const env = { NODE_ENV: 'production' };
    expect(readAuthCookie(header, 'access', env)).toBe('host');
    expect(readAuthCookie('tlk_access=plain', 'access', env)).toBeUndefined();
    expect(readAuthCookie(header, 'refresh', env)).toBeUndefined();
  });

  it('uses plain names in development', () => {
    const env = { NODE_ENV: 'development' };
    expect(readAuthCookie(header, 'access', env)).toBe('plain');
    expect(readAuthCookie(header, 'refresh', env)).toBe('r');
  });
});
