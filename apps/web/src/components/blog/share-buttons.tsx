'use client';

import { useEffect, useRef, useState } from 'react';
import { shareUrls } from '@/lib/articles';
import { t, type Locale } from '@/lib/i18n';

const btnClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-black/10 px-4 text-sm text-foreground transition hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export function ShareButtons({
  locale,
  url,
  title,
}: {
  locale: Locale;
  url: string;
  title: string;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const links = shareUrls(url, title);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard API unavailable (insecure context): fall back to a temp input.
      const input = document.createElement('input');
      input.value = url;
      document.body.appendChild(input);
      input.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(input);
      }
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  const networks = [
    { key: 'whatsapp', label: 'WhatsApp', href: links.whatsapp },
    { key: 'facebook', label: 'Facebook', href: links.facebook },
    { key: 'x', label: 'X', href: links.x },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold tracking-wide uppercase">
        {t(locale, 'blogShare')}
      </span>
      {networks.map((n) => (
        <a
          key={n.key}
          href={n.href}
          target="_blank"
          rel="noopener noreferrer"
          className={btnClass}
        >
          {n.label}
        </a>
      ))}
      <button type="button" onClick={() => void copy()} className={btnClass}>
        {copied ? `✓ ${t(locale, 'blogCopied')}` : t(locale, 'blogCopyLink')}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? t(locale, 'blogCopied') : ''}
      </span>
    </div>
  );
}
