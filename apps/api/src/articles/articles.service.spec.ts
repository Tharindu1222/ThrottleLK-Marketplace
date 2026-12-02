import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { ArticleCategory } from './article-category.entity';
import { Article } from './article.entity';
import {
  ArticlesService,
  computeReadingMinutes,
  isArticleVisible,
  resolveArticleStatus,
  slugCandidate,
} from './articles.service';

const NOW = new Date('2026-12-02T10:00:00.000Z');
const PAST = new Date('2026-12-01T10:00:00.000Z');
const FUTURE = new Date('2026-12-10T10:00:00.000Z');
const R2 = 'https://pub-abc123.r2.dev';

function article(overrides: Partial<Article> = {}): Article {
  return {
    id: 'a1',
    slug: 'hello',
    title: 'Hello',
    excerpt: 'ex',
    contentHtml: '<p>x</p>',
    coverImageUrl: null,
    coverAlt: null,
    locale: 'en',
    categoryId: null,
    category: null,
    status: 'published',
    publishedAt: PAST,
    authorId: null,
    seoTitle: null,
    seoDescription: null,
    viewCount: 0,
    tags: [],
    readingMinutes: 1,
    createdAt: PAST,
    updatedAt: PAST,
    ...overrides,
  } as Article;
}

const category: ArticleCategory = {
  id: 'c1',
  slug: 'news',
  nameEn: 'News',
  nameSi: 'News-si',
  createdAt: PAST,
} as ArticleCategory;

function qbMock(result: { rows?: Article[]; total?: number }) {
  const calls = { where: [] as string[], params: [] as Record<string, unknown>[], take: 0 };
  const qb: Record<string, jest.Mock> = {};
  const chain = () => qb;
  for (const name of [
    'leftJoinAndSelect',
    'orderBy',
    'addOrderBy',
    'skip',
  ]) {
    qb[name] = jest.fn(chain);
  }
  qb.where = jest.fn((sql: string, params?: Record<string, unknown>) => {
    calls.where.push(sql);
    if (params) calls.params.push(params);
    return qb;
  });
  qb.andWhere = qb.where;
  qb.take = jest.fn(chain);
  qb.limit = jest.fn((n: number) => {
    calls.take = n;
    return qb;
  });
  qb.getManyAndCount = jest.fn(async () => [result.rows ?? [], result.total ?? 0]);
  qb.getMany = jest.fn(async () => result.rows ?? []);
  return { qb, calls };
}

function build(options: {
  existingSlugs?: string[];
  rows?: Article[];
  bySlug?: Article | null;
  byId?: Article | null;
  categoryRow?: ArticleCategory | null;
  related?: Article[];
} = {}) {
  const existing = new Set(options.existingSlugs ?? []);
  const saved: Article[] = [];
  const relatedQb = qbMock({ rows: options.related ?? [] });
  const articles = {
    findOne: jest.fn(async (args: { where: { slug?: string; id?: string } }) => {
      if (args.where.slug !== undefined) {
        if (options.bySlug !== undefined && options.bySlug) {
          return options.bySlug.slug === args.where.slug ? options.bySlug : null;
        }
        return existing.has(args.where.slug) ? article({ id: 'other', slug: args.where.slug }) : null;
      }
      if (args.where.id !== undefined) return options.byId ?? null;
      return null;
    }),
    create: jest.fn((data: Partial<Article>) => article({ id: undefined as never, ...data })),
    save: jest.fn(async (row: Article) => {
      const out = { ...row, id: row.id ?? 'new-id', createdAt: NOW, updatedAt: NOW };
      saved.push(out as Article);
      return out as Article;
    }),
    increment: jest.fn(async () => undefined),
    delete: jest.fn(async () => ({ affected: 1 })),
    createQueryBuilder: jest.fn(() => relatedQb.qb),
  };
  const categories = {
    findOne: jest.fn(async () =>
      options.categoryRow === undefined ? category : options.categoryRow,
    ),
  };
  const config = { get: (key: string) => (key === 'R2_PUBLIC_URL' ? R2 : undefined) };
  const service = new ArticlesService(
    articles as unknown as Repository<Article>,
    categories as unknown as Repository<ArticleCategory>,
    config as unknown as ConfigService,
  );
  return { service, articles, categories, saved, relatedQb };
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
});
afterEach(() => {
  jest.useRealTimers();
});

