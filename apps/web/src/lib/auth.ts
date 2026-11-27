'use client';

const USER_KEY = 'throttlelk_user';

export type AuthUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  roles: string[];
  emailVerifiedAt?: string | null;
  avatarUrl?: string | null;
};

/** UI hint only — omit email/phone, keep roles for account nav gating. */
export function sessionUserHint(user: AuthUser): AuthUser {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: '',
    phone: null,
    roles: Array.isArray(user.roles) ? [...user.roles] : [],
    emailVerifiedAt: user.emailVerifiedAt,
    avatarUrl: user.avatarUrl,
  };
}

/** Tokens used to live in localStorage; remove any leftovers from old sessions. */
export function purgeLegacyTokenStorage() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('throttlelk_access');
  localStorage.removeItem('throttlelk_refresh');
}

export function saveSession(data: { user: AuthUser }) {
  purgeLegacyTokenStorage();
  localStorage.setItem(USER_KEY, JSON.stringify(sessionUserHint(data.user)));
  window.dispatchEvent(new Event('throttlelk-session'));
}

/** HttpOnly cookies hold JWTs. A stored user is only a UI hint. */
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return getStoredUser() ? 'cookie' : null;
}

export function getRefreshToken(): string | null {
  return getAccessToken();
}

export function clearSession() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(USER_KEY);
  purgeLegacyTokenStorage();
  window.dispatchEvent(new Event('throttlelk-session'));
}

export function syncAccessCookie() {
  // Tokens are HttpOnly; nothing to copy into JS-visible cookies. ASVS 3.3.4
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  purgeLegacyTokenStorage();
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export const ACCESS_COOKIE_NAMES = ['__Host-tlk_access', 'tlk_access'] as const;
