'use client';

import { FormEvent, useCallback, useEffect, useId, useState } from 'react';
import { apiGet, apiSend } from '@/lib/api';
import { getAccessToken } from '@/lib/auth';
import { useDialogFocusTrap } from '@/lib/use-dialog-focus-trap';

export type ArticleCategoryRow = {
  id: string;
  slug: string;
  nameEn: string;
  nameSi: string;
  count: number;
};

/** Loads admin article categories; `reload` refreshes after the manager changes them. */
export function useArticleCategories() {
  const [categories, setCategories] = useState<ArticleCategoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (): Promise<ArticleCategoryRow[] | null> => {
    const token = getAccessToken();
    if (!token) return null;
    try {
      const rows = await apiGet<ArticleCategoryRow[]>(
        '/api/v1/admin/article-categories',
        { token },
      );
      setCategories(rows);
      setError(null);
      return rows;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
      return null;
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { categories, error, reload };
}

type Draft = { nameEn: string; nameSi: string };

export function CategoryManager({
  open,
  onClose,
  categories,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  categories: ArticleCategoryRow[];
  /** Called after any add / rename / delete so the parent can refetch. */
  onChanged: () => void | Promise<void>;
}) {
  const dialogId = `article-categories-${useId().replace(/:/g, '')}`;
  useDialogFocusTrap(open, dialogId);
  const [newDraft, setNewDraft] = useState<Draft>({ nameEn: '', nameSi: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>({ nameEn: '', nameSi: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setEditingId(null);
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function run(action: () => Promise<unknown>, failure: string) {
    const token = getAccessToken();
    if (!token) return false;
    setBusy(true);
    setError(null);
    try {
      await action();
      await onChanged();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : failure);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    const nameEn = newDraft.nameEn.trim();
    const nameSi = newDraft.nameSi.trim() || nameEn;
    if (!nameEn) {
      setError('English name is required');
      return;
    }
    const token = getAccessToken() ?? undefined;
    const ok = await run(
      () =>
        apiSend('/api/v1/admin/article-categories', {
          token,
          body: { nameEn, nameSi },
        }),
      'Could not add category',
    );
    if (ok) setNewDraft({ nameEn: '', nameSi: '' });
  }

  async function onSaveEdit(id: string) {
    const nameEn = editDraft.nameEn.trim();
    const nameSi = editDraft.nameSi.trim();
    if (!nameEn || !nameSi) {
      setError('Both names are required');
      return;
    }
    const token = getAccessToken() ?? undefined;
    const ok = await run(
      () =>
        apiSend(`/api/v1/admin/article-categories/${id}`, {
          method: 'PATCH',
          token,
          body: { nameEn, nameSi },
        }),
      'Could not rename category',
    );
    if (ok) setEditingId(null);
  }

  async function onDelete(row: ArticleCategoryRow) {
    const note =
      row.count > 0
        ? ` ${row.count} article${row.count === 1 ? '' : 's'} will become uncategorized.`
        : '';
    if (!window.confirm(`Delete category “${row.nameEn}”?${note}`)) return;
    const token = getAccessToken() ?? undefined;
    await run(
      () =>
        apiSend(`/api/v1/admin/article-categories/${row.id}`, {
          method: 'DELETE',
          token,
        }),
      'Could not delete category',
    );
  }

  return (
    <div
      id={dialogId}
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${dialogId}-title`}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="admin-card my-4 w-full max-w-[min(100vw-1.5rem,40rem)] space-y-4 p-4 sm:my-8 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={`${dialogId}-title`}
              className="font-[family-name:var(--font-display)] text-2xl text-[var(--admin-text)]"
            >
              Article categories
            </h2>
            <p className="text-sm text-[var(--admin-muted)]">
              Add, rename, or remove blog categories.
            </p>
          </div>
          <button
            type="button"
            className="admin-btn-ghost inline-flex min-h-11 shrink-0 items-center px-3 py-1.5 text-sm"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        {error ? (
          <p role="alert" className="text-sm text-[var(--admin-danger)]">
            {error}
          </p>
        ) : null}

        <form
          onSubmit={onAdd}
          className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <label className="space-y-1 text-sm">
            <span className="text-[var(--admin-muted)]">Name (English)</span>
            <input
              className="admin-field"
              value={newDraft.nameEn}
              maxLength={80}
              onChange={(e) =>
                setNewDraft((d) => ({ ...d, nameEn: e.target.value }))
              }
            />
          </label>
          <label className="space-y-1 text-sm">
            <span className="text-[var(--admin-muted)]">Name (Sinhala)</span>
            <input
              className="admin-field"
              value={newDraft.nameSi}
              maxLength={80}
              placeholder="Defaults to English"
              onChange={(e) =>
                setNewDraft((d) => ({ ...d, nameSi: e.target.value }))
              }
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="admin-btn-primary min-h-10 px-4 py-2 text-sm disabled:opacity-60"
          >
            Add
          </button>
        </form>

        {categories.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--admin-border-strong)] px-4 py-6 text-center text-sm text-[var(--admin-muted)]">
            No categories yet.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--admin-border)] rounded-xl border border-[var(--admin-border)]">
            {categories.map((row) => {
              const editing = editingId === row.id;
              return (
                <li key={row.id} className="flex flex-wrap items-center gap-2 p-3">
                  {editing ? (
                    <>
                      <input
                        aria-label={`English name for ${row.nameEn}`}
                        className="admin-field min-w-0 flex-1 basis-36"
                        value={editDraft.nameEn}
                        maxLength={80}
                        onChange={(e) =>
                          setEditDraft((d) => ({ ...d, nameEn: e.target.value }))
                        }
                      />
                      <input
                        aria-label={`Sinhala name for ${row.nameEn}`}
                        className="admin-field min-w-0 flex-1 basis-36"
                        value={editDraft.nameSi}
                        maxLength={80}
                        onChange={(e) =>
                          setEditDraft((d) => ({ ...d, nameSi: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        disabled={busy}
                        className="admin-btn-primary px-3 py-1.5 text-xs disabled:opacity-60"
                        onClick={() => void onSaveEdit(row.id)}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="admin-btn-ghost px-3 py-1.5 text-xs"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[var(--admin-text)]">
                          {row.nameEn}
                          <span className="ml-2 text-xs font-normal text-[var(--admin-faint)]">
                            {row.nameSi}
                          </span>
                        </p>
                        <p className="text-xs text-[var(--admin-faint)]">
                          /{row.slug} · {row.count} article
                          {row.count === 1 ? '' : 's'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        className="admin-btn-ghost px-3 py-1.5 text-xs"
                        onClick={() => {
                          setEditingId(row.id);
                          setEditDraft({ nameEn: row.nameEn, nameSi: row.nameSi });
                        }}
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        className="rounded-lg px-2.5 py-1.5 text-xs text-[var(--admin-danger)] hover:bg-[var(--admin-danger)]/10 disabled:opacity-60"
                        onClick={() => void onDelete(row)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
