'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { apiGet, apiSend, apiUpload } from '@/lib/api';
import { getAccessToken } from '@/lib/auth';
import {
  authStageJustifyClass,
  DEFAULT_AUTH_BIKE_SRC,
  type AuthStageImage,
} from '@/lib/auth-stage-image';
import type { HeroSlideAlign } from '@/lib/hero-bikes';

type Draft = { alt: string; scale: number; align: HeroSlideAlign };

const MIN_SCALE = 0.8;
const MAX_SCALE = 1.3;
const ALIGNS: { id: HeroSlideAlign; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' },
];

export function AuthStageImageManager() {
  const [token, setToken] = useState<string | null>(null);
  const [image, setImage] = useState<AuthStageImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    alt: 'Featured motorbike',
    scale: 1,
    align: 'left',
  });

  async function load(access: string) {
    const row = await apiGet<AuthStageImage | null>(
      '/api/v1/admin/auth-stage-image',
      { token: access },
    );
    setImage(row);
    if (row) {
      setDraft({
        alt: row.alt,
        scale: row.scale,
        align: row.align === 'center' || row.align === 'right' ? row.align : 'left',
      });
    } else {
      setDraft({ alt: 'Featured motorbike', scale: 1, align: 'left' });
    }
  }

  useEffect(() => {
    const access = getAccessToken();
    setToken(access);
    if (!access) return;
    void load(access).catch((err) =>
      setError(
        err instanceof Error ? err.message : 'Failed to load login image',
      ),
    );
  }, []);

  if (!token) return null;

  const previewSrc = image?.imageUrl || DEFAULT_AUTH_BIKE_SRC;

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      if (image) {
        await apiUpload('/api/v1/admin/auth-stage-image/image', file, token);
      } else {
        await apiUpload('/api/v1/admin/auth-stage-image', file, token, {
          alt: draft.alt,
          scale: String(draft.scale),
          align: draft.align,
        });
      }
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  }

  async function saveMeta() {
    if (!image) return;
    setBusy(true);
    setError(null);
    try {
      await apiSend('/api/v1/admin/auth-stage-image', {
        method: 'PATCH',
        token,
        body: { alt: draft.alt, scale: draft.scale, align: draft.align },
      });
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!image) return;
    setBusy(true);
    setError(null);
    try {
      await apiSend('/api/v1/admin/auth-stage-image', {
        method: 'DELETE',
        token,
      });
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remove failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3">
      <p className="text-sm text-[var(--admin-muted)]">
        Login / register / forgot-password bike · JPEG, PNG, or WebP, max 5MB
      </p>

      {error ? (
        <p className="text-sm text-[var(--admin-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="admin-card max-w-xl overflow-hidden">
        <div
          className={`relative flex aspect-[16/10] items-center overflow-hidden bg-[#111] ${authStageJustifyClass(draft.align)}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewSrc}
            alt=""
            className="h-[88%] w-auto max-w-[92%] origin-center object-contain"
            style={
              {
                transform: `scale(${draft.scale})`,
              } as CSSProperties
            }
          />
          <span className="absolute top-2 left-2 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white">
            {image ? 'Custom' : 'Default'}
          </span>
        </div>

        <div className="space-y-2 p-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-[var(--admin-muted)]">
              Alt text
            </span>
            <input
              type="text"
              value={draft.alt}
              maxLength={200}
              disabled={busy || !image}
              className="w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-sm text-[var(--admin-text)] outline-none focus:border-[var(--admin-accent)] disabled:opacity-60"
              onChange={(e) => setDraft((d) => ({ ...d, alt: e.target.value }))}
            />
          </label>

          <label className="block space-y-1">
            <span className="flex justify-between text-[11px] font-medium text-[var(--admin-muted)]">
              <span>Scale</span>
              <span>{draft.scale.toFixed(2)}</span>
            </span>
            <input
              type="range"
              min={MIN_SCALE}
              max={MAX_SCALE}
              step={0.01}
              value={draft.scale}
              disabled={busy || !image}
              className="w-full disabled:opacity-60"
              onChange={(e) =>
                setDraft((d) => ({ ...d, scale: Number(e.target.value) }))
              }
            />
          </label>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[var(--admin-muted)]">
              Align
            </span>
            <div
              className="flex gap-1 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-0.5"
              role="group"
              aria-label="Image align"
            >
              {ALIGNS.map((option) => {
                const selected = draft.align === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={busy || !image}
                    className={`min-h-8 flex-1 rounded-md px-2 text-xs font-medium transition disabled:opacity-60 ${
                      selected
                        ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-text)]'
                        : 'text-[var(--admin-muted)] hover:bg-[var(--admin-surface-2)]'
                    }`}
                    onClick={() =>
                      setDraft((d) => ({ ...d, align: option.id }))
                    }
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {image ? (
              <button
                type="button"
                className="admin-btn-primary min-h-8 px-2.5 text-xs disabled:opacity-60"
                disabled={busy}
                onClick={() => void saveMeta()}
              >
                Save
              </button>
            ) : null}
            <label className="admin-btn-primary inline-flex min-h-8 cursor-pointer items-center px-2.5 text-xs disabled:opacity-60">
              {busy ? '…' : image ? 'Replace' : 'Upload'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void upload(file);
                }}
              />
            </label>
            {image ? (
              <button
                type="button"
                className="min-h-8 rounded-lg px-2 text-xs text-[var(--admin-danger)] hover:bg-[var(--admin-danger)]/10 disabled:opacity-60"
                disabled={busy}
                onClick={() => void remove()}
              >
                Remove
              </button>
            ) : null}
          </div>
          {!image ? (
            <p className="text-xs text-[var(--admin-faint)]">
              Using the default bundled bike until you upload a custom image.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
