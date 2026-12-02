# Articles / Blog Feature — Design

Date: 2026-12-02. Approved by user in chat (TipTap editor, single-locale articles, categories+tags, schedule publish, related articles + share, view count).

## Goal
Admins write rich articles (headings, paragraphs, text colors, highlights, alignment, lists, quotes, links, inline images) in the admin panel, save as draft / publish / schedule. Public visitors read them on a blog (`/[locale]/blog`, `/[locale]/blog/[slug]`).

## Global Constraints
- Monorepo: `apps/api` (NestJS 11, TypeORM, Postgres, Zod via `packages/validation`, `ZodValidationPipe`), `apps/web` (Next.js 15 App Router, React 19, Tailwind v4, no UI lib / no react-query; use `apiGet/apiGetWithMeta/apiSend/apiUpload` from `apps/web/src/lib/api.ts`), `packages/types`, `packages/validation`.
- Follow existing patterns: hero slides (`apps/api/src/hero`, `components/admin/hero-slide-manager.tsx`), listing-packages (`admin-listing-packages.controller.ts`), migrations in `apps/api/src/migrations/` (raw SQL), responses `{ success: true, data, meta? }`.
- Admin endpoints: `@UseGuards(JwtAuthGuard, RolesGuard)`, `@Roles('admin')`, `@RateLimit('admin')`, `AdminAuditInterceptor` (add `article` resource to audit mapping).
- Image upload: reuse multer memoryStorage 5MB, `assertSafeImageFile`, `storePublicMarketplaceImage` (sharp -> webp -> R2). 
- Public GET routes must be registered in `http-cache.policy.ts` `isPublicListPath()` so they cache publicly.
- Content stored as sanitized HTML. NEVER render unsanitized HTML. Sanitize on save (API, `sanitize-html`) AND web renders only the stored sanitized HTML.
- Sanitizer allowlist: tags `h2 h3 h4 p br strong b em i u s a ul ol li blockquote hr img span mark figure figcaption`; attrs: `a[href,target,rel]` (http/https/mailto only; force `rel="noopener noreferrer nofollow"`), `img[src,alt,width,height]` (src must start with `R2_PUBLIC_URL` host or relative `/`), `p/h2/h3/h4/span/mark/li/blockquote[style]` with ONLY `color`, `background-color` (hex or rgb()), `text-align` (left|center|right|justify). All else stripped.
- i18n: no new dictionary needed beyond a few labels; article locale is a field (`en`|`si`), public list filters by current URL locale.
- New deps: api `sanitize-html` (+`@types/sanitize-html`); web `@tiptap/react @tiptap/pm @tiptap/starter-kit @tiptap/extension-text-style @tiptap/extension-color @tiptap/extension-highlight @tiptap/extension-text-align @tiptap/extension-image @tiptap/extension-link @tiptap/extension-underline`.
- Do not touch or revert unrelated uncommitted changes in the working tree. Do not commit unrelated files.

## Data model (migration `AddArticles`)
- `article_categories(id uuid pk, slug varchar unique, name_en varchar, name_si varchar, created_at)`.
- `articles(id uuid pk, slug varchar unique, title varchar, excerpt text, content_html text, cover_image_url varchar null, cover_alt varchar null, locale varchar(2) default 'en', category_id uuid null fk->article_categories on delete set null, status varchar default 'draft' (draft|published|scheduled), published_at timestamptz null, author_id uuid null, seo_title varchar null, seo_description varchar null, view_count int default 0, tags text[] default '{}', reading_minutes int default 1, created_at, updated_at)`. Tags are a simple text[] (YAGNI; no tag table). Index on (status, published_at desc), (locale), (category_id), GIN on tags.
- Visibility rule (public): `status = 'published' AND published_at <= now()` . "scheduled" = published with future `published_at` (no cron needed); admin UI shows "Scheduled" when `published_at > now`.

