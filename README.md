# Backend Assessment API

Small NestJS backend service for identity basics, safe callback ingestion, and future ledger integration.

## Current Features

- NestJS + TypeScript application.
- PostgreSQL with TypeORM migrations.
- Docker Compose local runtime.
- Structured error responses.
- `X-Correlation-Id` request tracing.
- Identity endpoints:
  - `POST /auth/register`
  - `POST /auth/login`
  - `GET /profile/me`
- Callback endpoints:
  - `POST /webhooks/psp/:provider`
  - `POST /webhooks/gsp/:provider`
- Swagger UI at `GET /docs`.

## Requirements

- Node.js 22.
- npm.
- Docker with Docker Compose.

## Run With Docker

From a clean checkout:

```bash
cp .env.example .env
docker compose up -d --build
docker compose exec app npm run migration:run
```

The app container runs the compiled NestJS app with `npm run start:prod`.

The API is available at:

```text
http://localhost:3000
```

Swagger UI is available at:

```text
http://localhost:3000/docs
```

## Local Checks

```bash
npm run lint
npm test -- --runInBand
npm run build
```

## E2E Checks

Run Docker and migrations first:

```bash
docker compose up -d --build
docker compose exec app npm run migration:run
npm run test:e2e
```

## Clean Reviewer Flow

Use this when you want to verify the project exactly like a reviewer with a fresh database:

```bash
docker compose down -v
docker compose up -d --build
docker compose exec app npm run migration:run
npm run lint
npm test -- --runInBand
npm run build
npm run test:e2e
```

Then open:

```text
http://localhost:3000/health
http://localhost:3000/docs
http://localhost:3000/docs-json
```

Manual API examples are documented in `API.md`.

`GET /health` is a readiness check: it returns `503` until the required database tables exist.

## Environment

Docker Compose provides the runtime environment directly.

For local runs, copy `.env.example` to `.env` and adjust values if needed.

Default Docker values:

```text
PORT=3000
DB_HOST=postgres
DB_PORT=5432
DB_USERNAME=app_user
DB_PASSWORD=app_password
DB_DATABASE=app_db
WEBHOOK_SECRET=local-webhook-secret
```

