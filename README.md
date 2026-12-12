# Photo Gallery

A photography portfolio monorepo with a public gallery, an admin portal, and an API that owns media and access controls. Public collections are the portfolio; unlisted and PIN-protected private collections are for sharing with clients, family and friends.

## Stack

- Next.js 16, React 19, TypeScript and Tailwind CSS 4 for `apps/web` (public gallery) and `apps/admin` (admin portal)
- Spring Boot 4.1 and Java 21 for `apps/api`
- PostgreSQL 17 with Flyway migrations
- Garage locally (single node, `infra/garage.toml`) and any S3-compatible object storage in production

## Run locally

1. Copy `.env.example` to `.env`. The defaults work as they are for local development. To reach the API, Postgres and Garage from your machine, uncomment `COMPOSE_FILE=compose.yaml:compose.dev.yaml`.
2. Start the infrastructure and applications:

   ```sh
   docker compose up --build
   ```

3. Open the public gallery at `http://localhost:3002` and the admin portal at `http://localhost:3003`. With `compose.dev.yaml` enabled you can also open the API at `http://localhost:8081`, the Garage web UI at `http://localhost:9011` (log in with `GARAGE_ADMIN_TOKEN`), and Postgres at `localhost:5433`.
4. In the admin, create a collection, drop photos into it, and tick "Use as homepage collection" on a public one to feature it on the gallery's homepage.

## Tests

```sh
cd apps/api && ./gradlew test   # JDK 21 or newer, and Docker (Testcontainers runs Postgres)
cd apps/web && npm test
```

## Run on a server

Same as local, but in `.env` set every value: generate the secrets with the `openssl` commands shown in `.env.example`, set `PUBLIC_SITE_URL` to the public gallery's domain, and leave `COMPOSE_FILE` unset so only ports 3002 (gallery) and 3003 (admin) are published. Point the reverse proxy at those two ports. Rebuild after pulling with `docker compose up -d --build`; the API applies database migrations when it starts.

Postgres and Garage read their credentials only the first time they start with empty volumes. Set them before the first start; changing them afterwards needs `ALTER ROLE` in Postgres and the `garage` CLI for Garage (see below).

Garage creates the storage key and bucket from `S3_ACCESS_KEY`, `S3_SECRET_KEY` and `S3_BUCKET` the first time it starts. If you change those values later, recreate the `garage-meta` and `garage-data` volumes or create the new key and bucket with the `garage` CLI inside the container.

## Media and access model

The API stores each upload privately as the original plus generated JPEGs: a 480px thumbnail for the admin, 600px and 1200px versions for the gallery grid, 2048px for the photo viewer and 3840px for downloads. It also records each photo's average colour, which the gallery shows while the image loads. The original is never served. Browsers only ever load images through the web and admin apps, which proxy them from the API.

Visitors can download the 3840px copy only from collections where downloads are allowed, and only when they could view the collection anyway. The schema includes `download_entitlements` so a future payment provider can grant access without changing the storage boundary.

Private collections use a link plus a PIN. The API stores only a hash of the PIN, and a correct PIN starts a 12-hour collection-access session held in a cookie. Failed PIN attempts are rate-limited per visitor and per collection.

See `CLAUDE.md` for how the pieces fit together, and `design/` for the design brief, mockups and tokens.