describe('computeReadingMinutes', () => {
  it('is at least 1 minute', () => {
    expect(computeReadingMinutes('')).toBe(1);
    expect(computeReadingMinutes('<p>short</p>')).toBe(1);
  });
  it('uses 200 words per minute, rounded up', () => {
    const words = (n: number) => `<p>${Array.from({ length: n }, () => 'w').join(' ')}</p>`;
    expect(computeReadingMinutes(words(200))).toBe(1);
    expect(computeReadingMinutes(words(201))).toBe(2);
    expect(computeReadingMinutes(words(1000))).toBe(5);
  });
  it('ignores markup', () => {
    expect(computeReadingMinutes(`<p style="color:#fff">${'a '.repeat(10)}</p>`)).toBe(1);
  });
});

describe('visibility rule', () => {
  it('is visible only when published and published_at <= now', () => {
    expect(isArticleVisible({ status: 'published', publishedAt: PAST }, NOW)).toBe(true);
    expect(isArticleVisible({ status: 'published', publishedAt: NOW }, NOW)).toBe(true);
    expect(isArticleVisible({ status: 'published', publishedAt: FUTURE }, NOW)).toBe(false);
    expect(isArticleVisible({ status: 'published', publishedAt: null }, NOW)).toBe(false);
    expect(isArticleVisible({ status: 'draft', publishedAt: PAST }, NOW)).toBe(false);
  });

  it('derives scheduled from a future published_at', () => {
    expect(resolveArticleStatus({ status: 'published', publishedAt: FUTURE }, NOW)).toBe('scheduled');
    expect(resolveArticleStatus({ status: 'published', publishedAt: PAST }, NOW)).toBe('published');
    expect(resolveArticleStatus({ status: 'draft', publishedAt: null }, NOW)).toBe('draft');
  });
});

describe('slugCandidate', () => {
  it('returns the base for the first attempt and suffixes later ones', () => {
    expect(slugCandidate('my-post', 0)).toBe('my-post');
    expect(slugCandidate('my-post', 1)).toBe('my-post-2');
    expect(slugCandidate('my-post', 2)).toBe('my-post-3');
  });
  it('keeps the whole slug within 200 characters', () => {
    expect(slugCandidate('a'.repeat(250), 3).length).toBeLessThanOrEqual(200);
    expect(slugCandidate('a'.repeat(250), 3).endsWith('-4')).toBe(true);
  });
});

