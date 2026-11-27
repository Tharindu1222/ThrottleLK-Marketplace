import { requireJwtSecrets } from './jwt-secrets';

describe('requireJwtSecrets', () => {
  it('rejects missing secrets', () => {
    expect(() => requireJwtSecrets({})).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects default and example placeholder secrets in every environment', () => {
    const env = {
      JWT_ACCESS_SECRET: 'change-me-access',
      JWT_REFRESH_SECRET: 'change-me-refresh',
    };
    expect(() => requireJwtSecrets(env, { production: true })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
    expect(() => requireJwtSecrets(env, { production: false })).toThrow(
      /JWT_ACCESS_SECRET/,
    );
    expect(() =>
      requireJwtSecrets(
        {
          JWT_ACCESS_SECRET: 'dev-access-secret',
          JWT_REFRESH_SECRET: 'changeme',
        },
        { production: false },
      ),
    ).toThrow(/JWT_REFRESH_SECRET/);
    expect(() =>
      requireJwtSecrets(
        {
          JWT_ACCESS_SECRET: 'dev-only-access-secret-change-me-locally',
          JWT_REFRESH_SECRET: 'dev-only-refresh-secret-change-me-locally',
        },
        { production: true },
      ),
    ).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('rejects identical access and refresh secrets in every environment', () => {
    const secret = 'a'.repeat(32);
    for (const production of [true, false]) {
      expect(() =>
        requireJwtSecrets(
          { JWT_ACCESS_SECRET: secret, JWT_REFRESH_SECRET: secret },
          { production },
        ),
      ).toThrow(/differ/);
    }
  });

  it('requires 32+ characters only in production', () => {
    const env = {
      JWT_ACCESS_SECRET: 'short-access',
      JWT_REFRESH_SECRET: 'short-refresh',
    };
    expect(() => requireJwtSecrets(env, { production: true })).toThrow(
      /32 characters/,
    );
    expect(requireJwtSecrets(env, { production: false }).access).toBe(
      'short-access',
    );
  });

  it('accepts distinct 32+ character secrets', () => {
    const result = requireJwtSecrets({
      JWT_ACCESS_SECRET: 'access-secret-value-32chars-min!!',
      JWT_REFRESH_SECRET: 'refresh-secret-value-32chars-min!',
    });
    expect(result.access).toHaveLength(33);
    expect(result.refresh).not.toEqual(result.access);
  });
});
