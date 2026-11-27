import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';

/**
 * Next loads `apps/web/.env*` before this file, then caches that result.
 * Also load the monorepo root `.env` without replacing variables already set.
 */
function loadMonorepoRootEnv() {
  const candidates = [
    resolve(process.cwd(), '..', '..'),
    resolve(process.cwd(), '..'),
    process.cwd(),
  ];
  const root =
    candidates.find((dir) =>
      existsSync(resolve(dir, 'apps', 'web', 'package.json')),
    ) ?? resolve(process.cwd(), '..', '..');
  const alreadySet = { ...process.env };
  const loaded = loadEnvConfig(
    root,
    process.env.NODE_ENV !== 'production',
    undefined,
    true,
  );
  for (const [key, value] of Object.entries(alreadySet)) {
    if (typeof value === 'string') process.env[key] = value;
  }
  const parsed = loaded.parsedEnv ?? {};
  for (const [key, value] of Object.entries(parsed)) {
    if (process.env[key] === undefined && typeof value === 'string') {
      process.env[key] = value;
    }
  }
}

loadMonorepoRootEnv();

function imageRemotePatterns() {
  const patterns: NonNullable<NextConfig['images']>['remotePatterns'] = [
    { protocol: 'https', hostname: '*.r2.dev' },
    { protocol: 'https', hostname: '*.r2.cloudflarestorage.com' },
  ];
  for (const raw of [
    process.env.R2_PUBLIC_URL,
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
    process.env.NEXT_PUBLIC_IMAGE_HOST,
  ]) {
    if (!raw) continue;
    try {
      const url = new URL(raw);
      patterns.push({
        protocol: url.protocol === 'http:' ? 'http' : 'https',
        hostname: url.hostname,
        pathname: '/**',
      });
    } catch {
      /* ignore invalid env */
    }
  }
  return patterns;
}

/** Origins of configured R2/image hosts (env), for CSP img-src / connect-src. */
function r2Origins(): string[] {
  const origins = new Set<string>();
  for (const raw of [
    process.env.R2_PUBLIC_URL,
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
    process.env.NEXT_PUBLIC_IMAGE_HOST,
  ]) {
    if (!raw) continue;
    try {
      const url = new URL(raw);
      if (url.protocol === 'https:') origins.add(url.origin);
    } catch {
      /* ignore invalid env */
    }
  }
  return [...origins];
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24,
    remotePatterns: imageRemotePatterns(),
  },
  async rewrites() {
    const api =
      process.env.API_INTERNAL_URL ??
      process.env.API_URL ??
      process.env.NEXT_PUBLIC_API_URL ??
      'http://localhost:3001';
    return [
      {
        source: '/api/v1/:path*',
        destination: `${api.replace(/\/$/, '')}/api/v1/:path*`,
      },
    ];
  },
  async headers() {
    const isDev = process.env.NODE_ENV !== 'production';
    const r2 = r2Origins();
    const imgSources = [
      "'self'",
      'data:',
      'blob:',
      'https://*.r2.dev',
      'https://*.r2.cloudflarestorage.com',
      'https://*.googleusercontent.com',
      'https://www.google-analytics.com',
      'https://*.google-analytics.com',
      'https://www.googletagmanager.com',
      'https://*.clarity.ms',
      ...r2,
    ];
    const connectSources = [
      "'self'",
      'https://challenges.cloudflare.com',
      'https://www.clarity.ms',
      'https://*.clarity.ms',
      'https://www.google-analytics.com',
      'https://*.google-analytics.com',
      'https://*.analytics.google.com',
      'https://www.googletagmanager.com',
      'https://*.googleapis.com',
      ...r2,
    ];
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            // Immutable caching is correct for content-hashed production builds,
            // but Turbopack reuses chunk names in dev — long-lived cache breaks HMR.
            value: isDev
              ? 'no-store'
              : 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // U-Eyes and phone preview tools embed the local site in a frame.
          // Production still refuses framing.
          ...(isDev ? [] : [{ key: 'X-Frame-Options', value: 'DENY' }]),
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(self)',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            // script-src keeps 'unsafe-inline': Next hydration, JSON-LD and the
            // Clarity bootstrap are inline. A nonce / strict-dynamic policy needs
            // middleware-generated CSP (and dynamic rendering for every page).
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://www.googletagmanager.com https://www.clarity.ms https://scripts.clarity.ms${process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'"}`,
              "style-src 'self' 'unsafe-inline'",
              `img-src ${imgSources.join(' ')}`,
              "font-src 'self' data:",
              `connect-src ${connectSources.join(' ')}`,
              "frame-src https://challenges.cloudflare.com",
              // Omit in dev. `frame-ancestors *` still blocks chrome-extension
              // parents, which is how U-Eyes embeds the phone preview.
              ...(isDev ? [] : ["frame-ancestors 'none'"]),
              "base-uri 'self'",
              "form-action 'self' https://sandbox.payhere.lk https://www.payhere.lk",
              "object-src 'none'",
              ...(isDev ? [] : ['upgrade-insecure-requests']),
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
