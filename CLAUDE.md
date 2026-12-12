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

**Infrastructure:** PostgreSQL 17, Garage v2.6 (S3-compatible object storage, single node; config in `infra/garage.toml`)

## Running Locally

```bash
cp .env.example .env
docker compose up --build
```

`compose.yaml` publishes only web and admin. The rows marked *dev* are published only with `compose.dev.yaml` (set `COMPOSE_FILE=compose.yaml:compose.dev.yaml` in your local `.env`, never on the server).

| Service | URL |
|---|---|
| Public gallery | http://localhost:3002 |
| Admin portal | http://localhost:3003 |
| API (*dev*) | http://localhost:8081 |
| Garage S3 API (*dev*) | http://localhost:9010 |
| Garage web UI (*dev*) | http://localhost:9011 (log in with `GARAGE_ADMIN_TOKEN`) |
| PostgreSQL (*dev*) | localhost:5433 |

**Hosting** — production is a home server: pull the repo, `docker compose up -d --build`, and a reverse proxy (Let's Encrypt) points domains at ports 3002 and 3003. All configuration comes from `.env`. Each value is set once and shared by every service that needs it (e.g. `DATABASE_*` configures both Postgres and the API). Wiring that must not vary (`API_INTERNAL_BASE_URL`, `S3_ENDPOINT`, `S3_REGION`) is fixed in `compose.yaml`. The Next apps build with `output: "standalone"` and run `node server.js` as the `node` user, so no npm or dev dependencies ship in the image. Do not use `NEXT_PUBLIC_*` for server-side config: those values are inlined at build time, and Compose only sets env at runtime.

## Key Concepts

**Media variants** — every uploaded photo is stored in four variants: ORIGINAL, THUMBNAIL, DISPLAY, DOWNLOAD. Variants are generated automatically on upload via Thumbnailator (JPEG compression at different resolutions). Only THUMBNAIL and DISPLAY are served; ORIGINAL and DOWNLOAD are stored but no endpoint returns them yet.

**Serving images** — the public site never points the browser at the API. Images load from the web route `/collections/[slug]/photos/[photoId]/[thumbnail|display]`, which proxies to the API and forwards the private-collection access cookie (that cookie is scoped to `/collections/{slug}` on the web app, so the browser would not send it to the API).

**Deleting** — photos and collections can be deleted from the admin. The API removes the database rows and then deletes the stored objects after the transaction commits (`MediaStorageService.deleteAfterCommit`). A failed upload removes any objects it already stored. The homepage collection cannot be deleted.

**Collection visibility:**
- `PUBLIC` — browseable and indexed
- `UNLISTED` — accessible via direct link only
- `PRIVATE` — requires PIN; generates a 12-hour session token on success. Failed PIN attempts are rate-limited in memory (`PinAttemptLimiter`): 5 per collection per client IP and 50 per collection overall, per 15 minutes. The web app forwards the visitor IP as `X-Forwarded-For`.

**Admin auth** — the admin app logs in against `ADMIN_USERNAME` / `ADMIN_PASSWORD` and sets a 12-hour cookie signed with HMAC using `ADMIN_SESSION_SECRET` (`apps/admin/src/lib/session.ts`). Failed logins are rate-limited in memory (5 per IP per 15 minutes). The admin server then calls the API with HTTP Basic using the same credentials. **Every admin server action must call `requireAdmin()` first**, because server actions are public POST endpoints and the page-level check does not protect them.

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
      photos/[photoId]/[variant]/route.ts  # Image proxy (thumbnail | display)
    tags/page.tsx               # Browse tags
    tags/[slug]/page.tsx        # Photos with a tag (public collections only)
    PhotoLightbox.tsx           # Photo grid + lightbox
  admin/src/app/
    login/page.tsx
    page.tsx                    # Redirects; also exports AdminWorkspace (collections + photos UI)
    collections/page.tsx        # Collection CRUD (create, edit, delete)
    photos/page.tsx             # Photo upload, edit, tag, delete
    tags/page.tsx               # Tag CRUD
    api/admin/photos/[id]/      # Authenticated image proxies for the admin UI
    actions.ts                  # Server actions (all call requireAdmin())
    PhotoCard.tsx
    CreateCollectionModal.tsx
    EditCollectionModal.tsx
    UploadPhotoModal.tsx
  admin/src/lib/
    api.ts                      # API client
    session.ts                  # Session helpers, requireAdmin()
    rateLimit.ts                # In-memory login rate limiter
  api/src/main/java/uk/stevelab/api/
    collections/                # Collection domain (admin + public controllers, service, exceptions)
    media/                      # Photo domain (upload, read, delete, storage services)
    tags/                       # Tag domain (admin CRUD, public listing)
    config/                     # SecurityConfig, S3StorageConfig
    health/                     # HealthController
```

## What Is Not Yet Implemented

- **Download entitlements** — table exists for future payment integration; no business logic. No endpoint serves the DOWNLOAD or ORIGINAL variants
- **Collection cover photos** — DB column exists; not surfaced in UI
- **Photo sort order** — DB `sort_order` column exists; no drag-to-reorder UI
- **Tests** — no unit or integration tests exist anywhere in the codebase
- **OpenAPI / Swagger docs** — no API documentation

## Development Notes

- Admin portal has no Tailwind CSS configured (unlike `apps/web`); add it before building any styled admin UI
- Public pages fetch collection and tag data with `revalidate: 60`; the collection photo list and all image bytes use `no-store`
- Spring Security requires HTTP Basic auth on `/api/v1/admin/**`; all other routes are open
- The API does not create the bucket. Garage creates the access key and bucket from `S3_ACCESS_KEY` / `S3_SECRET_KEY` / `S3_BUCKET` on first start (`garage server --single-node --default-bucket`); changing them later needs new volumes or the `garage` CLI
- Garage requires requests signed with its region (`s3_region = "garage"` in `infra/garage.toml`), so `S3_REGION` must match
- The S3 client sends checksums only when an operation requires one (`S3StorageConfig`). The SDK's default trailing checksums are rejected by Garage with "Invalid payload signature"
- The Garage image has no shell: run CLI commands as `docker exec photo-gallery-garage /garage <command>`
- Rate limiters are in-memory and per process: they reset on restart and are not shared across instances
- The API port is not published in production, so only web can set `X-Forwarded-For` on API requests. The web app still takes the first `X-Forwarded-For` entry it receives, which a client can set through the reverse proxy; the per-collection PIN cap is the real bound