## API contract
Public (no auth):
- `GET /api/v1/articles?locale=en|si&category=<slug>&tag=<tag>&q=<text>&page=&limit=` -> `{ success, data: ArticleListItem[], meta: PaginationMeta }`
- `GET /api/v1/articles/:slug` -> `{ success, data: { article: ArticleDetail, related: ArticleListItem[] } }` (increments view_count, fire-and-forget; 404 if not visible)
- `GET /api/v1/article-categories?locale=` -> `{ success, data: {id, slug, nameEn, nameSi, count}[] }` (count = visible articles)
Admin (`/api/v1/admin/...`):
- `GET /admin/articles?status=&q=&page=&limit=` -> list with all statuses (+ `viewCount`, `status`, `publishedAt`)
- `GET /admin/articles/:id` -> full `ArticleDetail` (+ `contentHtml`)
- `POST /admin/articles` body `ArticleInput` -> created
- `PATCH /admin/articles/:id` body `Partial<ArticleInput>`
- `DELETE /admin/articles/:id`
- `POST /admin/articles/images` multipart `file` -> `{ url }` (inline/cover images; sharp `photo` variant)
- `GET/POST/PATCH/DELETE /admin/article-categories[/:id]`
Types (camelCase JSON):
```ts
ArticleListItem { id, slug, title, excerpt, coverImageUrl|null, coverAlt|null, locale, category:{id,slug,nameEn,nameSi}|null, tags:string[], publishedAt:string, readingMinutes:number, viewCount:number }
ArticleDetail extends ArticleListItem { contentHtml:string, seoTitle|null, seoDescription|null, updatedAt:string, status:'draft'|'published'|'scheduled' }
ArticleInput { title, slug?(auto from title via slugify, uniqueness suffix), excerpt, contentHtml, coverImageUrl?|null, coverAlt?|null, locale:'en'|'si', categoryId?|null, tags:string[] (max 10, each <=30), status:'draft'|'published', publishedAt?:ISO|null (if status published and null => now; future => scheduled), seoTitle?, seoDescription? }
```
Reading minutes computed server-side from stripped text (200 wpm, min 1).

## Web
Admin (`apps/web/src/app/[locale]/admin/articles/...`, components in `components/admin/articles/`):
- Sidebar nav item "Articles" (new group "Content" or under Promotions), titles map in `admin-layout-client.tsx`.
- `/admin/articles` list: table (title, status badge Draft/Published/Scheduled, locale, category, views, date), status filter, search, "New article", delete.
- `/admin/articles/new` and `/admin/articles/[id]`: `ArticleEditorForm` = main column (title input, TipTap editor with toolbar) + side panel (status+publish date, cover image upload+alt, category select, tags input, slug, excerpt, SEO fields, locale). Save Draft / Publish buttons. Image button in toolbar uploads via `apiUpload('/api/v1/admin/articles/images')` and inserts. Color palette: brand-friendly swatches + custom color input for text color and highlight.
- Category management: small panel/modal on the list page (add/rename/delete).
Public:
- `/[locale]/blog` (server component, fetch list, featured first article + grid, category chips, pagination via `?page=`), `/[locale]/blog/[slug]` (cover, title, meta row author/date/reading time/views, content in `.article-content` class styles in `globals.css`, tags, share buttons (copy link, WhatsApp, Facebook, X), related articles, `generateMetadata`, JSON-LD `Article`). `notFound()` if 404.
- Add "Blog" link in `site-header.tsx` (desktop+mobile) and `site-footer.tsx`; add articles to `lib/sitemap-data.ts`; breadcrumb label for `blog`.
- `.article-content` CSS styles h2/h3/h4, p, ul/ol, blockquote, img (rounded, max-w-full), a, hr, inline style colors preserved. CSP already allows inline styles and R2 images.

## Testing
- validation: Zod schema tests (`packages/validation/src/*.test.ts`).
- api: sanitizer unit tests (script/onerror/js: href stripped, allowed colors kept, bad style props removed, foreign img host removed), service tests for visibility rule/slug/reading-minutes; `npm run build -w @throttlelk/api` + `npm test -w @throttlelk/api` + lint.
- web: helper unit tests (e.g. `lib/articles.ts` helpers), `npm run build -w @throttlelk/web`, lint.
- Manual: run migration, create article in admin, publish, view publicly.

## Out of scope
Comments, per-article bilingual translations, revision history, tag table, cron-based scheduler.
