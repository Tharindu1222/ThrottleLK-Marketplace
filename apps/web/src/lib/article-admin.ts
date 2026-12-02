import type { ArticleStatus } from '@throttlelk/types';

/** Status as shown to admins (computed from stored status + publish date). */
export function articleDisplayStatus(
  status: ArticleStatus,
  publishedAt: string | null | undefined,
  now: Date = new Date(),
): ArticleStatus {
  if (status === 'draft') return 'draft';
  if (status === 'scheduled') return 'scheduled';
  if (publishedAt) {
    const at = new Date(publishedAt).getTime();
    if (Number.isFinite(at) && at > now.getTime()) return 'scheduled';
  }
  return 'published';
}

export const ARTICLE_STATUS_LABEL: Record<ArticleStatus, string> = {
  draft: 'Draft',
  published: 'Published',
  scheduled: 'Scheduled',
};

/** ISO string -> value for `<input type="datetime-local">` (local time). */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

/** `datetime-local` value (local time) -> ISO string, or null when empty/invalid. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * `publishedAt` part of a save payload. A blank date on publish means "now": on an
 * existing article it must be sent as null, because an omitted field keeps the stored
 * (possibly future, i.e. scheduled) date.
 */
export function publishedAtPayload(
  mode: 'draft' | 'publish',
  publishIso: string | null,
  isExisting: boolean,
): { publishedAt?: string | null } {
  if (mode === 'draft') return {};
  if (publishIso) return { publishedAt: publishIso };
  return isExisting ? { publishedAt: null } : {};
}

/** True when editor HTML has no visible text and no image. */
export function isEmptyArticleHtml(html: string): boolean {
  if (/<img\b/i.test(html)) return false;
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length === 0;
}

export const MAX_ARTICLE_TAGS = 10;
export const MAX_ARTICLE_TAG_LENGTH = 30;

/** Normalise a raw tag input (trim, collapse spaces, lowercase, strip commas). */
export function normalizeTag(raw: string): string {
  return raw
    .replace(/[,\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, MAX_ARTICLE_TAG_LENGTH);
}

/** Add a tag if valid, non-duplicate and under the limit. */
export function addTag(tags: string[], raw: string): string[] {
  const tag = normalizeTag(raw);
  if (!tag || tags.includes(tag) || tags.length >= MAX_ARTICLE_TAGS) return tags;
  return [...tags, tag];
}

export type ArticleFormErrors = {
  message: string;
  fields: Record<string, string>;
};

/** Extract a message + per-field errors from an API error (zod flatten details). */
export function articleErrorDetails(
  err: unknown,
  fallback: string,
): ArticleFormErrors {
  const message = err instanceof Error && err.message ? err.message : fallback;
  const fields: Record<string, string> = {};
  const body = (err as { body?: { error?: { details?: unknown } } } | null)
    ?.body;
  const details = body?.error?.details as
    | { fieldErrors?: Record<string, unknown> }
    | undefined;
  if (details?.fieldErrors && typeof details.fieldErrors === 'object') {
    for (const [key, value] of Object.entries(details.fieldErrors)) {
      if (Array.isArray(value) && typeof value[0] === 'string') {
        fields[key] = value[0];
      }
    }
  }
  return { message, fields };
}
