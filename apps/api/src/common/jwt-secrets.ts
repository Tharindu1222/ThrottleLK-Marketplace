const DEFAULTS = new Set([
  'change-me-access',
  'change-me-refresh',
  'secret',
  'changeme',
]);

/** Catch copy-pasted example / tutorial values even when they are long enough. */
const WEAK_SECRET = /change-me|changeme|dev-only|example|placeholder|not-a-secret/i;

function assertSecret(
  name: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET',
  value: string,
  production: boolean,
) {
  if (DEFAULTS.has(value) || WEAK_SECRET.test(value)) {
    throw new Error(`${name} must not be a default or example placeholder value`);
  }
  if (production && value.length < 32) {
    throw new Error(`${name} must be a unique value of at least 32 characters`);
  }
}

export function requireJwtSecrets(
  env: Record<string, string | undefined>,
  options?: { production?: boolean },
) {
  const production =
    options?.production ??
    (env.NODE_ENV ?? process.env.NODE_ENV) === 'production';
  const access = env.JWT_ACCESS_SECRET?.trim();
  const refresh = env.JWT_REFRESH_SECRET?.trim();
  if (!access) {
    throw new Error('JWT_ACCESS_SECRET must be set');
  }
  if (!refresh) {
    throw new Error('JWT_REFRESH_SECRET must be set');
  }
  assertSecret('JWT_ACCESS_SECRET', access, production);
  assertSecret('JWT_REFRESH_SECRET', refresh, production);
  if (access === refresh) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ');
  }
  return { access, refresh };
}
