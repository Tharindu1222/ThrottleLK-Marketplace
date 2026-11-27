# Admin Homepage Hero Slides Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let admins manage homepage hero carousel slides (add/remove/reorder/replace, alt + scale) from a new Hero tab on `/admin/taxonomy`, with R2 storage and a public API; empty state shows a placeholder.

**Architecture:** New `hero_slides` table + `HeroSlidesService` (mirror `CategoryCoverService`). Admin routes on `AdminController`; public `GET /home/hero-slides` on `HomeController`. Web admin `HeroSlideManager` + homepage fetch with placeholder fallback.

**Tech Stack:** NestJS, TypeORM, Cloudflare R2, sharp, Next.js, Zod (`@throttlelk/validation`)

## Global Constraints

- JPEG/PNG/WebP, max 5MB; magic-byte validation
- Max 12 slides; scale clamped 0.8–1.3
- Empty public list → placeholder (not hardcoded HERO_BIKES)
- Keep `/images/bike/*` files (used elsewhere)
- Do not commit unless user asks

---

### Task 1: Hero image preset + entity + migration + service

**Files:**
- Modify: `apps/api/src/common/image-variants.ts` — add `'hero'` preset (1600px, no card variant)
- Create: `apps/api/src/hero/hero-slide.entity.ts`
- Create: `apps/api/src/migrations/1728000000000-AddHeroSlides.ts`
- Create: `apps/api/src/hero/hero-slides.service.ts`
- Create: `apps/api/src/hero/hero.module.ts`
- Modify: `apps/api/src/common/cache.service.ts` — add `heroSlides` key + `invalidateHeroSlides()`
- Modify: `packages/validation/src/index.ts` — schemas for patch + reorder

### Task 2: Admin + public API routes

**Files:**
- Modify: `apps/api/src/admin/admin.module.ts` — import HeroModule
- Modify: `apps/api/src/admin/admin.controller.ts` — hero-slides CRUD endpoints
- Modify: `apps/api/src/promotions/promotions.module.ts` — import HeroModule
- Modify: `apps/api/src/promotions/home.controller.ts` — GET hero-slides
- Modify: `apps/api/src/common/http-cache.policy.ts` — allowlist public path

### Task 3: Admin Hero tab UI

**Files:**
- Create: `apps/web/src/components/admin/hero-slide-manager.tsx`
- Modify: `apps/web/src/components/admin/admin-taxonomy.tsx` — add Hero tab

### Task 4: Homepage consumption + placeholder

**Files:**
- Modify: `apps/web/src/lib/hero-bikes.ts` — export type + keep DEFAULT for other uses if needed; public showcase uses API only
- Modify: `apps/web/src/components/home/home-hero-showcase.tsx` — accept slides prop; placeholder when empty
- Modify: `apps/web/src/components/home/home-hero.tsx` — pass slides
- Modify: `apps/web/src/app/[locale]/page.tsx` — fetch `/api/v1/home/hero-slides`

### Task 5: Verify

- Typecheck / targeted tests for image-variants if present
- Manual: admin Hero tab upload → homepage shows slide
