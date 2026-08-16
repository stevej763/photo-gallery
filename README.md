# Photo Gallery

A photography portfolio monorepo with a public gallery, an editorial admin portal, and an API that owns media and access controls.

## Stack

- Next.js and TypeScript for `apps/web` and `apps/admin`
- Spring Boot and Java 21 for `apps/api`
- PostgreSQL with Flyway migrations
- MinIO locally and S3-compatible object storage in production

## Run locally

1. Copy `.env.example` to `.env` and replace development credentials as needed.
2. Start the infrastructure and applications:

   ```sh
   docker compose up --build
   ```

3. Open the public gallery at `http://localhost:3002`, the admin portal at `http://localhost:3003`, the API at `http://localhost:8081`, and MinIO at `http://localhost:9011`.

## Media and access model

The API will store originals privately and generate `THUMBNAIL`, `DISPLAY`, and `DOWNLOAD` variants. Only the API can issue download URLs. The schema includes `download_entitlements` so a future payment provider can grant access without changing the storage boundary.

Private collections use a link plus a PIN. Store only a password hash and use a short-lived server-side collection-access session after successful verification.
