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

```bash
docker compose up -d --build
docker compose exec app npm run migration:run
```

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

## Environment

Docker Compose provides the runtime environment directly.

For local runs, copy `.env.example` to `.env` and adjust values if needed.

