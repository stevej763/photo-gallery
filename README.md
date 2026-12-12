# Photo Gallery

A photography portfolio monorepo with a public gallery, an editorial admin portal, and an API that owns media and access controls.

## Stack

- Next.js and TypeScript for `apps/web` and `apps/admin`
- Spring Boot and Java 21 for `apps/api`
- PostgreSQL with Flyway migrations
- Garage locally (single node, `infra/garage.toml`) and any S3-compatible object storage in production

## Run locally

1. Copy `.env.example` to `.env`. The defaults work as they are for local development. To reach the API, Postgres and Garage from your machine, uncomment `COMPOSE_FILE=compose.yaml:compose.dev.yaml`.
2. Start the infrastructure and applications:

   ```sh
   docker compose up --build
   ```

3. Open the public gallery at `http://localhost:3002` and the admin portal at `http://localhost:3003`. With `compose.dev.yaml` enabled you can also open the API at `http://localhost:8081`, the Garage web UI at `http://localhost:9011` (log in with `GARAGE_ADMIN_TOKEN`), and Postgres at `localhost:5433`.

## Run on a server

Same as local, but in `.env` set every value: generate the secrets with the `openssl` commands shown in `.env.example`, set `PUBLIC_SITE_URL` to the public gallery's domain, and leave `COMPOSE_FILE` unset so only ports 3002 (gallery) and 3003 (admin) are published. Point the reverse proxy at those two ports. Rebuild after pulling with `docker compose up -d --build`.

Postgres and Garage read their credentials only the first time they start with empty volumes. Set them before the first start; changing them afterwards needs `ALTER ROLE` in Postgres and the `garage` CLI for Garage (see below).

Garage creates the storage key and bucket from `S3_ACCESS_KEY`, `S3_SECRET_KEY` and `S3_BUCKET` the first time it starts. If you change those values later, recreate the `garage-meta` and `garage-data` volumes or create the new key and bucket with the `garage` CLI inside the container.

## Media and access model

The API will store originals privately and generate `THUMBNAIL`, `DISPLAY`, and `DOWNLOAD` variants. Only the API can issue download URLs. The schema includes `download_entitlements` so a future payment provider can grant access without changing the storage boundary.

Private collections use a link plus a PIN. Store only a password hash and use a short-lived server-side collection-access session after successful verification.
