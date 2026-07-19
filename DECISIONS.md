# Decisions

## Modular Monolith First

The project is implemented as a NestJS modular monolith.

This keeps the assessment practical while still leaving clear boundaries for future service extraction.

## PostgreSQL And TypeORM

PostgreSQL is used because the assessment requires reliable persistence, tenant isolation, and idempotency constraints.

TypeORM migrations are used instead of automatic schema synchronization.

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

## Password Storage

Passwords are hashed with bcrypt before storage.

The API never returns `passwordHash`.

## Correlation ID

Every request gets an `X-Correlation-Id`.

If the client does not provide one, the application generates a UUID.

The correlation ID is returned in response headers, included in structured errors, and written to logs.

## Future Callback Processing

The database already contains `raw_events` and `idempotency_keys`.

Callback implementation will persist incoming PSP/GSP events first and avoid direct balance mutations.

Future ledger integration can process raw events asynchronously.

## Callback Idempotency

Callback idempotency is scoped by `brandId + source + provider + key`.

The application first inserts an idempotency key inside a database transaction.

If the unique constraint rejects the insert, the callback is treated as a safe duplicate.

Only a newly inserted idempotency key is allowed to create a `raw_events` row.

Callback adapters do not update balances directly.

## Test Coverage

The assessment tests cover callback business logic, duplicate callback idempotency, and tenant-scoped idempotency.

The e2e callback tests expect PostgreSQL to be running with migrations applied.

