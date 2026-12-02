import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  articleCategoryInputSchema,
  articleInputSchema,
  articleListQuerySchema,
  articleUpdateSchema,
} from './index';

const validInput = {
  title: 'Choosing your first motorcycle',
  contentHtml: '<p>Hello</p>',
};

describe('articleInputSchema', () => {
  it('accepts a minimal article and applies defaults', () => {
    const parsed = articleInputSchema.parse(validInput);
    assert.equal(parsed.locale, 'en');
    assert.equal(parsed.status, 'draft');
    assert.deepEqual(parsed.tags, []);
    assert.equal(parsed.excerpt, '');
  });

  it('accepts a fully populated article', () => {
    const parsed = articleInputSchema.parse({
      ...validInput,
      slug: 'first-motorcycle-2026',
      excerpt: 'Short summary',
      coverImageUrl: 'https://cdn.example.com/a.webp',
      coverAlt: 'A bike',
      locale: 'si',
      categoryId: '11111111-1111-4111-8111-111111111111',
      tags: ['  tips ', 'beginner'],
      status: 'published',
      publishedAt: '2026-12-02T10:00:00.000Z',
      seoTitle: 'SEO title',
      seoDescription: 'SEO description',
    });
    assert.deepEqual(parsed.tags, ['tips', 'beginner']);
    assert.equal(parsed.locale, 'si');
    assert.equal(parsed.status, 'published');
  });

  it('enforces title length 3-200', () => {
    assert.throws(() => articleInputSchema.parse({ ...validInput, title: 'ab' }));
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, title: 'a'.repeat(201) }),
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({ ...validInput, title: 'a'.repeat(200) }),
    );
  });

  it('enforces excerpt max 400', () => {
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, excerpt: 'a'.repeat(401) }),
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({ ...validInput, excerpt: 'a'.repeat(400) }),
    );
  });

  it('enforces contentHtml 1-200000', () => {
    assert.throws(() => articleInputSchema.parse({ ...validInput, contentHtml: '' }));
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, contentHtml: 'a'.repeat(200001) }),
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({ ...validInput, contentHtml: 'a'.repeat(200000) }),
    );
  });

  it('enforces tag limits', () => {
    assert.throws(() =>
      articleInputSchema.parse({
        ...validInput,
        tags: Array.from({ length: 11 }, (_, i) => `t${i}`),
      }),
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({
        ...validInput,
        tags: Array.from({ length: 10 }, (_, i) => `t${i}`),
      }),
    );
    assert.throws(() => articleInputSchema.parse({ ...validInput, tags: ['   '] }));
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, tags: ['a'.repeat(31)] }),
    );
  });

  it('only allows draft or published status (not scheduled)', () => {
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, status: 'scheduled' }),
    );
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, status: 'archived' }),
    );
  });

  it('accepts null or ISO datetime publishedAt and rejects junk', () => {
    assert.equal(
      articleInputSchema.parse({ ...validInput, publishedAt: null }).publishedAt,
      null,
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({
        ...validInput,
        publishedAt: '2030-01-01T00:00:00Z',
      }),
    );
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, publishedAt: 'tomorrow' }),
    );
  });

  it('validates slug as lowercase kebab', () => {
    assert.doesNotThrow(() =>
      articleInputSchema.parse({ ...validInput, slug: 'my-article-2' }),
    );
    for (const slug of ['My-Article', 'has space', '-lead', 'trail-', 'a--b', '']) {
      assert.throws(
        () => articleInputSchema.parse({ ...validInput, slug }),
        `slug ${JSON.stringify(slug)} should be rejected`,
      );
    }
  });

  it('enforces SEO field limits', () => {
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, seoTitle: 'a'.repeat(71) }),
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({ ...validInput, seoTitle: 'a'.repeat(70) }),
    );
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, seoDescription: 'a'.repeat(201) }),
    );
    assert.doesNotThrow(() =>
      articleInputSchema.parse({ ...validInput, seoDescription: 'a'.repeat(200) }),
    );
  });

  it('validates coverImageUrl as nullable http(s) url', () => {
    assert.equal(
      articleInputSchema.parse({ ...validInput, coverImageUrl: null }).coverImageUrl,
      null,
    );
    assert.throws(() =>
      articleInputSchema.parse({ ...validInput, coverImageUrl: 'not a url' }),
    );
    assert.throws(() =>
      articleInputSchema.parse({
        ...validInput,
        coverImageUrl: 'javascript:alert(1)',
      }),
    );
  });

  it('rejects unsupported locale', () => {
    assert.throws(() => articleInputSchema.parse({ ...validInput, locale: 'fr' }));
  });
});

describe('articleUpdateSchema', () => {
  it('accepts an empty patch without injecting defaults', () => {
    assert.deepEqual(articleUpdateSchema.parse({}), {});
  });

  it('accepts a partial patch', () => {
    const parsed = articleUpdateSchema.parse({ status: 'published' });
    assert.deepEqual(parsed, { status: 'published' });
  });

  it('still validates provided fields', () => {
    assert.throws(() => articleUpdateSchema.parse({ title: 'ab' }));
    assert.throws(() => articleUpdateSchema.parse({ tags: ['a'.repeat(31)] }));
  });
});

describe('articleCategoryInputSchema', () => {
  it('accepts names with optional slug', () => {
    const parsed = articleCategoryInputSchema.parse({
      nameEn: 'Guides',
      nameSi: 'මාර්ගෝපදේශ',
    });
    assert.equal(parsed.slug, undefined);
    assert.equal(
      articleCategoryInputSchema.parse({
        slug: 'guides',
        nameEn: 'Guides',
        nameSi: 'x',
      }).slug,
      'guides',
    );
  });

  it('requires both names and a valid slug', () => {
    assert.throws(() => articleCategoryInputSchema.parse({ nameEn: 'Guides' }));
    assert.throws(() => articleCategoryInputSchema.parse({ nameSi: 'x' }));
    assert.throws(() =>
      articleCategoryInputSchema.parse({
        slug: 'Bad Slug',
        nameEn: 'a',
        nameSi: 'b',
      }),
    );
  });
});

describe('articleListQuerySchema', () => {
  it('accepts an empty query', () => {
    const parsed = articleListQuerySchema.parse({});
    assert.equal(parsed.locale, undefined);
  });

  it('coerces page and limit from strings', () => {
    const parsed = articleListQuerySchema.parse({
      locale: 'si',
      category: 'guides',
      tag: 'tips',
      q: 'bike',
      page: '2',
      limit: '12',
    });
    assert.equal(parsed.page, 2);
    assert.equal(parsed.limit, 12);
    assert.equal(parsed.locale, 'si');
    assert.equal(parsed.category, 'guides');
    assert.equal(parsed.tag, 'tips');
    assert.equal(parsed.q, 'bike');
  });

  it('rejects invalid locale and non-positive paging', () => {
    assert.throws(() => articleListQuerySchema.parse({ locale: 'fr' }));
    assert.throws(() => articleListQuerySchema.parse({ page: '0' }));
    assert.throws(() => articleListQuerySchema.parse({ limit: '-1' }));
    assert.throws(() => articleListQuerySchema.parse({ limit: '1000' }));
  });
});
