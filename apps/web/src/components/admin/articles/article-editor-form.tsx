'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import type { ArticleDetail, ArticleLocale, ArticleStatus } from '@throttlelk/types';
import { apiGet, apiSend, apiUpload } from '@/lib/api';
import {
  MAX_ARTICLE_TAGS,
  addTag,
  articleDisplayStatus,
  articleErrorDetails,
  isEmptyArticleHtml,
  isoToLocalInput,
  localInputToIso,
  publishedAtPayload,
} from '@/lib/article-admin';
import { getAccessToken } from '@/lib/auth';
import { StatusBadge } from './article-list';
import { CategoryManager, useArticleCategories } from './category-manager';
import { RichEditor } from './rich-editor';

type FormState = {
  title: string;
  slug: string;
  excerpt: string;
  contentHtml: string;
  coverImageUrl: string;
  coverAlt: string;
  locale: ArticleLocale;
  categoryId: string;
  tags: string[];
  publishAt: string; // datetime-local value
  seoTitle: string;
  seoDescription: string;
};

const emptyForm: FormState = {
  title: '',
  slug: '',
  excerpt: '',
  contentHtml: '',
  coverImageUrl: '',
  coverAlt: '',
  locale: 'en',
  categoryId: '',
  tags: [],
  publishAt: '',
  seoTitle: '',
  seoDescription: '',
};

type Saved = { slug: string; status: ArticleStatus; publishedAt: string | null };

function fromDetail(a: ArticleDetail): FormState {
  return {
    title: a.title,
    slug: a.slug,
    excerpt: a.excerpt ?? '',
    contentHtml: a.contentHtml,
    coverImageUrl: a.coverImageUrl ?? '',
    coverAlt: a.coverAlt ?? '',
    locale: a.locale,
    categoryId: a.category?.id ?? '',
    tags: a.tags ?? [],
    publishAt: isoToLocalInput(a.publishedAt),
    seoTitle: a.seoTitle ?? '',
    seoDescription: a.seoDescription ?? '',
  };
}

function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="admin-card space-y-3 p-4">
      <h2 className="text-xs font-semibold tracking-wider text-[var(--admin-faint)] uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1 text-sm">
      <label htmlFor={htmlFor} className="block text-[var(--admin-muted)]">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-[var(--admin-danger)]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--admin-faint)]">{hint}</p>
      ) : null}
    </div>
  );
}

