# API

## Health

```http
GET /health
```

Response:

```json
{
  "status": "ok"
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

