'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type {
  ArticleListItem,
  ArticleStatus,
  PaginationMeta,
} from '@throttlelk/types';
import { Pagination } from '@/components/pagination';
import { apiGetWithMeta, apiSend } from '@/lib/api';
import {
  ARTICLE_STATUS_LABEL,
  articleDisplayStatus,
} from '@/lib/article-admin';
import { getAccessToken } from '@/lib/auth';
import { clampedPage, emptyMeta } from '@/lib/pagination';
import {
  CategoryManager,
  useArticleCategories,
} from './category-manager';

type AdminArticleRow = ArticleListItem & { status: ArticleStatus };

const STATUS_STYLE: Record<ArticleStatus, string> = {
  draft: 'bg-[var(--admin-surface-2)] text-[var(--admin-muted)]',
  published: 'bg-[var(--admin-success)]/15 text-[var(--admin-success)]',
  scheduled: 'bg-[var(--admin-info)]/15 text-[var(--admin-info)]',
};

export function StatusBadge({ status }: { status: ArticleStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status]}`}
    >
      {ARTICLE_STATUS_LABEL[status]}
    </span>
  );
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ArticleList({ search = '' }: { search?: string }) {
  const params = useParams();
  const locale = typeof params.locale === 'string' ? params.locale : 'en';
  const base = `/${locale}/admin/articles`;
  const [token, setToken] = useState<string | null>(null);
  const [rows, setRows] = useState<AdminArticleRow[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(emptyMeta);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const { categories, reload: reloadCategories } = useArticleCategories();

  async function load(access: string, pageNum: number) {
    setLoading(true);
    try {
      const { data, meta: nextMeta } = await apiGetWithMeta<AdminArticleRow[]>(
        '/api/v1/admin/articles',
        {
          token: access,
          searchParams: {
            page: String(pageNum),
            limit: '20',
            q: search.trim() || undefined,
            status: statusFilter || undefined,
          },
        },
      );
      const clamp = clampedPage(nextMeta, data.length);
      if (clamp != null && clamp !== pageNum) {
        setPage(clamp);
        return;
      }
      setRows(data);
      if (nextMeta) setMeta(nextMeta);
      setError(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  useEffect(() => {
    const access = getAccessToken();
    setToken(access);
    if (!access) return;
    void load(access, page).catch((err) =>
      setError(err instanceof Error ? err.message : 'Failed to load articles'),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, statusFilter]);

  async function onDelete(row: AdminArticleRow) {
    if (!token) return;
    if (!window.confirm(`Delete “${row.title}” permanently?`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiSend(`/api/v1/admin/articles/${row.id}`, {
        method: 'DELETE',
        token,
      });
      await load(token, page);
      void reloadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  if (!token) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="admin-field-inline min-h-11"
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="scheduled">Scheduled</option>
        </select>
        <div className="flex gap-2 sm:ml-auto">
          <button
            type="button"
            className="admin-btn-ghost inline-flex min-h-11 flex-1 items-center justify-center px-4 py-2 text-sm sm:flex-none"
            onClick={() => setCategoriesOpen(true)}
          >
            Categories
          </button>
          <Link
            href={`${base}/new`}
            className="admin-btn-primary inline-flex min-h-11 flex-1 items-center justify-center px-4 py-2 text-sm sm:flex-none"
          >
            + New article
          </Link>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-[var(--admin-danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <div className="admin-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-bg-elevated)] text-xs tracking-wide text-[var(--admin-faint)] uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Locale</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 text-right font-medium">Views</th>
                <th className="px-4 py-3 font-medium">Publish date</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-[var(--admin-muted)]"
                  >
                    {loading
                      ? 'Loading…'
                      : search.trim() || statusFilter
                        ? 'No articles match your filters.'
                        : 'No articles yet. Write your first one.'}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[var(--admin-border)] last:border-0 hover:bg-[var(--admin-surface-2)]/50"
                  >
                    <td className="max-w-xs px-4 py-3 font-medium text-[var(--admin-text)]">
                      <Link
                        href={`${base}/${row.id}`}
                        className="line-clamp-2 hover:text-[var(--admin-accent)]"
                      >
                        {row.title}
                      </Link>
                      <p className="mt-0.5 truncate text-xs font-normal text-[var(--admin-faint)]">
                        /{row.slug}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={articleDisplayStatus(row.status, row.publishedAt)}
                      />
                    </td>
                    <td className="px-4 py-3 text-[var(--admin-muted)] uppercase">
                      {row.locale}
                    </td>
                    <td className="px-4 py-3 text-[var(--admin-muted)]">
                      {row.category?.nameEn ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-[var(--admin-muted)] tabular-nums">
                      {row.viewCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[var(--admin-muted)]">
                      {formatDate(row.publishedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`${base}/${row.id}`}
                          className="admin-btn-ghost px-3 py-1.5 text-xs"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded-lg px-2.5 py-1.5 text-xs text-[var(--admin-danger)] hover:bg-[var(--admin-danger)]/10 disabled:opacity-60"
                          onClick={() => void onDelete(row)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Pagination
        variant="admin"
        page={meta.page}
        totalPages={meta.totalPages}
        hasPreviousPage={meta.hasPreviousPage}
        hasNextPage={meta.hasNextPage}
        total={meta.total}
        limit={meta.limit}
        disabled={loading || busy}
        scroll={false}
        onPage={setPage}
      />

      <CategoryManager
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        categories={categories}
        onChanged={async () => {
          await reloadCategories();
          if (token) await load(token, page);
        }}
      />
    </div>
  );
}
