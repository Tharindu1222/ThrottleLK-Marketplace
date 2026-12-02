import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addTag,
  articleDisplayStatus,
  articleErrorDetails,
  isEmptyArticleHtml,
  isoToLocalInput,
  localInputToIso,
  normalizeTag,
  publishedAtPayload,
} from './article-admin';

const now = new Date('2026-12-02T10:00:00.000Z');

describe('articleDisplayStatus', () => {
  it('keeps drafts as drafts even with a date', () => {
    assert.equal(articleDisplayStatus('draft', null, now), 'draft');
    assert.equal(
      articleDisplayStatus('draft', '2027-01-01T00:00:00.000Z', now),
      'draft',
    );
  });

  it('is published for past or current dates', () => {
    assert.equal(
      articleDisplayStatus('published', '2026-12-01T00:00:00.000Z', now),
      'published',
    );
    assert.equal(
      articleDisplayStatus('published', '2026-12-02T10:00:00.000Z', now),
      'published',
    );
  });

  it('is scheduled for future published dates', () => {
    assert.equal(
      articleDisplayStatus('published', '2026-12-03T00:00:00.000Z', now),
      'scheduled',
    );
    assert.equal(articleDisplayStatus('scheduled', null, now), 'scheduled');
  });
});

describe('datetime-local helpers', () => {
  it('round-trips through the local input format', () => {
    const iso = '2026-12-02T10:30:00.000Z';
    assert.equal(localInputToIso(isoToLocalInput(iso)), iso);
  });

  it('handles empty and invalid values', () => {
    assert.equal(isoToLocalInput(null), '');
    assert.equal(isoToLocalInput('nope'), '');
    assert.equal(localInputToIso(''), null);
    assert.equal(localInputToIso('garbage'), null);
  });
});

describe('isEmptyArticleHtml', () => {
  it('treats empty paragraphs as empty', () => {
    assert.equal(isEmptyArticleHtml('<p></p>'), true);
    assert.equal(isEmptyArticleHtml('<p>&nbsp;</p><p> </p>'), true);
  });

  it('accepts text or images', () => {
    assert.equal(isEmptyArticleHtml('<p>Hello</p>'), false);
    assert.equal(isEmptyArticleHtml('<p></p><img src="/a.webp">'), false);
  });
});

describe('tags', () => {
  it('normalizes and de-duplicates', () => {
    assert.equal(normalizeTag('  Cafe  Racer, '), 'cafe racer');
    assert.deepEqual(addTag(['a'], 'A'), ['a']);
    assert.deepEqual(addTag(['a'], 'b'), ['a', 'b']);
    assert.deepEqual(addTag(['a'], '  '), ['a']);
  });

  it('caps at 10 tags', () => {
    const ten = Array.from({ length: 10 }, (_, i) => `t${i}`);
    assert.deepEqual(addTag(ten, 'extra'), ten);
  });
});

describe('articleErrorDetails', () => {
  it('reads zod flatten field errors', () => {
    const err = Object.assign(new Error('Request validation failed'), {
      body: {
        error: { details: { fieldErrors: { title: ['Too short'], tags: [] } } },
      },
    });
    const out = articleErrorDetails(err, 'fallback');
    assert.equal(out.message, 'Request validation failed');
    assert.deepEqual(out.fields, { title: 'Too short' });
  });

  it('falls back for unknown errors', () => {
    assert.deepEqual(articleErrorDetails('x', 'fallback'), {
      message: 'fallback',
      fields: {},
    });
  });
});

describe('publishedAtPayload', () => {
  const iso = '2027-01-01T00:00:00.000Z';

  it('never sends a date for drafts', () => {
    assert.deepEqual(publishedAtPayload('draft', iso, true), {});
  });

  it('sends the chosen date when publishing', () => {
    assert.deepEqual(publishedAtPayload('publish', iso, true), { publishedAt: iso });
    assert.deepEqual(publishedAtPayload('publish', iso, false), { publishedAt: iso });
  });

  it('sends null for a blank date on an existing article so a scheduled one goes live now', () => {
    assert.deepEqual(publishedAtPayload('publish', null, true), { publishedAt: null });
  });

  it('omits the date for a blank date on a new article (API defaults to now)', () => {
    assert.deepEqual(publishedAtPayload('publish', null, false), {});
  });
});
