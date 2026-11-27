import { evaluateCsrf } from './csrf.middleware';

const WEB = 'https://throttle.lk';

function req(
  method: string,
  headers: Record<string, string> = {},
  path = '/api/v1/auth/login',
) {
  return { method, path, headers } as Parameters<typeof evaluateCsrf>[0];
}

describe('evaluateCsrf', () => {
  it('lets safe methods through', () => {
    expect(evaluateCsrf(req('GET'), WEB)).toBe('ok');
    expect(evaluateCsrf(req('OPTIONS'), WEB)).toBe('ok');
  });

  it('skips the health endpoint', () => {
    expect(evaluateCsrf(req('POST', {}, '/health'), WEB)).toBe('ok');
  });

  it('rejects a mutating request with no origin signals', () => {
    expect(
      evaluateCsrf(req('POST', { cookie: '__Host-tlk_access=x' }), WEB),
    ).toBe('csrf');
  });

  it('accepts a matching Origin and rejects a foreign one', () => {
    expect(evaluateCsrf(req('POST', { origin: WEB }), WEB)).toBe('ok');
    expect(
      evaluateCsrf(req('DELETE', { origin: 'https://evil.example' }), WEB),
    ).toBe('csrf');
    expect(
      evaluateCsrf(req('PATCH', { origin: 'https://throttle.lk.evil.io' }), WEB),
    ).toBe('csrf');
  });

  it('falls back to Referer when Origin is absent', () => {
    expect(
      evaluateCsrf(req('PUT', { referer: `${WEB}/en/account` }), WEB),
    ).toBe('ok');
    expect(
      evaluateCsrf(req('PUT', { referer: 'https://evil.example/x' }), WEB),
    ).toBe('csrf');
  });

  it('trusts Sec-Fetch-Site same-origin/none but not cross-site or same-site alone', () => {
    expect(
      evaluateCsrf(req('POST', { 'sec-fetch-site': 'same-origin' }), WEB),
    ).toBe('ok');
    expect(evaluateCsrf(req('POST', { 'sec-fetch-site': 'none' }), WEB)).toBe(
      'ok',
    );
    expect(
      evaluateCsrf(req('POST', { 'sec-fetch-site': 'cross-site' }), WEB),
    ).toBe('csrf');
    expect(
      evaluateCsrf(req('POST', { 'sec-fetch-site': 'same-site' }), WEB),
    ).toBe('csrf');
    expect(
      evaluateCsrf(
        req('POST', { 'sec-fetch-site': 'same-site', origin: WEB }),
        WEB,
      ),
    ).toBe('ok');
  });

  it('allows Authorization: Bearer', () => {
    expect(
      evaluateCsrf(req('POST', { authorization: 'Bearer abc.def' }), WEB),
    ).toBe('ok');
    expect(evaluateCsrf(req('POST', { authorization: 'Basic abc' }), WEB)).toBe(
      'csrf',
    );
  });

  it('rejects form-encoded bodies even from the right origin', () => {
    expect(
      evaluateCsrf(
        req('POST', {
          origin: WEB,
          'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
        }),
        WEB,
      ),
    ).toBe('media-type');
  });

  it('accepts JSON from the right origin', () => {
    expect(
      evaluateCsrf(
        req('POST', { origin: WEB, 'content-type': 'application/json' }),
        WEB,
      ),
    ).toBe('ok');
  });

  it('exempts PayHere and Google OAuth server callbacks', () => {
    expect(
      evaluateCsrf(
        req(
          'POST',
          { 'content-type': 'application/x-www-form-urlencoded' },
          '/api/v1/promotions/payhere/notify',
        ),
        WEB,
      ),
    ).toBe('ok');
    expect(
      evaluateCsrf(
        req(
          'POST',
          { 'content-type': 'application/json' },
          '/api/v1/auth/google/callback',
        ),
        WEB,
      ),
    ).toBe('ok');
  });
});
