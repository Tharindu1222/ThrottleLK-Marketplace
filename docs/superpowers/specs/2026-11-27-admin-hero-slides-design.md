# Admin Homepage Hero Slides — Design

**Date:** 2026-11-27  
**Status:** Approved for implementation

## Goal

Admins manage the homepage hero bike carousel from a new **Hero** tab on `/admin/taxonomy`: add, remove, reorder, and replace slides; edit alt text and scale. Empty state shows a placeholder on the public homepage (not the old hardcoded bikes).

## Decisions

- Full slide manager (not fixed 5 slots)
- Per-slide: image + scale (0.8–1.3) + alt text
- Empty / API failure → placeholder graphic
- UI: new Hero tab on taxonomy page
- Architecture: DB entity + R2 upload (mirror category covers)

## Data model

Table `hero_slides`:

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `storage_key` | varchar(500) | R2 key `hero/{uuid}.webp` |
| `image_url` | varchar(1000) | Public URL |
| `alt` | varchar(200) | Default empty → generic label on public |
| `scale` | numeric(4,2) | Default `1`, clamped 0.8–1.3 |
| `sort_order` | int | 0-based display order |
| `created_at` / `updated_at` | timestamptz | |

Limits: max 12 slides; min 0.

## Storage & images

- Reuse R2 + `assertSafeImageFile` + 5MB limit
- New `hero` preset in `image-variants.ts`: WebP, max ~1600px wide, quality ~80, preserve alpha
- JPEG / PNG / WebP only

## APIs

Admin (JWT + admin role):

- `GET /api/v1/admin/hero-slides`
- `POST /api/v1/admin/hero-slides` — multipart `file`, optional `alt`, `scale`
- `PATCH /api/v1/admin/hero-slides/:id` — `alt`, `scale`
- `POST /api/v1/admin/hero-slides/:id/image` — replace file
- `PUT /api/v1/admin/hero-slides/reorder` — `{ ids: string[] }`
- `DELETE /api/v1/admin/hero-slides/:id`

Public:

- `GET /api/v1/home/hero-slides` — ordered slides (`id`, `imageUrl`, `alt`, `scale`)
- Invalidate cache on admin writes

## Admin UI

- Tab in `admin-taxonomy.tsx`: Hero · “Homepage hero carousel”
- `HeroSlideManager`: card grid, preview, alt input, scale slider, Replace / Remove, Add slide, reorder controls
- Search filters by alt text

## Homepage

- Fetch slides in `page.tsx` alongside brands/districts
- Pass into `HomeHero` → `HomeHeroShowcase`
- Empty list → placeholder (no hardcoded `HERO_BIKES` fallback)
- Keep static `/images/bike/*` assets (still used elsewhere)

## Error handling

- 400: invalid type/size/image, scale out of range, max slides exceeded, reorder id mismatch
- 404: unknown slide id
- Audit log admin create/update/delete/reorder

## Out of scope

- Click-through links / captions / scheduling
- Locale-specific alt
- Migrating existing hardcoded PNGs into DB automatically
