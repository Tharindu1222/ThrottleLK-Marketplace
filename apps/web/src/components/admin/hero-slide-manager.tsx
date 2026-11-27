'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { apiGet, apiSend, apiUpload } from '@/lib/api';
import { getAccessToken } from '@/lib/auth';
import {
  heroSlideAlignClass,
  type HeroSlideAlign,
} from '@/lib/hero-bikes';

type HeroSlide = {
  id: string;
  imageUrl: string;
  alt: string;
  scale: number;
  align: HeroSlideAlign;
};

type Draft = { alt: string; scale: number; align: HeroSlideAlign };

const MAX_SLIDES = 12;
const MIN_SCALE = 0.8;
const MAX_SCALE = 1.3;
const ALIGNS: { id: HeroSlideAlign; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' },
];

function normalizeAlign(value?: string): HeroSlideAlign {
  return value === 'center' || value === 'right' ? value : 'left';
}

export function HeroSlideManager({ search = '' }: { search?: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [slides, setSlides] = useState<HeroSlide[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  async function load(access: string) {
    const rows = await apiGet<HeroSlide[]>('/api/v1/admin/hero-slides', {
      token: access,
    });
    const normalized = rows.map((row) => ({
      ...row,
      align: normalizeAlign(row.align),
    }));
    setSlides(normalized);
    setDrafts(
      Object.fromEntries(
        normalized.map((row) => [
          row.id,
          { alt: row.alt, scale: row.scale, align: row.align },
        ]),
      ),
    );
  }

  useEffect(() => {
    const access = getAccessToken();
    setToken(access);
    if (!access) return;
    void load(access).catch((err) =>
      setError(err instanceof Error ? err.message : 'Failed to load hero slides'),
    );
  }, []);

  if (!token) return null;

  const q = search.trim().toLowerCase();
  const visible = q
    ? slides.filter((s) => s.alt.toLowerCase().includes(q))
    : slides;
  const atLimit = slides.length >= MAX_SLIDES;

  async function addSlide(file: File) {
    setBusyId('new');
    setError(null);
    try {
      await apiUpload('/api/v1/admin/hero-slides', file, token, {
        alt: '',
        scale: '1',
        align: 'left',
      });
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusyId(null);
    }
  }

  async function replaceImage(id: string, file: File) {
    setBusyId(id);
    setError(null);
    try {
      await apiUpload(`/api/v1/admin/hero-slides/${id}/image`, file, token);
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Replace failed');
    } finally {
      setBusyId(null);
    }
  }

  async function saveMeta(id: string) {
    const draft = drafts[id];
    if (!draft) return;
    setBusyId(id);
    setError(null);
    try {
      await apiSend(`/api/v1/admin/hero-slides/${id}`, {
        method: 'PATCH',
        token,
        body: { alt: draft.alt, scale: draft.scale, align: draft.align },
      });
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusyId(null);
    }
  }

  async function removeSlide(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await apiSend(`/api/v1/admin/hero-slides/${id}`, {
        method: 'DELETE',
        token,
      });
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Remove failed');
    } finally {
      setBusyId(null);
    }
  }

  async function moveSlide(id: string, direction: -1 | 1) {
    const index = slides.findIndex((s) => s.id === id);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= slides.length) return;
    const ordered = [...slides];
    const [item] = ordered.splice(index, 1);
    ordered.splice(next, 0, item);
    setBusyId(id);
    setError(null);
    try {
      await apiSend('/api/v1/admin/hero-slides/reorder', {
        method: 'PUT',
        token,
        body: { ids: ordered.map((s) => s.id) },
      });
      await load(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reorder failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-[var(--admin-muted)]">
          Homepage hero carousel · JPEG, PNG, or WebP, max 5MB
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-[var(--admin-faint)]">
            {slides.length} / {MAX_SLIDES}
          </p>
          <label
            className={`admin-btn-primary inline-flex min-h-8 cursor-pointer items-center px-2.5 text-xs ${
              atLimit || busyId ? 'pointer-events-none opacity-60' : ''
            }`}
          >
            {busyId === 'new' ? 'Uploading…' : 'Add slide'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={atLimit || Boolean(busyId)}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void addSlide(file);
              }}
            />
          </label>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-[var(--admin-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <div className="admin-card px-6 py-10 text-center">
          <p className="text-sm text-[var(--admin-muted)]">
            {q
              ? `No slides match “${search.trim()}”.`
              : 'No hero slides yet. Add a cutout bike image to start the carousel.'}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((slide) => {
            const busy = busyId === slide.id;
            const draft = drafts[slide.id] ?? {
              alt: slide.alt,
              scale: slide.scale,
              align: slide.align,
            };
            const index = slides.findIndex((s) => s.id === slide.id);
            return (
              <li key={slide.id} className="admin-card overflow-hidden">
                <div className="relative aspect-[16/9] bg-[var(--admin-surface-2)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageUrl}
                    alt=""
                    className={`absolute bottom-0 h-[88%] w-auto max-w-[90%] origin-bottom object-contain object-bottom scale-[var(--hero-bike-scale)] ${heroSlideAlignClass(draft.align)}`}
                    style={
                      {
                        '--hero-bike-scale': String(draft.scale),
                      } as CSSProperties
                    }
                  />
                  <span className="absolute top-2 left-2 rounded-full bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white">
                    #{index + 1}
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
                      disabled={busy}
                      className="w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2.5 py-1.5 text-sm text-[var(--admin-text)] outline-none focus:border-[var(--admin-accent)]"
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [slide.id]: { ...draft, alt: e.target.value },
                        }))
                      }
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
                      disabled={busy}
                      className="w-full"
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [slide.id]: {
                            ...draft,
                            scale: Number(e.target.value),
                          },
                        }))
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
                            disabled={busy}
                            className={`min-h-8 flex-1 rounded-md px-2 text-xs font-medium transition disabled:opacity-60 ${
                              selected
                                ? 'bg-[var(--admin-accent-soft)] text-[var(--admin-text)]'
                                : 'text-[var(--admin-muted)] hover:bg-[var(--admin-surface-2)]'
                            }`}
                            onClick={() =>
                              setDrafts((prev) => ({
                                ...prev,
                                [slide.id]: { ...draft, align: option.id },
                              }))
                            }
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className="admin-btn-primary min-h-8 px-2.5 text-xs disabled:opacity-60"
                      disabled={busy}
                      onClick={() => void saveMeta(slide.id)}
                    >
                      Save
                    </button>
                    <label className="admin-btn-ghost inline-flex min-h-8 cursor-pointer items-center px-2.5 text-xs disabled:opacity-60">
                      {busy ? '…' : 'Replace'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={busy}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) void replaceImage(slide.id, file);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="min-h-8 rounded-lg px-2 text-xs text-[var(--admin-muted)] hover:bg-[var(--admin-surface-2)] disabled:opacity-40"
                      disabled={busy || index <= 0}
                      onClick={() => void moveSlide(slide.id, -1)}
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      className="min-h-8 rounded-lg px-2 text-xs text-[var(--admin-muted)] hover:bg-[var(--admin-surface-2)] disabled:opacity-40"
                      disabled={busy || index >= slides.length - 1}
                      onClick={() => void moveSlide(slide.id, 1)}
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      className="min-h-8 rounded-lg px-2 text-xs text-[var(--admin-danger)] hover:bg-[var(--admin-danger)]/10 disabled:opacity-60"
                      disabled={busy}
                      onClick={() => void removeSlide(slide.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
