# Decisions

## Modular Monolith First

The project is implemented as a NestJS modular monolith.

This keeps the assessment practical while still leaving clear boundaries for future service extraction.

The current module boundaries are:

- `identity` owns registration, login, sessions, and profile authentication.
- `callbacks` owns raw PSP/GSP event ingestion.
- `common` owns cross-cutting HTTP errors and correlation IDs.
- `infrastructure/database` owns TypeORM configuration and migrations.

## PostgreSQL And TypeORM

PostgreSQL is used because the assessment requires reliable persistence, tenant isolation, and idempotency constraints.

TypeORM migrations are used instead of automatic schema synchronization.

## Docker Runtime

Docker Compose builds the NestJS project and starts the compiled app with `npm run start:prod`.

This keeps the reviewer flow deterministic and avoids dev watch mode inside Docker.

For the assessment flow, the app container runs migrations before starting the HTTP server.

In production, migrations would usually run as a separate deployment job.

## Tenant Isolation

Tenant context is represented by `brandId`.

User uniqueness is scoped by `brandId + email`, not by email alone.

This allows the same email to exist independently in different brands.

## Opaque Sessions

Login returns an opaque session token.

Only `sha256(token)` is stored in the `sessions` table.

This uses the required `sessions` table directly and avoids storing plain session tokens.

`GET /profile/me` resolves the session from the bearer token and loads the user by both `id` and `brandId`.

This keeps tenant checks explicit even after authentication.

`POST /auth/logout` revokes the current session by deleting it.

Login also removes expired sessions before creating a new one.

`sessions.token_hash` is unique so two rows cannot represent the same session token.

## Password Storage

Passwords are hashed with bcrypt before storage.

The API never returns `passwordHash`.

## Correlation ID

Every request gets an `X-Correlation-Id`.

If the client does not provide one, the application generates a UUID.

The correlation ID is returned in response headers, included in structured errors, and written to logs.

Request logs are emitted as JSON with `correlationId`, `method`, `path`, `statusCode`, and `durationMs`.

## Future Callback Processing

The database already contains `raw_events` and `idempotency_keys`.

Callback implementation will persist incoming PSP/GSP events first and avoid direct balance mutations.

Future ledger integration can process raw events asynchronously.

This is intentional: webhook handlers are adapters, not wallet business logic.

They should accept, deduplicate, and store facts. Balance changes should happen later in a ledger flow that can be retried and audited.

## Callback Idempotency

Callback idempotency is scoped by `brandId + source + provider + key`.

The application first inserts an idempotency key inside a database transaction.

If the unique constraint rejects the insert, the callback is treated as a safe duplicate.

Only a newly inserted idempotency key is allowed to create a `raw_events` row.

Callback adapters do not update balances directly.

The current implementation uses PostgreSQL `INSERT ... ON CONFLICT DO NOTHING RETURNING id` inside a transaction.

This avoids the unsafe pattern where the application first checks for a key and inserts later.

`raw_events.headers` stores an explicit audit whitelist: tenant header, idempotency key, correlation id, provider signature, provider delivery id, user agent, and content type.

Webhook secrets are never stored in plain text; the audit value is redacted.

## Future Queue And Ledger

The next production step would be to publish accepted raw events to RabbitMQ, Kafka, or another durable queue.

A ledger worker could then:

- read raw events;
- validate provider-specific payloads;
- create immutable ledger entries;
- update balances from ledger entries;
- mark raw events as processed or failed.

This keeps callback acceptance fast and makes money movement auditable.

## Webhook Tenant Security

For this assessment, `X-Brand-Id` is accepted only together with required `X-Webhook-Secret`.

This prevents a random client from choosing another tenant only by changing a header.

In production, tenant identity should be derived from provider credentials, webhook signature configuration, or provider-specific endpoint configuration.

The app fails startup if `WEBHOOK_SECRET` is not configured.

The shared secret is an assessment-friendly trust boundary, not a complete PSP/GSP signature implementation.

## Test Coverage

The assessment tests cover callback business logic, duplicate callback idempotency, tenant-scoped idempotency, and authenticated profile isolation between brands.

The e2e callback tests expect PostgreSQL to be running with migrations applied.

