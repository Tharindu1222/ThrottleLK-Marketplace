import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { categoryLabel, formatArticleDate, shareUrls } from './articles';

describe('formatArticleDate', () => {
  it('formats an ISO date for English', () => {
    assert.equal(
      formatArticleDate('en', '2026-12-02T10:00:00.000Z'),
      '2 December 2026',
    );
  });

  it('returns empty string for null or invalid input', () => {
    assert.equal(formatArticleDate('en', null), '');
    assert.equal(formatArticleDate('si', 'not-a-date'), '');
  });

  it('formats Sinhala without throwing', () => {
    assert.ok(formatArticleDate('si', '2026-12-02T10:00:00.000Z').length > 0);
  });
});

describe('shareUrls', () => {
  const url = 'https://throttlelk.com/en/blog/a b?x=1&y=2';
  const links = shareUrls(url, 'Hello & welcome');

  it('encodes the url and title for each network', () => {
    assert.equal(
      links.whatsapp,
      `https://wa.me/?text=${encodeURIComponent(`Hello & welcome ${url}`)}`,
    );
    assert.equal(
      links.facebook,
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    );
    assert.equal(
      links.x,
      `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent('Hello & welcome')}`,
    );
  });

  it('does not leak raw ampersands from the page url into the query', () => {
    assert.ok(!links.facebook.split('u=')[1].includes('&'));
  });
});

describe('categoryLabel', () => {
  it('picks the locale name and falls back to English', () => {
    assert.equal(
      categoryLabel('si', { nameEn: 'News', nameSi: 'පුවත්' }),
      'පුවත්',
    );
    assert.equal(categoryLabel('si', { nameEn: 'News', nameSi: '' }), 'News');
    assert.equal(
      categoryLabel('en', { nameEn: 'News', nameSi: 'පුවත්' }),
      'News',
    );
  });
});