describe('ArticlesService.create', () => {
  const baseInput = {
    title: 'Best Touring Bikes 2026',
    excerpt: 'ex',
    contentHtml: '<p>hello</p>',
    locale: 'en' as const,
    tags: [],
    status: 'draft' as const,
  };

  it('generates a slug from the title', async () => {
    const { service } = build();
    const out = await service.create(baseInput, 'user-1');
    expect(out.slug).toBe('best-touring-bikes-2026');
  });

  it('suffixes the slug when it is already taken', async () => {
    const { service } = build({
      existingSlugs: ['best-touring-bikes-2026', 'best-touring-bikes-2026-2'],
    });
    const out = await service.create(baseInput, 'user-1');
    expect(out.slug).toBe('best-touring-bikes-2026-3');
  });

  it('falls back to a generic slug when the title has no latin characters', async () => {
    const { service } = build();
    const out = await service.create({ ...baseInput, title: 'ශ්‍රී ලංකා' }, 'user-1');
    expect(out.slug).toBe('article');
  });

  it('rejects an explicit slug that is already taken with 409', async () => {
    const { service } = build({ existingSlugs: ['taken'] });
    await expect(
      service.create({ ...baseInput, slug: 'taken' }, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('sanitizes contentHtml before saving', async () => {
    const { service, saved } = build();
    await service.create(
      {
        ...baseInput,
        contentHtml: '<p onclick="x()">hi</p><script>alert(1)</script><img src="https://evil.test/a.png">',
      },
      'user-1',
    );
    expect(saved[0].contentHtml).toBe('<p>hi</p>');
  });

  it('computes reading minutes from the content', async () => {
    const { service, saved } = build();
    const long = `<p>${'word '.repeat(450)}</p>`;
    await service.create({ ...baseInput, contentHtml: long }, 'user-1');
    expect(saved[0].readingMinutes).toBe(3);
  });

  it('stores drafts without a publish date', async () => {
    const { service, saved } = build();
    const out = await service.create(
      { ...baseInput, publishedAt: PAST.toISOString() },
      'user-1',
    );
    expect(saved[0].status).toBe('draft');
    expect(saved[0].publishedAt).toBeNull();
    expect(out.status).toBe('draft');
    expect(out.publishedAt).toBeNull();
  });

  it('publishes now when no date is given', async () => {
    const { service, saved } = build();
    const out = await service.create({ ...baseInput, status: 'published' }, 'user-1');
    expect(saved[0].publishedAt?.toISOString()).toBe(NOW.toISOString());
    expect(out.status).toBe('published');
  });

  it('treats a future publish date as scheduled', async () => {
    const { service } = build();
    const out = await service.create(
      { ...baseInput, status: 'published', publishedAt: FUTURE.toISOString() },
      'user-1',
    );
    expect(out.status).toBe('scheduled');
    expect(out.publishedAt).toBe(FUTURE.toISOString());
  });

  it('lowercases and de-duplicates tags', async () => {
    const { service, saved } = build();
    await service.create({ ...baseInput, tags: ['Touring', 'touring', ' Gear '] }, 'user-1');
    expect(saved[0].tags).toEqual(['touring', 'gear']);
  });

  it('accepts cover images from the R2 host and rejects foreign hosts', async () => {
    const { service, saved } = build();
    await service.create({ ...baseInput, coverImageUrl: `${R2}/articles/c.webp` }, 'user-1');
    expect(saved[0].coverImageUrl).toBe(`${R2}/articles/c.webp`);
    await expect(
      service.create({ ...baseInput, coverImageUrl: 'https://evil.test/c.png' }, 'user-1'),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('rejects an unknown category', async () => {
    const { service } = build({ categoryRow: null });
    await expect(
      service.create({ ...baseInput, categoryId: '11111111-1111-4111-8111-111111111111' }, 'user-1'),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('ArticlesService.update', () => {
  it('keeps the existing slug when only the title changes', async () => {
    const { service, saved } = build({ byId: article({ id: 'a1', slug: 'old-slug' }) });
    await service.update('a1', { title: 'A brand new title' });
    expect(saved[0].slug).toBe('old-slug');
    expect(saved[0].title).toBe('A brand new title');
  });

  it('re-sanitizes contentHtml on update', async () => {
    const { service, saved } = build({ byId: article({ id: 'a1' }) });
    await service.update('a1', { contentHtml: '<p>ok</p><script>x</script>' });
    expect(saved[0].contentHtml).toBe('<p>ok</p>');
  });

  it('keeps the original publish date when re-saving a published article', async () => {
    const { service, saved } = build({
      byId: article({ id: 'a1', status: 'published', publishedAt: PAST }),
    });
    await service.update('a1', { status: 'published', title: 'Changed title' });
    expect(saved[0].publishedAt?.toISOString()).toBe(PAST.toISOString());
  });

  it('publishes a scheduled article now when publishedAt is null', async () => {
    const { service, saved } = build({
      byId: article({ id: 'a1', status: 'published', publishedAt: FUTURE }),
    });
    const out = await service.update('a1', { status: 'published', publishedAt: null });
    expect(saved[0].publishedAt?.toISOString()).toBe(NOW.toISOString());
    expect(out.status).toBe('published');
  });

  it('rejects a foreign cover image on update', async () => {
    const { service } = build({ byId: article({ id: 'a1' }) });
    await expect(
      service.update('a1', { coverImageUrl: 'https://evil.test/c.png' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('returns 404 for a missing article', async () => {
    const { service } = build({ byId: null });
    await expect(service.update('nope', { title: 'abc' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a slug owned by another article with 409', async () => {
    const { service } = build({
      byId: article({ id: 'a1', slug: 'mine' }),
      existingSlugs: ['taken'],
    });
    await expect(service.update('a1', { slug: 'taken' })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('ArticlesService.recordView', () => {
  it('increments views for a visible article', async () => {
    const { service, articles } = build({ bySlug: article({ id: 'a1', slug: 'hello' }) });
    await expect(service.recordView('hello')).resolves.toEqual({ recorded: true });
    expect(articles.increment).toHaveBeenCalledWith({ id: 'a1' }, 'viewCount', 1);
  });

  it('ignores drafts, scheduled and unknown articles', async () => {
    for (const bySlug of [
      article({ slug: 'x', status: 'draft', publishedAt: null }),
      article({ slug: 'x', status: 'published', publishedAt: FUTURE }),
      null,
    ]) {
      const { service, articles } = build({ bySlug });
      await expect(service.recordView('x')).resolves.toEqual({ recorded: false });
      expect(articles.increment).not.toHaveBeenCalled();
    }
  });

  it('does not throw when the counter update fails', async () => {
    const { service, articles } = build({ bySlug: article({ slug: 'hello' }) });
    articles.increment.mockRejectedValueOnce(new Error('db down'));
    await expect(service.recordView('hello')).resolves.toEqual({ recorded: false });
  });
});

describe('ArticlesService.getPublicBySlug', () => {
  it('returns a visible article and related items without counting a view', async () => {
    const row = article({ id: 'a1', slug: 'hello', category, categoryId: 'c1' });
    const { service, articles } = build({
      bySlug: row,
      related: [article({ id: 'r1', slug: 'rel' })],
    });
    const out = await service.getPublicBySlug('hello');
    expect(out.article.slug).toBe('hello');
    expect(out.article.contentHtml).toBe('<p>x</p>');
    expect(out.related.map((r) => r.slug)).toEqual(['rel']);
    expect(articles.increment).not.toHaveBeenCalled();
  });

  it('404s for drafts', async () => {
    const { service } = build({
      bySlug: article({ slug: 'd', status: 'draft', publishedAt: null }),
    });
    await expect(service.getPublicBySlug('d')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s for scheduled (future) articles', async () => {
    const { service } = build({
      bySlug: article({ slug: 's', status: 'published', publishedAt: FUTURE }),
    });
    await expect(service.getPublicBySlug('s')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('404s for unknown slugs', async () => {
    const { service } = build({ bySlug: null });
    await expect(service.getPublicBySlug('missing')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('finds related by same category or shared tags, same locale, excluding self, max 3', async () => {
    const row = article({
      id: 'a1',
      slug: 'hello',
      locale: 'si',
      category,
      categoryId: 'c1',
      tags: ['gear', 'touring'],
    });
    const { service, relatedQb } = build({ bySlug: row });
    await service.getPublicBySlug('hello');
    const sql = relatedQb.calls.where.join(' ');
    expect(sql).toContain('a.id != :id');
    expect(sql).toContain('a.locale = :locale');
    expect(sql).toContain("a.status = 'published'");
    expect(sql).toContain('a.published_at <= :now');
    expect(sql).toContain('a.category_id = :categoryId');
    expect(sql).toContain('a.tags &&');
    expect(relatedQb.calls.take).toBe(3);
  });

  it('skips the related query when there is no category and no tags', async () => {
    const { service, articles } = build({ bySlug: article({ slug: 'hello', tags: [] }) });
    const out = await service.getPublicBySlug('hello');
    expect(out.related).toEqual([]);
    expect(articles.createQueryBuilder).not.toHaveBeenCalled();
  });
});

describe('ArticlesService.listPublic', () => {
  it('filters by visibility, locale, category slug, tag and search', async () => {
    const { service, articles, relatedQb } = build();
    relatedQb.qb.getManyAndCount.mockResolvedValueOnce([[article()], 1]);
    const out = await service.listPublic({
      locale: 'si',
      category: 'news',
      tag: 'gear',
      q: '50%_off',
      page: 1,
      limit: 12,
    });
    expect(articles.createQueryBuilder).toHaveBeenCalled();
    const sql = relatedQb.calls.where.join(' ');
    expect(sql).toContain("a.status = 'published'");
    expect(sql).toContain('a.published_at <= :now');
    expect(sql).toContain('a.locale = :locale');
    expect(sql).toContain('c.slug = :category');
    expect(sql).toContain(':tag = ANY(a.tags)');
    expect(sql).toContain('ILIKE');
    const params = Object.assign({}, ...relatedQb.calls.params) as Record<string, unknown>;
    expect(params.q).toBe('%50\\%\\_off%');
    expect(out.items).toHaveLength(1);
    expect(out.meta).toMatchObject({ page: 1, limit: 12, total: 1 });
  });
});
