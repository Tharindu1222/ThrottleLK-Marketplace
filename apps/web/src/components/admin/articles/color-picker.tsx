'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export const TEXT_COLORS = [
  '#0a0a0a',
  '#4a4a4a',
  '#8a8a8a',
  '#e10600',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0d9488',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#ffffff',
];

export const HIGHLIGHT_COLORS = [
  '#fef08a',
  '#fed7aa',
  '#fecaca',
  '#fbcfe8',
  '#ddd6fe',
  '#bfdbfe',
  '#99f6e4',
  '#bbf7d0',
  '#e5e7eb',
  '#ffffff',
];

const HEX_RE = /^#[0-9a-f]{6}$/i;

/** Normalise `rgb(r, g, b)` / `#abc` / `#aabbcc` to a 6-digit hex for `<input type=color>`. */
export function toHexColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (HEX_RE.test(v)) return v;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(v);
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(v);
  if (rgb) {
    const hex = rgb
      .slice(1, 4)
      .map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0'))
      .join('');
    return `#${hex}`;
  }
  return null;
}

export function ColorPicker({
  label,
  icon,
  value,
  palette,
  onPick,
  onReset,
  resetLabel,
  disabled,
}: {
  label: string;
  icon: ReactNode;
  value: string | null;
  palette: string[];
  onPick: (color: string) => void;
  onReset: () => void;
  resetLabel: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const current = toHexColor(value);

  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        disabled={disabled}
        className={`article-tool-btn flex-col gap-0 ${open || current ? 'is-active' : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        {icon}
        <span
          aria-hidden="true"
          className="mt-0.5 block h-1 w-4 rounded-full border border-black/10"
          style={{ background: current ?? 'transparent' }}
        />
      </button>
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label={label}
          className="admin-card absolute top-full left-0 z-30 mt-1 w-56 space-y-2 p-3"
        >
          <div className="grid grid-cols-6 gap-1.5">
            {palette.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`${label} ${color}`}
                title={color}
                className={`h-6 w-6 rounded-md border border-black/15 transition hover:scale-110 ${
                  current === color
                    ? 'ring-2 ring-[var(--admin-accent)] ring-offset-1'
                    : ''
                }`}
                style={{ background: color }}
                onClick={() => {
                  onPick(color);
                  setOpen(false);
                }}
              />
            ))}
          </div>
          <label className="flex items-center justify-between gap-2 text-xs text-[var(--admin-muted)]">
            <span>Custom</span>
            <input
              type="color"
              aria-label={`${label} custom`}
              value={current ?? '#e10600'}
              className="h-7 w-14 cursor-pointer rounded border border-[var(--admin-border-strong)] bg-transparent p-0.5"
              onChange={(e) => onPick(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="admin-btn-ghost w-full px-2 py-1.5 text-xs"
            onClick={() => {
              onReset();
              setOpen(false);
            }}
          >
            {resetLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
