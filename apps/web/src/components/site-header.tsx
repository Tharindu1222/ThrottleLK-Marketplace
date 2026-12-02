'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  clearSession,
  getAccessToken,
  getStoredUser,
  saveSession,
  type AuthUser,
} from '@/lib/auth';
import { apiGet, apiSend, ApiRequestError } from '@/lib/api';
import { t, type Locale } from '@/lib/i18n';
import { loginHref } from '@/lib/login-href';
import { AuthRequiredLink } from './auth-required-link';
import { BrandLogo } from './brand-logo';
import { CompareNavIcon } from './compare-nav-icon';
import { HeaderDropdown, headerIconButtonClass } from './header-nav-badge';
import { LanguageSwitcher } from './language-switcher';
import { MessagesNavIcon } from './messages-nav-icon';
import { NotificationsBell } from './notifications-bell';

function AccountAvatar({
  user,
  size = 'sm',
}: {
  user: AuthUser;
  size?: 'sm' | 'md';
}) {
  const dim = size === 'md' ? 'h-9 w-9 text-[11px]' : 'h-8 w-8 text-[10px]';
  const initials =
    `${user.firstName?.charAt(0) ?? ''}${user.lastName?.charAt(0) ?? ''}`.toUpperCase() ||
    '?';

  if (user.avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={user.avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={`${dim} shrink-0 rounded-full object-cover ring-2 ring-black/10`}
      />
    );
  }

  return (
    <span
      className={`${dim} inline-flex shrink-0 items-center justify-center rounded-full bg-black/[0.06] font-[family-name:var(--font-display)] tracking-wide text-foreground ring-2 ring-black/10`}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function SiteHeader({
  locale,
  tone = 'light',
}: {
  locale: Locale;
  tone?: 'light' | 'dark';
}) {
  const dark = tone === 'dark';
  const pathname = usePathname();
  const signInHref = loginHref(locale, pathname);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const isDealer = Boolean(user?.roles?.includes('dealer'));
  const isPartsDealer = Boolean(user?.roles?.includes('parts_dealer'));

  useLayoutEffect(() => {
    setUser(getStoredUser());
    setAuthReady(true);
  }, []);

  useEffect(() => {
    const stored = getStoredUser();
    setUser(stored);

    void apiGet<AuthUser>('/api/v1/users/me')
      .then((me) => {
        setUser(me);
        saveSession({
          user: {
            id: me.id,
            firstName: me.firstName,
            lastName: me.lastName,
            email: me.email,
            phone: me.phone,
            roles: me.roles,
            emailVerifiedAt: me.emailVerifiedAt,
            avatarUrl: me.avatarUrl ?? null,
          },
        });
      })
      .catch((error) => {
        if (error instanceof ApiRequestError && error.status === 401) {
          clearSession();
          setUser(null);
        }
      });
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname, locale]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!accountOpen) return;

    function onPointerDown(e: MouseEvent) {
      if (!accountRef.current?.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setAccountOpen(false);
    }

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [accountOpen]);

  async function logout() {
    try {
      await apiSend('/api/v1/auth/logout', { body: {} });
    } catch {
      // clear local session anyway
    } finally {
      // Always clear HttpOnly cookies via the same-origin route, even if the API failed.
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      }).catch(() => undefined);
      clearSession();
      setUser(null);
      setAccountOpen(false);
      window.location.href = `/${locale}`;
    }
  }

  const navLinkClass = dark
    ? 'text-sm tracking-normal text-white/70 transition hover:text-white'
    : 'text-sm tracking-normal text-muted transition hover:text-foreground';
  const iconWrapClass = dark
    ? '[&_button]:text-white/80 [&_button]:hover:bg-white/10 [&_button]:hover:text-white [&_a]:text-white/80 [&_a]:hover:bg-white/10 [&_a]:hover:text-white'
    : '';
  const mobileLinkClass = dark
    ? 'flex min-h-11 items-center rounded-sm text-base text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
    : 'flex min-h-11 items-center rounded-sm text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const mobileMutedClass = dark
    ? 'flex min-h-11 items-center rounded-sm pl-2 text-base text-white/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
    : 'flex min-h-11 items-center rounded-sm pl-2 text-base text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
  const mobileRuleClass = dark ? 'border-white/10' : 'border-black/10';

  return (
    <header className="h-16 shrink-0 sm:h-[4.25rem]">
      <div
        className={
          dark
            ? 'fixed inset-x-0 top-0 z-50 max-w-full border-b border-white/10 bg-black'
            : 'fixed inset-x-0 top-0 z-50 isolate max-w-full border-b border-black/10 bg-background'
        }
      >
      <div className="mx-auto flex h-16 min-w-0 max-w-7xl items-center gap-3 px-4 sm:h-[4.25rem] md:gap-4 md:px-6">
        <Link
          href={`/${locale}`}
          className="shrink-0"
          aria-label={t(locale, 'brand')}
        >
          <BrandLogo size="header" tone={dark ? 'white' : 'black'} />
        </Link>

        <nav className="ml-6 hidden items-center gap-6 md:flex" aria-label="Main">
          <Link href={`/${locale}/bikes`} className={navLinkClass}>
            {t(locale, 'browse')}
          </Link>
          <Link href={`/${locale}/bike-parts`} className={navLinkClass}>
            {t(locale, 'bikePartsNav')}
          </Link>
          <Link href={`/${locale}/dealers`} className={navLinkClass}>
            {t(locale, 'dealersNav')}
          </Link>
          <Link href={`/${locale}/blog`} className={navLinkClass}>
            {t(locale, 'blogNav')}
          </Link>
        </nav>

        <div className={`ml-auto hidden items-center gap-1 md:flex ${iconWrapClass}`}>
          <LanguageSwitcher locale={locale} />
          <CompareNavIcon locale={locale} />
          {!authReady ? (
            <span
              className="inline-block h-11 w-11 animate-pulse rounded-full bg-black/10"
              aria-hidden
            />
          ) : user ? (
            <>
              <MessagesNavIcon locale={locale} />
              <NotificationsBell locale={locale} />
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  className={`${headerIconButtonClass} w-auto gap-1 px-1.5`}
                  aria-label={t(locale, 'accountNav')}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountOpen((o) => !o)}
                >
                  <AccountAvatar user={user} />
                  <svg
                    className={`h-3.5 w-3.5 opacity-70 transition ${accountOpen ? 'rotate-180' : ''}`}
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    aria-hidden
                  >
                    <path d="M5.25 7.5L10 12.25 14.75 7.5" />
                  </svg>
                </button>
                {accountOpen ? (
                  <HeaderDropdown
                    anchorRef={accountRef}
                    role="menu"
                    className="w-52 max-w-[min(100vw-1rem,22rem)] border border-black/10 bg-background py-1 shadow-lg shadow-black/40"
                  >
                    <Link
                      role="menuitem"
                      href={`/${locale}/account/profile`}
                      className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                      onClick={() => setAccountOpen(false)}
                    >
                      {t(locale, 'accountDetails')}
                    </Link>
                    <Link
                      role="menuitem"
                      href={`/${locale}/account/listings`}
                      className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                      onClick={() => setAccountOpen(false)}
                    >
                      {t(locale, 'myListings')}
                    </Link>
                    <Link
                      role="menuitem"
                      href={`/${locale}/account/messages`}
                      className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                      onClick={() => setAccountOpen(false)}
                    >
                      {t(locale, 'messages')}
                    </Link>
                    <Link
                      role="menuitem"
                      href={`/${locale}/account/notifications`}
                      className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                      onClick={() => setAccountOpen(false)}
                    >
                      {t(locale, 'notifications')}
                    </Link>
                    <Link
                      role="menuitem"
                      href={`/${locale}/account/favourites`}
                      className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                      onClick={() => setAccountOpen(false)}
                    >
                      {t(locale, 'savedListings')}
                    </Link>
                    {isDealer ? (
                      <Link
                        role="menuitem"
                        href={`/${locale}/account/showroom`}
                        className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                        onClick={() => setAccountOpen(false)}
                      >
                        {t(locale, 'dealerShowroom')}
                      </Link>
                    ) : null}
                    {isPartsDealer ? (
                      <Link
                        role="menuitem"
                        href={`/${locale}/account/parts-showroom`}
                        className="block px-4 py-2.5 text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                        onClick={() => setAccountOpen(false)}
                      >
                        {t(locale, 'partsShowroom')}
                      </Link>
                    ) : null}
                    <div className="my-1 border-t border-black/10" />
                    <button
                      type="button"
                      role="menuitem"
                      className="block w-full px-4 py-2.5 text-left text-sm text-muted transition hover:bg-black/5 hover:text-foreground"
                      onClick={() => void logout()}
                    >
                      {t(locale, 'logout')}
                    </button>
                  </HeaderDropdown>
                ) : null}
              </div>
            </>
          ) : (
            <Link href={signInHref} className={navLinkClass}>
              {t(locale, 'login')}
            </Link>
          )}
          <AuthRequiredLink
            locale={locale}
            href={`/${locale}/sell`}
            className="ml-2 bg-accent px-4 py-2.5 text-sm font-semibold tracking-normal text-white transition hover:brightness-110"
          >
            {t(locale, 'postAnAd')}
          </AuthRequiredLink>
        </div>

        <div className="ml-auto flex shrink-0 items-center md:hidden">
          <button
            type="button"
            className={
              dark
                ? 'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-white/20 text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
                : 'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center border border-black/15 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
            }
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="site-mobile-menu"
            onClick={() => setMenuOpen((o) => !o)}
          >
          {menuOpen ? (
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          ) : (
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <div
          id="site-mobile-menu"
          className={
            dark
              ? 'absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] w-full max-w-full overflow-y-auto overscroll-contain border-t border-white/10 bg-black shadow-[0_16px_40px_-20px_rgba(0,0,0,0.45)] sm:max-h-[calc(100dvh-4.25rem)] md:hidden'
              : 'absolute inset-x-0 top-full z-50 max-h-[calc(100dvh-4rem)] w-full max-w-full overflow-y-auto overscroll-contain border-t border-black/10 bg-background shadow-[0_16px_40px_-20px_rgba(0,0,0,0.28)] sm:max-h-[calc(100dvh-4.25rem)] md:hidden'
          }
        >
          <nav
            className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-1 px-4 py-3"
            aria-label="Mobile"
          >
            <Link
              href={`/${locale}/bikes`}
              className={mobileLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              {t(locale, 'browse')}
            </Link>
            <Link
              href={`/${locale}/bike-parts`}
              className={mobileLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              {t(locale, 'bikePartsNav')}
            </Link>
            <Link
              href={`/${locale}/dealers`}
              className={mobileLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              {t(locale, 'dealersNav')}
            </Link>
            <Link
              href={`/${locale}/blog`}
              className={mobileLinkClass}
              onClick={() => setMenuOpen(false)}
            >
              {t(locale, 'blogNav')}
            </Link>
            <div className={`my-1 flex max-w-full flex-wrap items-center gap-1 border-y py-1 ${mobileRuleClass} ${iconWrapClass}`}>
              <LanguageSwitcher locale={locale} />
              <CompareNavIcon locale={locale} />
              {!authReady ? (
                <span
                  className="inline-block h-11 w-24 animate-pulse rounded-full bg-black/10"
                  aria-hidden
                />
              ) : user ? (
                <>
                  <MessagesNavIcon locale={locale} />
                  <NotificationsBell locale={locale} />
                </>
              ) : null}
            </div>
            {!authReady ? (
              <div className="space-y-2 py-2" aria-busy="true">
                <div className="h-10 animate-pulse rounded bg-black/10" />
                <div className="h-10 animate-pulse rounded bg-black/10" />
              </div>
            ) : user ? (
              <>
                <div className="flex min-w-0 items-center gap-3 py-2">
                  <AccountAvatar user={user} size="md" />
                  <span className={`min-w-0 truncate text-sm ${dark ? 'text-white/70' : 'text-muted'}`}>
                    {user.firstName} {user.lastName}
                  </span>
                </div>
                <Link
                  href={`/${locale}/account/profile`}
                  className={mobileMutedClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(locale, 'accountDetails')}
                </Link>
                <Link
                  href={`/${locale}/account/listings`}
                  className={mobileMutedClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(locale, 'myListings')}
                </Link>
                <Link
                  href={`/${locale}/account/messages`}
                  className={mobileMutedClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(locale, 'messages')}
                </Link>
                <Link
                  href={`/${locale}/account/notifications`}
                  className={mobileMutedClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(locale, 'notifications')}
                </Link>
                <Link
                  href={`/${locale}/account/favourites`}
                  className={mobileMutedClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(locale, 'savedListings')}
                </Link>
                {isDealer ? (
                  <Link
                    href={`/${locale}/account/showroom`}
                    className={mobileMutedClass}
                    onClick={() => setMenuOpen(false)}
                  >
                    {t(locale, 'dealerShowroom')}
                  </Link>
                ) : null}
                {isPartsDealer ? (
                  <Link
                    href={`/${locale}/account/parts-showroom`}
                    className={mobileMutedClass}
                    onClick={() => setMenuOpen(false)}
                  >
                    {t(locale, 'partsShowroom')}
                  </Link>
                ) : null}
                <Link
                  href={`/${locale}/compare`}
                  className={mobileMutedClass}
                  onClick={() => setMenuOpen(false)}
                >
                  {t(locale, 'compare')}
                </Link>
                <button
                  type="button"
                  className={`${mobileMutedClass} w-full pl-0 text-left`}
                  onClick={() => void logout()}
                >
                  {t(locale, 'logout')}
                </button>
              </>
            ) : (
              <Link
                href={signInHref}
                className={mobileMutedClass}
                onClick={() => setMenuOpen(false)}
              >
                {t(locale, 'login')}
              </Link>
            )}
            <AuthRequiredLink
              locale={locale}
              href={`/${locale}/sell`}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center bg-accent px-4 py-3 text-sm font-semibold tracking-normal text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              onNavigate={() => setMenuOpen(false)}
            >
              {t(locale, 'postAnAd')}
            </AuthRequiredLink>
          </nav>
        </div>
      ) : null}
      </div>
    </header>
  );
}
