import type {
  ArticleCategory,
  ArticleDetail,
  ArticleListItem,
  PaginationMeta,
} from '@throttlelk/types';
import { apiGet, apiGetWithMeta, ApiRequestError } from '@/lib/api';
import type { Locale } from '@/lib/i18n';

export type ArticleCategoryWithCount = ArticleCategory & { count: number };

export type ArticleQuery = {
  category?: string;
  tag?: string;
  q?: string;
  page?: number;
  limit?: number;
};

export async function fetchArticles(
  locale: Locale,
  query: ArticleQuery = {},
): Promise<{ items: ArticleListItem[]; meta?: PaginationMeta }> {
  const { data, meta } = await apiGetWithMeta<ArticleListItem[]>(
    '/api/v1/articles',
    {
      searchParams: {
        locale,
        category: query.category,
        tag: query.tag,
        q: query.q,
        page: query.page && query.page > 1 ? String(query.page) : undefined,
        limit: query.limit ? String(query.limit) : undefined,
      },
    },
  );
  return { items: data ?? [], meta };
}

/** Returns null when the article does not exist or is not visible (404). */
export async function fetchArticle(
  slug: string,
): Promise<{ article: ArticleDetail; related: ArticleListItem[] } | null> {
  try {
    return await apiGet<{
      article: ArticleDetail;
      related: ArticleListItem[];
    }>(`/api/v1/articles/${encodeURIComponent(slug)}`);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

export async function fetchArticleCategories(
  locale: Locale,
): Promise<ArticleCategoryWithCount[]> {
  const data = await apiGet<ArticleCategoryWithCount[]>(
    '/api/v1/article-categories',
    { searchParams: { locale } },
  );
  return data ?? [];
}

export function categoryLabel(
  locale: Locale,
  category: Pick<ArticleCategory, 'nameEn' | 'nameSi'>,
): string {
  return locale === 'si' && category.nameSi ? category.nameSi : category.nameEn;
}

/** Locale-aware long date (e.g. "2 December 2026"). Empty string if invalid. */
export function formatArticleDate(
  locale: Locale,
  iso: string | null | undefined,
): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'si' ? 'si-LK' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Colombo',
  }).format(date);
}

export function shareUrls(url: string, title: string) {
  const u = encodeURIComponent(url);
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    x: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(title)}`,
  };
}
