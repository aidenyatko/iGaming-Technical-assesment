# API

## Health

```http
GET /health
```

Response:

```json
{
  "status": "ok",
  "database": "ready"
}
```

## Register

```http
POST /auth/register
Content-Type: application/json
X-Correlation-Id: register-example
```

Request:

```json
{
  "brandId": "brand-a",
  "email": "user@example.com",
  "password": "strong-password"
}
```

Response:

```json
{
  "id": "6b4d1e51-78cd-44d3-8c12-9a4fdbebd132",
  "brandId": "brand-a",
  "email": "user@example.com"
}
```

Curl:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -H "X-Correlation-Id: register-example" \
  -d '{"brandId":"brand-a","email":"user@example.com","password":"strong-password"}'
```

## Login

```http
POST /auth/login
Content-Type: application/json
X-Correlation-Id: login-example
```

Request:

```json
{
  "brandId": "brand-a",
  "email": "user@example.com",
  "password": "strong-password"
}
```

Response:

```json
{
  "token": "40ce16ccbae18f17c9556086f44fc54cf8abe68f293770d9eeaf0e0410a50ba8",
  "expiresAt": "2026-07-20T23:06:00.410Z"
}
```

Curl:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -H "X-Correlation-Id: login-example" \
  -d '{"brandId":"brand-a","email":"user@example.com","password":"strong-password"}'
```

## Profile

```http
GET /profile/me
Authorization: Bearer <token>
X-Correlation-Id: profile-example
```

Response:

```json
{
  "id": "6b4d1e51-78cd-44d3-8c12-9a4fdbebd132",
  "brandId": "brand-a",
  "email": "user@example.com"
}
```

Curl:

```bash
curl http://localhost:3000/profile/me \
  -H "Authorization: Bearer <token>" \
  -H "X-Correlation-Id: profile-example"
```

## Logout

```http
POST /auth/logout
Authorization: Bearer <token>
X-Correlation-Id: logout-example
```

Response:

```http
204 No Content
```

Curl:

```bash
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer <token>" \
  -H "X-Correlation-Id: logout-example"
```

## PSP Callback

```http
POST /webhooks/psp/fake
Content-Type: application/json
X-Brand-Id: brand-a
Idempotency-Key: payment-123
X-Webhook-Secret: local-webhook-secret
X-Correlation-Id: psp-example
```

Request:

```json
{
  "paymentId": "payment-123",
  "status": "success",
  "amount": 100
}
```

Curl:

```bash
curl -X POST http://localhost:3000/webhooks/psp/fake \
  -H "Content-Type: application/json" \
  -H "X-Brand-Id: brand-a" \
  -H "Idempotency-Key: payment-123" \
  -H "X-Webhook-Secret: local-webhook-secret" \
  -H "X-Correlation-Id: psp-example" \
  -d '{"paymentId":"payment-123","status":"success","amount":100}'
```

First response:

```json
{
  "accepted": true,
  "duplicate": false
}
```

Duplicate response:

```json
{
  "accepted": true,
  "duplicate": true
}
```

Duplicate means the same `X-Brand-Id`, source, provider, and `Idempotency-Key` were already accepted.

## GSP Callback

```http
POST /webhooks/gsp/fake
Content-Type: application/json
X-Brand-Id: brand-a
Idempotency-Key: round-123
X-Webhook-Secret: local-webhook-secret
X-Correlation-Id: gsp-example
```

Request:

```json
{
  "roundId": "round-123",
  "status": "finished",
  "winAmount": 25
}
```

Curl:

```bash
curl -X POST http://localhost:3000/webhooks/gsp/fake \
  -H "Content-Type: application/json" \
  -H "X-Brand-Id: brand-a" \
  -H "Idempotency-Key: round-123" \
  -H "X-Webhook-Secret: local-webhook-secret" \
  -H "X-Correlation-Id: gsp-example" \
  -d '{"roundId":"round-123","status":"finished","winAmount":25}'
```

Response:

```json
{
  "accepted": true,
  "duplicate": false
}
```

## Tenant-Scoped Idempotency

This is allowed because the key belongs to another brand:

```bash
curl -X POST http://localhost:3000/webhooks/psp/fake \
  -H "Content-Type: application/json" \
  -H "X-Brand-Id: brand-b" \
  -H "Idempotency-Key: payment-123" \
  -H "X-Webhook-Secret: local-webhook-secret" \
  -d '{"paymentId":"payment-123","status":"success","amount":100}'
```

Expected response:

```json
{
  "accepted": true,
  "duplicate": false
}
```

## Structured Error

Example duplicate registration response:

```json
{
  "statusCode": 409,
  "code": "CONFLICT",
  "message": "User already exists",
  "correlationId": "duplicate-register",
  "details": []
}
```

