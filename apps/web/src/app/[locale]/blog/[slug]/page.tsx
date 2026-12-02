import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArticleCard } from '@/components/blog/article-card';
import { ArticleViewTracker } from '@/components/blog/article-view-tracker';
import { ShareButtons } from '@/components/blog/share-buttons';
import { BreadcrumbLabels } from '@/components/breadcrumbs';
import { MarketplaceImage } from '@/components/marketplace-image';
import { categoryLabel, fetchArticle, formatArticleDate } from '@/lib/articles';
import { isLocale, t, type Locale } from '@/lib/i18n';
import { safeJsonLd } from '@/lib/json-ld';
import { absoluteUrl, pageMetadata } from '@/lib/seo';

export const revalidate = 60;

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await fetchArticle(slug);
  if (!result) return { title: 'Article not found' };
  const { article } = result;

  // Articles are single-locale: canonical always points at the article's own
  // locale and there are no hreflang alternates.
  const path = `/${article.locale}/blog/${article.slug}`;
  const image = article.coverImageUrl
    ? absoluteUrl(article.coverImageUrl)
    : undefined;
  const base = pageMetadata({
    title: article.seoTitle || article.title,
    description: article.seoDescription || article.excerpt,
    path,
    image,
  });
  return {
    ...base,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: {
      ...base.openGraph,
      type: 'article',
      locale: article.locale === 'si' ? 'si_LK' : 'en_LK',
      publishedTime: article.publishedAt ?? undefined,
      modifiedTime: article.updatedAt,
      tags: article.tags,
    },
  };
}

export default async function BlogArticlePage({ params }: { params: Params }) {
  const { locale: raw, slug } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;

  const result = await fetchArticle(slug);
  if (!result) notFound();
  const { article, related } = result;

  const url = absoluteUrl(`/${article.locale}/blog/${article.slug}`);
  const date = formatArticleDate(locale, article.publishedAt);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.seoDescription || article.excerpt,
    image: article.coverImageUrl
      ? [absoluteUrl(article.coverImageUrl)]
      : undefined,
    datePublished: article.publishedAt ?? undefined,
    dateModified: article.updatedAt,
    inLanguage: article.locale === 'si' ? 'si-LK' : 'en-LK',
    keywords: article.tags.length ? article.tags.join(', ') : undefined,
    mainEntityOfPage: url,
    author: { '@type': 'Organization', name: 'ThrottleLK' },
    publisher: {
      '@type': 'Organization',
      name: 'ThrottleLK',
      url: absoluteUrl('/'),
    },
  };

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl overflow-x-hidden px-4 py-8 sm:px-6 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <BreadcrumbLabels labels={{ [article.slug]: article.title }} />
      <ArticleViewTracker slug={article.slug} />

      <article className="mx-auto max-w-3xl">
        <p className="text-sm">
          <Link
            href={`/${locale}/blog`}
            className="text-muted hover:text-accent"
          >
            ← {t(locale, 'blogBackToBlog')}
          </Link>
        </p>

        <header className="mt-4">
          {article.category ? (
            <Link
              href={`/${locale}/blog?category=${encodeURIComponent(article.category.slug)}`}
              className="text-xs font-semibold tracking-[0.14em] text-accent uppercase hover:underline"
            >
              {categoryLabel(locale, article.category)}
            </Link>
          ) : null}
          <h1 className="mt-2 break-words font-[family-name:var(--font-display)] text-3xl leading-tight tracking-wide sm:text-4xl lg:text-5xl">
            {article.title}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
            {date ? (
              <time dateTime={article.publishedAt ?? undefined}>{date}</time>
            ) : null}
            {date ? <span aria-hidden>·</span> : null}
            <span>
              {t(locale, 'blogMinRead').replace(
                '{n}',
                String(article.readingMinutes),
              )}
            </span>
            <span aria-hidden>·</span>
            <span>
              {t(locale, 'blogViews').replace(
                '{n}',
                article.viewCount.toLocaleString(
                  locale === 'si' ? 'si-LK' : 'en-US',
                ),
              )}
            </span>
          </p>
        </header>

        {article.coverImageUrl ? (
          <figure className="mt-8">
            <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-surface">
              <MarketplaceImage
                src={article.coverImageUrl}
                alt={article.coverAlt || article.title}
                sizes="(max-width: 768px) 100vw, 768px"
                priority
                className="h-full w-full object-cover"
              />
            </div>
          </figure>
        ) : null}

        {/* contentHtml is sanitized by the API (sanitize-html allowlist) on every
            save, so it is safe to render as-is. Never pass unsanitized HTML here. */}
        <div
          className="article-content mt-8"
          dangerouslySetInnerHTML={{ __html: article.contentHtml }}
        />

        {article.tags.length > 0 ? (
          <ul
            className="mt-10 flex flex-wrap gap-2 border-t border-black/10 pt-6"
            aria-label={t(locale, 'blogTag')}
          >
            {article.tags.map((tag) => (
              <li key={tag}>
                <Link
                  href={`/${locale}/blog?tag=${encodeURIComponent(tag)}`}
                  className="inline-flex min-h-11 items-center rounded-full bg-surface px-4 text-sm text-muted transition hover:bg-accent hover:text-white"
                >
                  #{tag}
                </Link>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-8 rounded-lg border border-black/10 bg-surface/40 p-4 sm:p-5">
          <ShareButtons locale={locale} url={url} title={article.title} />
        </div>
      </article>

      {related.length > 0 ? (
        <section
          className="mt-14 border-t border-black/10 pt-10"
          aria-labelledby="related-articles"
        >
          <h2
            id="related-articles"
            className="font-[family-name:var(--font-display)] text-2xl tracking-wide sm:text-3xl"
          >
            {t(locale, 'blogRelated')}
          </h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {related.map((item) => (
              <ArticleCard key={item.id} locale={locale} article={item} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
