# Admin Auth Stage Image — Design

**Date:** 2026-11-27  
**Status:** Approved for implementation

## Goal

Admins manage the desktop auth-shell motorcycle image from a **Login** tab on `/admin/taxonomy`: replace/remove, edit scale and left/center/right align. Applies to login, register, and forgot-password. Empty → current static bike fallback.

## Data model

Single-row table `auth_stage_images` (at most one active row; service enforces singleton):

| Column | Notes |
|---|---|
| `id` | uuid PK |
| `storage_key` / `image_url` | R2 |
| `alt` | varchar 200 |
| `scale` | 0.8–1.3, default 1 |
| `align` | left \| center \| right, default left |
| timestamps | |

## APIs

Admin: `GET/POST/PATCH/DELETE /api/v1/admin/auth-stage-image`, `POST .../image` replace  
Public: `GET /api/v1/auth/stage-image` (nullable data when empty)  
Cache + invalidate on writes. Image preset: `hero` (1600px WebP, alpha).

## Admin UI

New Login tab → single card manager (preview, alt, scale, align, Upload/Replace/Remove).

## Auth pages

Fetch public image in AuthShell (or pages); pass into AuthBikeStage. Fallback: `/images/bike/3cd99af1…png`.
