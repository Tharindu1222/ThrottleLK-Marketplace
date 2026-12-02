# Articles / Blog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Spec: `docs/superpowers/specs/2026-12-02-articles-blog-design.md` (contains Global Constraints + the API contract; every task includes them).

**Goal:** Admin-authored rich articles published to a public blog.
**Architecture:** API stores sanitized HTML; admin uses TipTap; public pages server-render the stored HTML.
**Tech Stack:** NestJS/TypeORM/Zod, Next.js 15/Tailwind v4, TipTap, sanitize-html.

## Tasks (A = foundation, B/C/D parallel after A)

### Task A: Shared types + validation (packages)
- Modify: `packages/types/src/index.ts` (add `ArticleListItem`, `ArticleDetail`, `ArticleStatus`, `ArticleCategory` types per spec contract)
- Modify: `packages/validation/src/index.ts` (add `articleInputSchema`, `articleUpdateSchema`, `articleCategoryInputSchema`, `articleListQuerySchema`; inferred types) + test file `packages/validation/src/articles.test.ts`
- Verify: `npm test -w @throttlelk/validation`, `npm run build -w @throttlelk/types -w @throttlelk/validation`.

### Task B: API (apps/api/src/articles/)
- Create: migration `apps/api/src/migrations/<ts>-AddArticles.ts`, `article.entity.ts`, `article-category.entity.ts`, `html-sanitizer.ts` (+`.spec.ts`), `articles.service.ts` (+`.spec.ts`), `articles.controller.ts` (public), `admin-articles.controller.ts`, `articles.module.ts`; register in `app.module.ts`, `data-source.ts` if entities listed; audit mapping in `admin/describe-admin-audit.ts` + `admin-audit.service.ts` AUDIT_AREAS + web `lib/audit.ts`; `http-cache.policy.ts` public paths; sitemap data endpoint if sitemap uses API.
- Install `sanitize-html` + types in apps/api.
- Verify: `npm test -w @throttlelk/api`, `npm run build -w @throttlelk/api`, `npm run lint -w @throttlelk/api`.

### Task C: Web admin (apps/web)
- Install TipTap deps in apps/web.
- Create: `components/admin/articles/{article-list.tsx, article-editor-form.tsx, rich-editor.tsx, editor-toolbar.tsx, color-picker.tsx, category-manager.tsx}`, pages `app/[locale]/admin/articles/{page.tsx,new/page.tsx,[id]/page.tsx}`; modify `admin-sidebar.tsx`, `admin-layout-client.tsx` titles.
- Editor CSS: `.article-content` shared styles in `globals.css` (also used by public pages; owned by Task C, public task only uses the class).
- Verify: `npm run build -w @throttlelk/web`, `npm run lint -w @throttlelk/web`.

### Task D: Web public (apps/web)
- Create: `lib/articles.ts` (fetch helpers + date/share helpers + spec test), `app/[locale]/blog/page.tsx`, `app/[locale]/blog/[slug]/page.tsx`, `components/blog/{article-card.tsx, share-buttons.tsx}`; modify `site-header.tsx`, `site-footer.tsx`, `breadcrumbs.tsx`, `lib/sitemap-data.ts`.
- Verify: same web build/lint.

### Task E: Integration review
- Run migration against local DB if available, full `npm test`, `npm run build`, lint; code-review agent; fix findings.
