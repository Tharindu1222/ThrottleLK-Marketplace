import Link from 'next/link';
import type { ArticleListItem } from '@throttlelk/types';
import { MarketplaceImage } from '@/components/marketplace-image';
import { categoryLabel, formatArticleDate } from '@/lib/articles';
import { t, type Locale } from '@/lib/i18n';

export function ArticleMeta({
  locale,
  article,
  className = '',
}: {
  locale: Locale;
  article: ArticleListItem;
  className?: string;
}) {
  const date = formatArticleDate(locale, article.publishedAt);
  return (
    <p
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted ${className}`}
    >
      {date ? <time dateTime={article.publishedAt ?? undefined}>{date}</time> : null}
      {date ? <span aria-hidden>·</span> : null}
      <span>
        {t(locale, 'blogMinRead').replace('{n}', String(article.readingMinutes))}
      </span>
    </p>
  );
}

export function ArticleCard({
  locale,
  article,
  featured = false,
  priority = false,
}: {
  locale: Locale;
  article: ArticleListItem;
  featured?: boolean;
  priority?: boolean;
}) {
  const href = `/${locale}/blog/${article.slug}`;

  return (
    <article
      className={`group flex min-w-0 overflow-hidden rounded-lg border border-black/10 bg-background transition hover:border-accent/40 hover:shadow-lg hover:shadow-black/5 ${
        featured ? 'flex-col lg:flex-row' : 'flex-col'
      }`}
    >
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden
        className={`relative block shrink-0 overflow-hidden bg-surface ${
          featured
            ? 'aspect-[16/9] lg:aspect-auto lg:min-h-[22rem] lg:w-3/5'
            : 'aspect-[16/9]'
        }`}
      >
        <MarketplaceImage
          src={article.coverImageUrl}
          alt=""
          sizes={
            featured
              ? '(max-width: 1024px) 100vw, 60vw'
              : '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
          }
          priority={priority}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          fallbackClassName="object-contain p-10 opacity-40"
        />
      </Link>
      <div
        className={`flex min-w-0 flex-1 flex-col p-5 ${
          featured ? 'justify-center sm:p-8 lg:w-2/5' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {featured ? (
            <span className="rounded-sm bg-accent px-2 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-white uppercase">
              {t(locale, 'blogFeatured')}
            </span>
          ) : null}
          {article.category ? (
            <Link
              href={`/${locale}/blog?category=${encodeURIComponent(article.category.slug)}`}
              className="text-[11px] font-semibold tracking-[0.14em] text-accent uppercase hover:underline"
            >
              {categoryLabel(locale, article.category)}
            </Link>
          ) : null}
        </div>
        <h2
          className={`mt-2 break-words font-[family-name:var(--font-display)] tracking-wide ${
            featured ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl'
          }`}
        >
          <Link href={href} className="hover:text-accent">
            {article.title}
          </Link>
        </h2>
        {article.excerpt ? (
          <p
            className={`mt-3 text-sm leading-relaxed break-words text-muted ${
              featured ? 'line-clamp-4 sm:text-base' : 'line-clamp-3'
            }`}
          >
            {article.excerpt}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
          <ArticleMeta locale={locale} article={article} />
          <Link
            href={href}
            className="text-sm font-semibold text-accent hover:underline"
          >
            {t(locale, 'blogReadMore')} →
          </Link>
        </div>
      </div>
    </article>
  );
}
