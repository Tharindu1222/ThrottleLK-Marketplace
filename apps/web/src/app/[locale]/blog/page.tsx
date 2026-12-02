import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArticleCard } from '@/components/blog/article-card';
import { Pagination } from '@/components/pagination';
import {
  categoryLabel,
  fetchArticleCategories,
  fetchArticles,
  type ArticleCategoryWithCount,
} from '@/lib/articles';
import { isLocale, t, type Locale } from '@/lib/i18n';
import { hrefWithPage, parsePageParam } from '@/lib/pagination';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 60;

const PAGE_SIZE = 10;

type SearchParams = Record<string, string | string[] | undefined>;

function spStr(sp: SearchParams, key: string) {
  const v = sp[key];
  const s = typeof v === 'string' ? v.trim() : '';
  return s || undefined;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const { locale } = await params;
  const sp = await searchParams;
  const filtered = Boolean(
    spStr(sp, 'category') || spStr(sp, 'tag') || spStr(sp, 'page'),
  );
  const ok = isLocale(locale);
  return pageMetadata({
    title: ok ? t(locale, 'blogTitle') : 'Blog',
    description: ok
      ? t(locale, 'blogLead')
      : 'News, riding tips and buying advice for motorcycles in Sri Lanka.',
    path: `/${locale}/blog`,
    locale,
    robots: filtered ? { index: false, follow: true } : undefined,
  });
}

function chipClass(active: boolean) {
  return `inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
    active
      ? 'border-accent bg-accent text-white'
      : 'border-black/10 text-foreground hover:border-accent hover:text-accent'
  }`;
}

export default async function BlogIndexPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const sp = await searchParams;

  const category = spStr(sp, 'category');
  const tag = spStr(sp, 'tag');
  const page = parsePageParam(spStr(sp, 'page'));
  const query = { category, tag };

  const [{ items, meta }, categories] = await Promise.all([
    fetchArticles(locale, { category, tag, page, limit: PAGE_SIZE }),
    fetchArticleCategories(locale).catch(() => [] as ArticleCategoryWithCount[]),
  ]);

  if (meta && meta.total > 0 && meta.page > meta.totalPages) {
    redirect(hrefWithPage(`/${locale}/blog`, query, meta.totalPages));
  }

  const totalCount = categories.reduce((sum, c) => sum + c.count, 0);
  const showFeatured = page === 1 && items.length > 0;
  const featured = showFeatured ? items[0] : null;
  const rest = showFeatured ? items.slice(1) : items;
  const hasFilter = Boolean(category || tag);

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl overflow-x-hidden px-4 py-10 sm:px-6 sm:py-12">
      <header>
        <h1 className="break-words font-[family-name:var(--font-display)] text-3xl tracking-wide sm:text-4xl lg:text-5xl">
          {t(locale, 'blogTitle')}
        </h1>
        <p className="mt-2 max-w-2xl text-muted">{t(locale, 'blogLead')}</p>
      </header>

      {categories.length > 0 || tag ? (
        <nav
          aria-label={t(locale, 'blogCategory')}
          className="mt-8 flex flex-wrap items-center gap-2"
        >
          <Link
            href={`/${locale}/blog`}
            className={chipClass(!category && !tag)}
            aria-current={!category && !tag ? 'page' : undefined}
          >
            {t(locale, 'blogAllCategories')}
            <span className="text-xs opacity-70">{totalCount}</span>
          </Link>
          {categories.map((c) => {
            const active = category === c.slug;
            return (
              <Link
                key={c.id}
                href={`/${locale}/blog?category=${encodeURIComponent(c.slug)}`}
                className={chipClass(active)}
                aria-current={active ? 'page' : undefined}
              >
                {categoryLabel(locale, c)}
                <span className="text-xs opacity-70">{c.count}</span>
              </Link>
            );
          })}
          {tag ? (
            <Link
              href={hrefWithPage(`/${locale}/blog`, { category }, 1)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-accent px-4 text-sm text-accent hover:bg-accent hover:text-white"
              aria-label={`${t(locale, 'blogClearFilter')}: #${tag}`}
            >
              #{tag}
              <span aria-hidden>×</span>
            </Link>
          ) : null}
        </nav>
      ) : null}

      {items.length === 0 ? (
        <section className="mt-12 rounded-lg border border-dashed border-black/15 bg-surface/40 px-6 py-16 text-center">
          <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-wide">
            {t(locale, 'blogEmpty')}
          </h2>
          <p className="mt-2 text-sm text-muted">{t(locale, 'blogEmptyHint')}</p>
          {hasFilter ? (
            <Link
              href={`/${locale}/blog`}
              className="mt-6 inline-flex min-h-11 items-center rounded-md bg-accent px-5 text-sm font-semibold text-white"
            >
              {t(locale, 'blogClearFilter')}
            </Link>
          ) : null}
        </section>
      ) : (
        <div className="mt-8 space-y-6 sm:space-y-8">
          {featured ? (
            <ArticleCard
              locale={locale}
              article={featured}
              featured
              priority
            />
          ) : null}
          {rest.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {rest.map((article) => (
                <ArticleCard
                  key={article.id}
                  locale={locale}
                  article={article}
                />
              ))}
            </div>
          ) : null}
        </div>
      )}

      {meta ? (
        <div className="mt-10">
          <Pagination
            page={meta.page}
            totalPages={meta.totalPages}
            hasPreviousPage={meta.hasPreviousPage}
            hasNextPage={meta.hasNextPage}
            total={meta.total}
            limit={meta.limit}
            ariaLabel={t(locale, 'pagination')}
            previousLabel={t(locale, 'pagePrev')}
            nextLabel={t(locale, 'pageNext')}
            pageOfTemplate={t(locale, 'pageOf')}
            showingTemplate={t(locale, 'showingRange')}
            hrefForPage={(next) =>
              hrefWithPage(`/${locale}/blog`, query, next)
            }
          />
        </div>
      ) : null}
    </main>
  );
}
