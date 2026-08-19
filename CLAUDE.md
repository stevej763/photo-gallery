# CLAUDE.md

## Project Overview

Photo Gallery is a privacy-first photography portfolio monorepo. Photographers manage collections via an admin portal; visitors browse a public gallery. Collections support three visibility levels: PUBLIC, UNLISTED, and PRIVATE (PIN-protected with time-limited access sessions).

## Architecture

Monorepo with three applications:

| App | Framework | Port |
|---|---|---|
| `apps/web` | Next.js 16 / React 19 / Tailwind CSS 4 | 3002 |
| `apps/admin` | Next.js 16 / React 19 | 3003 |
| `apps/api` | Spring Boot 4.1 / Java 21 | 8081 |

**Infrastructure:** PostgreSQL 17, MinIO (S3-compatible object storage)

## Running Locally

```bash
cp .env.example .env
docker compose up --build
```

| Service | URL |
|---|---|
| Public gallery | http://localhost:3002 |
| Admin portal | http://localhost:3003 |
| API | http://localhost:8081 |
| MinIO console | http://localhost:9011 |
| PostgreSQL | localhost:5433 |

## Key Concepts

**Media variants** — every uploaded photo is stored in four variants: ORIGINAL, THUMBNAIL, DISPLAY, DOWNLOAD. Variants are generated automatically on upload via Thumbnailator (JPEG compression at different resolutions).

**Collection visibility:**
- `PUBLIC` — browseable and indexed
- `UNLISTED` — accessible via direct link only
- `PRIVATE` — requires PIN; generates a 12-hour session token on success

**Admin auth** — HTTP Basic auth (credentials from `ADMIN_USERNAME` / `ADMIN_PASSWORD` env vars). The `ADMIN_SESSION_SECRET` env var exists for future cookie-based session signing.

## Database Migrations

Flyway runs migrations automatically on API startup. Migration files live in `apps/api/src/main/resources/db/migration/`. Use versioned filenames: `V4__description.sql`.

## Project Structure

```
apps/
  web/src/app/
    page.tsx                    # Homepage (featured collection)
    collections/page.tsx        # Browse all public collections
    collections/[slug]/
      page.tsx                  # Collection detail + PIN gate
      actions.ts                # Server action: PIN verification
  admin/src/app/
    login/page.tsx
    collections/page.tsx        # Collection CRUD
    photos/page.tsx             # Photo management
    tags/page.tsx               # Placeholder — not implemented
    actions.ts                  # Server actions
    PhotoCard.tsx
    CreateCollectionModal.tsx
    EditCollectionModal.tsx
    UploadPhotoModal.tsx
  admin/src/lib/
    api.ts                      # API client
    session.ts                  # Session helpers
  api/src/main/java/uk/stevelab/api/
    collections/                # Collection domain (admin + public controllers, service, exceptions)
    media/                      # Photo domain (upload, read, storage services)
    config/                     # SecurityConfig, S3StorageConfig
    health/                     # HealthController
```

## What Is Not Yet Implemented

- **Tag management** — DB schema and admin route exist; UI is a placeholder
- **Download entitlements** — table exists for future payment integration; no business logic
- **Collection cover photos** — DB column exists; not surfaced in UI
- **Photo sort order** — DB `sort_order` column exists; no drag-to-reorder UI
- **Tests** — no unit or integration tests exist anywhere in the codebase
- **OpenAPI / Swagger docs** — no API documentation

## Development Notes

- Admin portal has no Tailwind CSS configured (unlike `apps/web`); add it before building any styled admin UI
- Photos are fetched with `cache: "no-store"` throughout — consider strategic revalidation for public pages
- Spring Security is configured for HTTP Basic auth on all `/admin/**` routes; public routes are open
- S3 bucket must exist before upload will work; MinIO bucket is created manually via the MinIO console or seeded via compose
