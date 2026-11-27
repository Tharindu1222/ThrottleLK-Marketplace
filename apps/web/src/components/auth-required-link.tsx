'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { getAccessToken, getStoredUser } from '@/lib/auth';
import { t, type Locale } from '@/lib/i18n';
import { useDialogFocusTrap } from '@/lib/use-dialog-focus-trap';

function useIsLoggedIn() {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    const read = () => {
      setLoggedIn(Boolean(getAccessToken() || getStoredUser()));
    };
    read();
    setReady(true);
    // Google sign-in sets the HttpOnly cookie first. The header writes the
    // local user hint a moment later and fires this event.
    window.addEventListener('throttlelk-session', read);
    return () => window.removeEventListener('throttlelk-session', read);
  }, []);

  return { ready, loggedIn };
}

export function LoginRequiredDialog({
  locale,
  open,
  nextPath,
  onClose,
  autoRedirectMs,
  title,
  hint,
}: {
  locale: Locale;
  open: boolean;
  nextPath: string;
  onClose?: () => void;
  /** When set, navigates to login after this many ms. */
  autoRedirectMs?: number;
  title?: string;
  hint?: string;
}) {
  const titleId = useId();
  const reactId = useId();
  const dialogId = `login-required-${reactId.replace(/:/g, '')}`;
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [present, setPresent] = useState(open);
  const backdropRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const loginHref = `/${locale}/login?next=${encodeURIComponent(nextPath)}`;
  const onLoginPage = pathname?.includes('/login') ?? false;
  const dialogTitle = title ?? t(locale, 'loginToPostAd');
  const dialogHint = hint ?? t(locale, 'loginToPostAdHint');
  const active = Boolean(mounted && present && !onLoginPage);
  useDialogFocusTrap(active, dialogId);

  const requestClose = useCallback(() => {
    const close = onCloseRef.current;
    if (!close || closingRef.current) return;
    const backdrop = backdropRef.current;
    const card = cardRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !backdrop || !card) {
      closingRef.current = false;
      setPresent(false);
      close();
      return;
    }

    closingRef.current = true;
    void import('gsap').then(({ default: gsap }) => {
      gsap
        .timeline({
          defaults: { ease: 'power2.in' },
          onComplete: () => {
            closingRef.current = false;
            setPresent(false);
            close();
          },
        })
        .to(card, { opacity: 0, scale: 0.96, y: 8, duration: 0.18 }, 0)
        .to(backdrop, { opacity: 0, duration: 0.2 }, 0);
    });
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open && onLoginPage) onCloseRef.current?.();
  }, [open, onLoginPage]);

  useEffect(() => {
    if (open) {
      closingRef.current = false;
      setPresent(true);
      return;
    }
    if (!closingRef.current) setPresent(false);
  }, [open]);

  useEffect(() => {
    if (!open || !autoRedirectMs || onLoginPage) return;
    const id = window.setTimeout(() => {
      window.location.assign(loginHref);
    }, autoRedirectMs);
    return () => window.clearTimeout(id);
  }, [open, autoRedirectMs, loginHref, onLoginPage]);

  useEffect(() => {
    if (!present || onLoginPage) return;
    const backdrop = backdropRef.current;
    const card = cardRef.current;
    if (!backdrop || !card) return;

    let cancelled = false;
    let revert: (() => void) | undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    void import('gsap').then(({ default: gsap }) => {
      if (cancelled || !backdropRef.current || !cardRef.current) return;
      if (reduced) {
        gsap.set(backdrop, { opacity: 1 });
        gsap.set(card, { opacity: 1, scale: 1, y: 0 });
        return;
      }

      const ctx = gsap.context(() => {
        gsap.fromTo(
          backdrop,
          { opacity: 0 },
          { opacity: 1, duration: 0.28, ease: 'power2.out' },
        );
        gsap.fromTo(
          card,
          { opacity: 0, scale: 0.94, y: 14 },
          {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.42,
            ease: 'power3.out',
            delay: 0.04,
          },
        );
      }, backdrop);
      revert = () => ctx.revert();
    });

    return () => {
      cancelled = true;
      revert?.();
    };
  }, [present, onLoginPage]);

  useEffect(() => {
    if (!open || !present || onLoginPage) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') requestClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, present, onLoginPage, requestClose]);

  if (!mounted || !present || onLoginPage) return null;

  return createPortal(
    <div
      ref={backdropRef}
      id={dialogId}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={cardRef}
        className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-white/70 bg-white/95 p-7 text-center shadow-[0_28px_80px_-24px_rgba(0,0,0,0.55)] ring-1 ring-black/5 backdrop-blur-sm"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-accent/25 blur-3xl"
        />
        <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-accent/15 to-accent/5 text-accent shadow-[0_0_0_1px_rgba(225,6,0,0.12),0_12px_28px_-12px_rgba(225,6,0,0.55)]">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden
            className="h-6 w-6"
          >
            <path
              d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 19.2c1.8-3 4.4-4.5 7.5-4.5s5.7 1.5 7.5 4.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h2
          id={titleId}
          className="relative mt-5 font-[family-name:var(--font-display)] text-2xl tracking-wide text-foreground"
        >
          {dialogTitle}
        </h2>
        <p className="relative mt-2 text-sm leading-relaxed text-muted">
          {dialogHint}
        </p>
        <div className="relative mt-7 flex flex-col gap-2.5">
          <Link
            href={loginHref}
            autoFocus
            onClick={(e) => {
              e.preventDefault();
              window.location.assign(loginHref);
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-[0_14px_28px_-12px_rgba(225,6,0,0.7)] transition duration-200 hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-[0_18px_32px_-12px_rgba(225,6,0,0.75)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 active:translate-y-0"
          >
            {t(locale, 'login')}
          </Link>
          {onClose ? (
            <button
              type="button"
              onClick={requestClose}
              className="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-medium text-muted transition hover:bg-black/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              {t(locale, 'notNow')}
            </button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Link to a protected route — shows login popup when signed out. */
export function AuthRequiredLink({
  locale,
  href,
  className,
  children,
  onNavigate,
}: {
  locale: Locale;
  href: string;
  className?: string;
  children: ReactNode;
  onNavigate?: () => void;
}) {
  const { ready, loggedIn } = useIsLoggedIn();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    if (!ready) {
      e.preventDefault();
      return;
    }
    if (loggedIn) {
      onNavigate?.();
      return;
    }
    e.preventDefault();
    onNavigate?.();
    setOpen(true);
  }

  return (
    <>
      <Link href={href} className={className} onClick={handleClick}>
        {children}
      </Link>
      <LoginRequiredDialog
        locale={locale}
        open={open}
        nextPath={href}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** Sell page gate: popup + redirect path when signed out. */
export function SellLoginGate({
  locale,
  children,
  nextPath,
}: {
  locale: Locale;
  children: ReactNode;
  nextPath?: string;
}) {
  const { ready, loggedIn } = useIsLoggedIn();
  const pathname = usePathname();
  const redirectTo = nextPath ?? `/${locale}/sell`;

  if (!ready) {
    return (
      <div className="mt-10 flex justify-center" aria-hidden>
        <div className="h-8 w-8 animate-pulse rounded-full bg-black/10" />
      </div>
    );
  }

  if (!loggedIn) {
    if (pathname?.includes('/login')) return null;
    return (
      <LoginRequiredDialog
        locale={locale}
        open
        nextPath={redirectTo}
        autoRedirectMs={1800}
      />
    );
  }

  return <>{children}</>;
}
