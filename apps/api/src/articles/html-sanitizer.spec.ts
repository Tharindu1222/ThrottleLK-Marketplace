import { articleHtmlToText, sanitizeArticleHtml } from './html-sanitizer';

const R2 = 'https://pub-abc123.r2.dev';
const opts = { imageBaseUrl: R2 };

describe('sanitizeArticleHtml', () => {
  it('keeps allowed formatting tags', () => {
    const html =
      '<h2>Title</h2><p>Hello <strong>bold</strong> <em>it</em> <u>u</u> <s>s</s></p>' +
      '<ul><li>a</li></ul><ol><li>b</li></ol><blockquote>q</blockquote><hr>' +
      '<h3>h3</h3><h4>h4</h4><p>line<br>break</p><mark>m</mark>';
    const out = sanitizeArticleHtml(html, opts);
    expect(out).toContain('<h2>Title</h2>');
    expect(out).toContain('<strong>bold</strong>');
    expect(out).toContain('<u>u</u>');
    expect(out).toContain('<ul><li>a</li></ul>');
    expect(out).toContain('<blockquote>q</blockquote>');
    expect(out).toContain('<mark>m</mark>');
    expect(out).toContain('<br />');
  });

  it('removes script, style and iframe elements with their content', () => {
    const out = sanitizeArticleHtml(
      '<p>ok</p><script>alert(1)</script><style>p{color:red}</style><iframe src="https://x.test"></iframe>',
      opts,
    );
    expect(out).toBe('<p>ok</p>');
  });

  it('strips event handlers and unknown attributes', () => {
    const out = sanitizeArticleHtml(
      '<p onclick="x()" class="a" id="b">hi</p><img src="/a.webp" onerror="x()" alt="a">',
      opts,
    );
    expect(out).not.toMatch(/onclick|onerror|class=|id=/i);
    expect(out).toContain('<p>hi</p>');
  });

  it('strips javascript:, data: and vbscript: links', () => {
    const out = sanitizeArticleHtml(
      '<a href="javascript:alert(1)">a</a><a href="JaVaScRiPt:alert(1)">b</a>' +
        '<a href="data:text/html;base64,AAAA">c</a><a href="vbscript:x">d</a>',
      opts,
    );
    expect(out).not.toMatch(/javascript|data:|vbscript/i);
  });

  it('keeps http, https and mailto links and forces rel', () => {
    const out = sanitizeArticleHtml(
      '<a href="https://example.com" target="_blank" rel="opener">x</a>' +
        '<a href="mailto:a@b.com">m</a><a href="http://example.com">h</a>',
      opts,
    );
    expect(out).toContain('href="https://example.com"');
    expect(out).toContain('href="mailto:a@b.com"');
    expect(out).toContain('href="http://example.com"');
    expect(out).not.toContain('opener"');
    const anchors = out.match(/<a [^>]*>/g) ?? [];
    expect(anchors).toHaveLength(3);
    for (const a of anchors) {
      expect(a).toContain('rel="noopener noreferrer nofollow"');
    }
  });

  it('keeps allowed style properties (hex, rgb, text-align)', () => {
    const out = sanitizeArticleHtml(
      '<p style="color:#ff0000;text-align:center">a</p>' +
        '<span style="background-color: rgb(10, 20, 30)">b</span>' +
        '<h2 style="text-align:justify">c</h2>',
      opts,
    );
    expect(out).toContain('color:#ff0000');
    expect(out).toContain('text-align:center');
    expect(out).toContain('background-color:rgb(10, 20, 30)');
    expect(out).toContain('text-align:justify');
  });

  it('removes disallowed style properties and unsafe values', () => {
    const out = sanitizeArticleHtml(
      '<p style="position:fixed;color:red;background-image:url(javascript:x);text-align:center">a</p>' +
        '<span style="color:expression(alert(1))">b</span>' +
        '<span style="background-color:url(x)">c</span>' +
        '<p style="text-align:start">d</p>',
      opts,
    );
    expect(out).not.toMatch(/position|background-image|expression|url\(|start/);
    expect(out).toContain('text-align:center');
  });

  it('round-trips TipTap text colour, highlight, alignment and images', () => {
    const tiptap =
      '<h2 style="text-align: center">Heading</h2>' +
      '<p style="text-align: right"><span style="color: #958DF1">purple</span> ' +
      '<span style="color: rgb(149, 141, 241)">rgb</span> ' +
      '<mark data-color="#FAF594" style="background-color: #FAF594; color: inherit">hl</mark></p>' +
      `<img src="${R2}/articles/x.webp" alt="Bike on road">`;
    const out = sanitizeArticleHtml(tiptap, opts);
    expect(out).toBe(
      '<h2 style="text-align:center">Heading</h2>' +
        '<p style="text-align:right"><span style="color:#958DF1">purple</span> ' +
        '<span style="color:rgb(149, 141, 241)">rgb</span> ' +
        '<mark style="background-color:#FAF594;color:inherit">hl</mark></p>' +
        `<img src="${R2}/articles/x.webp" alt="Bike on road" />`,
    );
    expect(sanitizeArticleHtml(out, opts)).toBe(out);
  });

  it('allows color: inherit only on mark', () => {
    const out = sanitizeArticleHtml(
      '<span style="color: inherit">a</span><p style="color: inherit">b</p>' +
        '<mark style="background-color: inherit; color: inherit">c</mark>',
      opts,
    );
    expect(out).toBe('<span>a</span><p>b</p><mark style="color:inherit">c</mark>');
  });

  it('drops style on tags that do not allow it', () => {
    const out = sanitizeArticleHtml('<strong style="color:#fff">x</strong>', opts);
    expect(out).toBe('<strong>x</strong>');
  });

  it('keeps images from the R2 public host and relative paths', () => {
    const out = sanitizeArticleHtml(
      `<img src="${R2}/articles/a.webp" alt="A" width="640" height="480">` +
        '<img src="/uploads/b.webp" alt="B">',
      opts,
    );
    expect(out).toContain(`src="${R2}/articles/a.webp"`);
    expect(out).toContain('alt="A"');
    expect(out).toContain('width="640"');
    expect(out).toContain('src="/uploads/b.webp"');
  });

  it('removes images from foreign hosts, data URIs and protocol-relative URLs', () => {
    const out = sanitizeArticleHtml(
      '<p>x</p><img src="https://evil.test/a.png" alt="e">' +
        '<img src="data:image/png;base64,AAAA">' +
        '<img src="//evil.test/a.png">' +
        `<img src="${R2}.evil.test/a.png">` +
        '<img src="javascript:alert(1)">' +
        '<img alt="no src">',
      opts,
    );
    expect(out).toBe('<p>x</p>');
  });

  it('only allows relative images when no image base URL is configured', () => {
    const out = sanitizeArticleHtml(
      `<img src="${R2}/a.webp"><img src="/a.webp">`,
      {},
    );
    expect(out).toBe('<img src="/a.webp" />');
  });

  it('keeps figure and figcaption', () => {
    const out = sanitizeArticleHtml(
      '<figure><img src="/a.webp" alt="a"><figcaption>cap</figcaption></figure>',
      opts,
    );
    expect(out).toContain('<figcaption>cap</figcaption>');
    expect(out).toContain('<figure>');
  });

  it('strips unknown tags but keeps their text', () => {
    const out = sanitizeArticleHtml('<div><font color="red">hi</font></div>', opts);
    expect(out).toBe('hi');
  });

  it('returns an empty string for empty input', () => {
    expect(sanitizeArticleHtml('', opts)).toBe('');
  });
});

describe('articleHtmlToText', () => {
  it('strips tags and decodes common entities', () => {
    expect(articleHtmlToText('<p>Hello&nbsp;<b>world</b> &amp; co</p><p>two</p>')).toBe(
      'Hello world & co two',
    );
  });
});
