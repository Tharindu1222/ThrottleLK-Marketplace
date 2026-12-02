import sanitizeHtml from 'sanitize-html';

export type SanitizeArticleOptions = {
  /** Public base URL of the image bucket (R2_PUBLIC_URL). Images must start with it or be relative. */
  imageBaseUrl?: string | null;
};

const ALLOWED_TAGS = [
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'a',
  'ul',
  'ol',
  'li',
  'blockquote',
  'hr',
  'img',
  'span',
  'mark',
  'figure',
  'figcaption',
];

const STYLE_TAGS = ['p', 'h2', 'h3', 'h4', 'span', 'mark', 'li', 'blockquote'];

const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB_COLOR =
  /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:0|1|0?\.\d+|1\.0+|\d{1,3}%)\s*)?\)$/i;
const TEXT_ALIGN = /^(?:left|center|right|justify)$/i;
const INHERIT = /^inherit$/i;

const COLOR_PATTERNS = [HEX_COLOR, RGB_COLOR];

function normalizeBase(base?: string | null): string | null {
  const trimmed = base?.trim().replace(/\/+$/, '');
  return trimmed ? trimmed : null;
}

/** Same host rule as inline images: relative path or under R2_PUBLIC_URL. */
export function isAllowedArticleImageUrl(src: string, imageBaseUrl?: string | null): boolean {
  return isAllowedImageSrc(src, normalizeBase(imageBaseUrl));
}

function isAllowedImageSrc(src: string | undefined, base: string | null): boolean {
  if (!src) return false;
  const value = src.trim();
  if (!value) return false;
  if (/[\u0000-\u001f\s]/.test(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//') && !value.includes('\\');
  if (!base) return false;
  return value.startsWith(`${base}/`);
}

function dimension(value: string | undefined): string | undefined {
  return value && /^\d{1,4}$/.test(value) ? value : undefined;
}

/**
 * Sanitizes admin-authored article HTML against a strict allowlist.
 * Safe to run repeatedly (idempotent for already-sanitized input).
 */
export function sanitizeArticleHtml(
  html: string,
  options: SanitizeArticleOptions = {},
): string {
  if (!html) return '';
  const base = normalizeBase(options.imageBaseUrl);

  const allowedAttributes: Record<string, string[]> = {
    a: ['href', 'target', 'rel'],
    img: ['src', 'alt', 'width', 'height'],
  };
  for (const tag of STYLE_TAGS) {
    allowedAttributes[tag] = [...(allowedAttributes[tag] ?? []), 'style'];
  }

  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes,
    allowedStyles: {
      '*': {
        color: COLOR_PATTERNS,
        'background-color': COLOR_PATTERNS,
        'text-align': [TEXT_ALIGN],
      },
      // TipTap multicolor highlight emits `color: inherit` so marks keep the text colour.
      mark: { color: [INHERIT] },
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href', 'src'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (tagName, attribs) => {
        const next: Record<string, string> = { ...attribs };
        next.rel = 'noopener noreferrer nofollow';
        if (next.target && next.target !== '_blank') delete next.target;
        return { tagName, attribs: next };
      },
      img: (tagName, attribs) => {
        const next: Record<string, string> = {};
        if (isAllowedImageSrc(attribs.src, base)) next.src = attribs.src!.trim();
        if (attribs.alt !== undefined) next.alt = attribs.alt;
        const width = dimension(attribs.width);
        const height = dimension(attribs.height);
        if (width) next.width = width;
        if (height) next.height = height;
        return { tagName, attribs: next };
      },
    },
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src,
  }).trim();
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

/** Plain text of (sanitized) article HTML, for word counts and search. */
export function articleHtmlToText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity] ?? entity)
    .replace(/\s+/g, ' ')
    .trim();
}