function TagInput({
  tags,
  onChange,
  id,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  id: string;
}) {
  const [draft, setDraft] = useState('');

  function commit() {
    if (!draft.trim()) return;
    onChange(addTag(tags, draft));
    setDraft('');
  }

  return (
    <div className="admin-field flex flex-wrap items-center gap-1.5 !px-2 !py-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--admin-accent-soft)] py-0.5 pr-1 pl-2.5 text-xs text-[var(--admin-accent-2)]"
        >
          {tag}
          <button
            type="button"
            aria-label={`Remove tag ${tag}`}
            className="flex h-4 w-4 items-center justify-center rounded-full hover:bg-black/10"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        id={id}
        value={draft}
        maxLength={30}
        disabled={tags.length >= MAX_ARTICLE_TAGS}
        placeholder={tags.length >= MAX_ARTICLE_TAGS ? 'Tag limit reached' : 'Add tag…'}
        className="min-w-24 flex-1 bg-transparent px-1 py-0.5 text-sm outline-none"
        onChange={(e) => {
          const value = e.target.value;
          if (value.includes(',')) {
            onChange(addTag(tags, value));
            setDraft('');
          } else {
            setDraft(value);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Backspace' && !draft && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        onBlur={commit}
      />
    </div>
  );
}

export function ArticleEditorForm({ articleId }: { articleId?: string }) {
  const router = useRouter();
  const params = useParams();
  const locale = typeof params.locale === 'string' ? params.locale : 'en';
  const base = `/${locale}/admin/articles`;

  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(articleId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const { categories, reload: reloadCategories } = useArticleCategories();
  const originalSlug = useRef('');
  const noticeTimer = useRef<number | null>(null);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 5000);
  }, []);

  useEffect(
    () => () => {
      if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    },
    [],
  );

  const applyDetail = useCallback(
    (detail: ArticleDetail, keepPublishAt?: string) => {
      const next = fromDetail(detail);
      if (keepPublishAt !== undefined) next.publishAt = keepPublishAt;
      setForm(next);
      originalSlug.current = detail.slug;
      setSaved({
        slug: detail.slug,
        status: detail.status,
        publishedAt: detail.publishedAt,
      });
    },
    [],
  );

  useEffect(() => {
    const access = getAccessToken();
    setToken(access);
    if (!articleId) {
      setLoading(false);
      return;
    }
    if (!access) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void apiGet<ArticleDetail>(`/api/v1/admin/articles/${articleId}`, {
      token: access,
    })
      .then((detail) => {
        if (cancelled) return;
        applyDetail(detail);
        const url = new URL(window.location.href);
        if (url.searchParams.get('created')) {
          url.searchParams.delete('created');
          window.history.replaceState(null, '', url.pathname + url.search);
          showNotice('Article created.');
        }
      })
      .catch((err) => {
        if (!cancelled)
          setLoadError(err instanceof Error ? err.message : 'Failed to load article');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [articleId, applyDetail, showNotice]);

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    setNotice(null);
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _removed, ...rest } = prev;
      void _removed;
      return rest;
    });
  }

  const uploadImage = useCallback(
    async (file: File): Promise<string> => {
      const access = getAccessToken();
      if (!access) throw new Error('Please sign in again');
      const { url } = await apiUpload<{ url: string }>(
        '/api/v1/admin/articles/images',
        file,
        access,
      );
      return url;
    },
    [],
  );

  async function onCoverFile(file: File) {
    setUploadingCover(true);
    setError(null);
    try {
      const url = await uploadImage(file);
      update('coverImageUrl', url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover upload failed');
    } finally {
      setUploadingCover(false);
    }
  }

  function validate(mode: 'draft' | 'publish'): Record<string, string> {
    const errors: Record<string, string> = {};
    if (form.title.trim().length < 3) errors.title = 'Title must be at least 3 characters';
    if (form.title.trim().length > 200) errors.title = 'Title must be 200 characters or fewer';
    if (isEmptyArticleHtml(form.contentHtml)) errors.contentHtml = 'Write some content before saving';
    if (form.excerpt.length > 400) errors.excerpt = 'Excerpt must be 400 characters or fewer';
    if (form.seoTitle.length > 70) errors.seoTitle = 'SEO title must be 70 characters or fewer';
    if (form.seoDescription.length > 200)
      errors.seoDescription = 'SEO description must be 200 characters or fewer';
    if (form.publishAt && !localInputToIso(form.publishAt))
      errors.publishedAt = 'Enter a valid date and time';
    if (mode === 'publish' && !form.excerpt.trim())
      errors.excerpt = 'Add a short excerpt before publishing';
    return errors;
  }

  async function submit(mode: 'draft' | 'publish') {
    if (!token || busy) return;
    const errors = validate(mode);
    setFieldErrors(errors);
    setNotice(null);
    if (Object.keys(errors).length > 0) {
      setError('Please fix the highlighted fields.');
      return;
    }
    setBusy(true);
    setError(null);
    const publishIso = localInputToIso(form.publishAt);
    const slug = form.slug.trim();
    const payload = {
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      contentHtml: form.contentHtml,
      coverImageUrl: form.coverImageUrl || null,
      coverAlt: form.coverImageUrl ? form.coverAlt.trim() || null : null,
      locale: form.locale,
      categoryId: form.categoryId || null,
      tags: form.tags,
      seoTitle: form.seoTitle.trim() || null,
      seoDescription: form.seoDescription.trim() || null,
      status: mode === 'draft' ? ('draft' as const) : ('published' as const),
      ...publishedAtPayload(mode, publishIso, Boolean(articleId)),
      ...(slug && slug !== originalSlug.current ? { slug } : {}),
    };
    try {
      if (articleId) {
        const detail = await apiSend<ArticleDetail>(
          `/api/v1/admin/articles/${articleId}`,
          { method: 'PATCH', token, body: payload },
        );
        applyDetail(detail, mode === 'draft' ? form.publishAt : undefined);
        setDirty(false);
        setFieldErrors({});
        showNotice(
          mode === 'draft'
            ? 'Saved as draft.'
            : articleDisplayStatus(detail.status, detail.publishedAt) === 'scheduled'
              ? 'Article scheduled.'
              : 'Article published.',
        );
      } else {
        const detail = await apiSend<ArticleDetail>('/api/v1/admin/articles', {
          token,
          body: payload,
        });
        setDirty(false);
        router.replace(`${base}/${detail.id}?created=1`);
      }
    } catch (err) {
      const details = articleErrorDetails(err, 'Save failed');
      setError(details.message);
      setFieldErrors(details.fields);
    } finally {
      setBusy(false);
    }
  }

  if (!token) return null;

  if (loading) {
    return (
      <p className="text-sm text-[var(--admin-muted)]" role="status">
        Loading article…
      </p>
    );
  }

  if (loadError) {
    return (
      <div className="admin-card space-y-3 p-6">
        <p className="text-sm text-[var(--admin-danger)]" role="alert">
          {loadError}
        </p>
        <Link href={base} className="admin-btn-ghost inline-block px-4 py-2 text-sm">
          Back to articles
        </Link>
      </div>
    );
  }

  const isLive = saved !== null && saved.status !== 'draft';
  const publishIso = localInputToIso(form.publishAt);
  const willSchedule = publishIso ? new Date(publishIso).getTime() > Date.now() : false;
  const displayStatus = saved
    ? articleDisplayStatus(saved.status, saved.publishedAt)
    : null;
  const disabled = busy || uploadingCover;

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => e.preventDefault()}
    >
      <div className="admin-card sticky top-0 z-20 flex flex-wrap items-center gap-2 px-4 py-3">
        <Link
          href={base}
          className="text-sm text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
          onClick={(e) => {
            if (dirty && !window.confirm('Discard unsaved changes?')) e.preventDefault();
          }}
        >
          ← Articles
        </Link>
        <span
          className={`text-xs ${dirty ? 'text-[var(--admin-warning)]' : 'text-[var(--admin-faint)]'}`}
          role="status"
        >
          {busy ? 'Saving…' : dirty ? 'Unsaved changes' : saved ? 'All changes saved' : ''}
        </span>
        <div className="ml-auto flex flex-wrap gap-2">
          {isLive ? (
            <>
              <button
                type="button"
                disabled={disabled}
                className="admin-btn-ghost min-h-10 px-4 py-2 text-sm disabled:opacity-60"
                onClick={() => void submit('draft')}
              >
                Revert to draft
              </button>
              <button
                type="button"
                disabled={disabled}
                className="admin-btn-primary min-h-10 px-4 py-2 text-sm disabled:opacity-60"
                onClick={() => void submit('publish')}
              >
                {busy ? 'Saving…' : 'Update'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={disabled}
                className="admin-btn-ghost min-h-10 px-4 py-2 text-sm disabled:opacity-60"
                onClick={() => void submit('draft')}
              >
                Save draft
              </button>
              <button
                type="button"
                disabled={disabled}
                className="admin-btn-primary min-h-10 px-4 py-2 text-sm disabled:opacity-60"
                onClick={() => void submit('publish')}
              >
                {willSchedule ? 'Schedule' : 'Publish'}
              </button>
            </>
          )}
        </div>
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--admin-success)]/30 bg-[var(--admin-success)]/10 px-4 py-2.5 text-sm text-[var(--admin-success)]"
        >
          {notice}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-[var(--admin-danger)]/30 bg-[var(--admin-danger)]/10 px-4 py-2.5 text-sm text-[var(--admin-danger)]"
        >
          {error}
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Field label="Title" htmlFor="article-title" error={fieldErrors.title}>
            <input
              id="article-title"
              className="admin-field !py-3 !text-xl font-semibold"
              value={form.title}
              maxLength={200}
              placeholder="Article title"
              disabled={busy}
              aria-invalid={Boolean(fieldErrors.title)}
              onChange={(e) => update('title', e.target.value)}
            />
          </Field>
          <div className="space-y-1">
            <p className="text-sm text-[var(--admin-muted)]">Content</p>
            <RichEditor
              initialHtml={form.contentHtml}
              disabled={busy}
              invalid={Boolean(fieldErrors.contentHtml)}
              onChange={(html) => update('contentHtml', html)}
              onUploadImage={uploadImage}
            />
            {fieldErrors.contentHtml ? (
              <p className="text-xs text-[var(--admin-danger)]" role="alert">
                {fieldErrors.contentHtml}
              </p>
            ) : null}
          </div>
        </div>

        <aside className="min-w-0 space-y-4">
          <Panel title="Publishing">
            <div className="flex items-center gap-2 text-sm">
              <span className="text-[var(--admin-muted)]">Status</span>
              {displayStatus ? (
                <StatusBadge status={displayStatus} />
              ) : (
                <span className="text-[var(--admin-faint)]">Not saved yet</span>
              )}
            </div>
            <Field
              label="Publish date & time"
              htmlFor="article-publish-at"
              error={fieldErrors.publishedAt}
              hint={
                willSchedule
                  ? 'In the future — will be scheduled and go live then.'
                  : 'Leave blank to publish immediately. A future date schedules it.'
              }
            >
              <input
                id="article-publish-at"
                type="datetime-local"
                className="admin-field"
                value={form.publishAt}
                disabled={busy}
                onChange={(e) => update('publishAt', e.target.value)}
              />
            </Field>
            {form.publishAt ? (
              <button
                type="button"
                className="text-xs text-[var(--admin-accent)] hover:underline"
                onClick={() => update('publishAt', '')}
              >
                Clear date
              </button>
            ) : null}
          </Panel>

          <Panel title="Cover image">
            {form.coverImageUrl ? (
              <div className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.coverImageUrl}
                  alt={form.coverAlt || 'Cover preview'}
                  className="aspect-[16/9] w-full rounded-lg border border-[var(--admin-border)] object-cover"
                />
                <div className="flex gap-2">
                  <label className="admin-btn-ghost inline-flex min-h-8 cursor-pointer items-center px-3 text-xs">
                    {uploadingCover ? 'Uploading…' : 'Replace'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={disabled}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (file) void onCoverFile(file);
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={disabled}
                    className="rounded-lg px-2.5 text-xs text-[var(--admin-danger)] hover:bg-[var(--admin-danger)]/10"
                    onClick={() => {
                      update('coverImageUrl', '');
                      update('coverAlt', '');
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[var(--admin-border-strong)] px-3 py-6 text-center text-xs text-[var(--admin-muted)] hover:bg-[var(--admin-surface-2)]">
                <span className="font-medium text-[var(--admin-text)]">
                  {uploadingCover ? 'Uploading…' : 'Upload cover image'}
                </span>
                <span>JPEG, PNG, or WebP · max 5MB</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={disabled}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void onCoverFile(file);
                  }}
                />
              </label>
            )}
            {form.coverImageUrl ? (
              <Field label="Alt text" htmlFor="article-cover-alt" error={fieldErrors.coverAlt}>
                <input
                  id="article-cover-alt"
                  className="admin-field"
                  value={form.coverAlt}
                  maxLength={200}
                  placeholder="Describe the image"
                  disabled={busy}
                  onChange={(e) => update('coverAlt', e.target.value)}
                />
              </Field>
            ) : null}
            {fieldErrors.coverImageUrl ? (
              <p className="text-xs text-[var(--admin-danger)]" role="alert">
                {fieldErrors.coverImageUrl}
              </p>
            ) : null}
          </Panel>

          <Panel title="Organization">
            <Field label="Language" htmlFor="article-locale" error={fieldErrors.locale}>
              <select
                id="article-locale"
                className="admin-field"
                value={form.locale}
                disabled={busy}
                onChange={(e) => update('locale', e.target.value as ArticleLocale)}
              >
                <option value="en">English</option>
                <option value="si">Sinhala</option>
              </select>
            </Field>
            <Field label="Category" htmlFor="article-category" error={fieldErrors.categoryId}>
              <select
                id="article-category"
                className="admin-field"
                value={form.categoryId}
                disabled={busy}
                onChange={(e) => update('categoryId', e.target.value)}
              >
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameEn}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="text-xs text-[var(--admin-accent)] hover:underline"
                onClick={() => setCategoriesOpen(true)}
              >
                Manage categories
              </button>
            </Field>
            <Field
              label="Tags"
              htmlFor="article-tags"
              error={fieldErrors.tags}
              hint={`Press Enter or comma to add · up to ${MAX_ARTICLE_TAGS}`}
            >
              <TagInput
                id="article-tags"
                tags={form.tags}
                onChange={(tags) => update('tags', tags)}
              />
            </Field>
          </Panel>

          <Panel title="Details">
            <Field
              label="URL slug"
              htmlFor="article-slug"
              error={fieldErrors.slug}
              hint="Leave blank to generate from the title."
            >
              <input
                id="article-slug"
                className="admin-field"
                value={form.slug}
                maxLength={200}
                placeholder="auto-generated"
                disabled={busy}
                onChange={(e) => update('slug', e.target.value)}
              />
            </Field>
            <Field
              label={`Excerpt (${form.excerpt.length}/400)`}
              htmlFor="article-excerpt"
              error={fieldErrors.excerpt}
              hint="Shown on blog cards and as the default description."
            >
              <textarea
                id="article-excerpt"
                rows={4}
                className="admin-field resize-y"
                value={form.excerpt}
                maxLength={400}
                disabled={busy}
                onChange={(e) => update('excerpt', e.target.value)}
              />
            </Field>
          </Panel>

          <Panel title="SEO">
            <Field
              label={`SEO title (${form.seoTitle.length}/70)`}
              htmlFor="article-seo-title"
              error={fieldErrors.seoTitle}
              hint="Defaults to the article title."
            >
              <input
                id="article-seo-title"
                className="admin-field"
                value={form.seoTitle}
                maxLength={70}
                disabled={busy}
                onChange={(e) => update('seoTitle', e.target.value)}
              />
            </Field>
            <Field
              label={`SEO description (${form.seoDescription.length}/200)`}
              htmlFor="article-seo-description"
              error={fieldErrors.seoDescription}
              hint="Defaults to the excerpt."
            >
              <textarea
                id="article-seo-description"
                rows={3}
                className="admin-field resize-y"
                value={form.seoDescription}
                maxLength={200}
                disabled={busy}
                onChange={(e) => update('seoDescription', e.target.value)}
              />
            </Field>
          </Panel>
        </aside>
      </div>

      <CategoryManager
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        categories={categories}
        onChanged={async () => {
          const rows = await reloadCategories();
          if (rows && form.categoryId && !rows.some((c) => c.id === form.categoryId)) {
            update('categoryId', '');
          }
        }}
      />
    </form>
  );
}
