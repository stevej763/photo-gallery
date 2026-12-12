# Photo Gallery

A photography portfolio monorepo with a public gallery, an editorial admin portal, and an API that owns media and access controls.

## Stack

- Next.js and TypeScript for `apps/web` and `apps/admin`
- Spring Boot and Java 21 for `apps/api`
- PostgreSQL with Flyway migrations
- Garage locally (single node, `infra/garage.toml`) and any S3-compatible object storage in production

## Run locally

1. Copy `.env.example` to `.env` and replace development credentials as needed.
2. Start the infrastructure and applications:

   ```sh
   docker compose up --build
   ```

3. Open the public gallery at `http://localhost:3002`, the admin portal at `http://localhost:3003`, the API at `http://localhost:8081`, and the Garage web UI at `http://localhost:9011` (log in with `GARAGE_ADMIN_TOKEN`).

Garage creates the storage key and bucket from `S3_ACCESS_KEY`, `S3_SECRET_KEY` and `S3_BUCKET` the first time it starts. If you change those values later, recreate the `garage-meta` and `garage-data` volumes or create the new key and bucket with the `garage` CLI inside the container.

## Media and access model

The API will store originals privately and generate `THUMBNAIL`, `DISPLAY`, and `DOWNLOAD` variants. Only the API can issue download URLs. The schema includes `download_entitlements` so a future payment provider can grant access without changing the storage boundary.

Private collections use a link plus a PIN. Store only a password hash and use a short-lived server-side collection-access session after successful verification.
