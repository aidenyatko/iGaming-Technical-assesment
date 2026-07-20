import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import * as request from 'supertest';

process.env.PORT = '3000';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_USERNAME = 'app_user';
process.env.DB_PASSWORD = 'app_password';
process.env.DB_DATABASE = 'app_db';
process.env.WEBHOOK_SECRET = 'local-webhook-secret';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.bootstrap';

describe('Callbacks e2e', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query(`DELETE FROM idempotency_keys WHERE brand_id LIKE 'test-%'`);
    await dataSource.query(`DELETE FROM raw_events WHERE brand_id LIKE 'test-%'`);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('deduplicates repeated callbacks', async () => {
    const payload = {
      paymentId: 'payment-123',
      status: 'success',
    };

    const firstResponse = await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'payment-123')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send(payload)
      .expect(202);

    const secondResponse = await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'payment-123')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send(payload)
      .expect(202);

    const [{ count: rawEventsCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;
    const [{ count: idempotencyKeysCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM idempotency_keys WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;

    expect(firstResponse.body).toEqual({ accepted: true, duplicate: false });
    expect(secondResponse.body).toEqual({ accepted: true, duplicate: true });
    expect(rawEventsCount).toBe(1);
    expect(idempotencyKeysCount).toBe(1);
  });

  it('keeps idempotency scoped to tenant', async () => {
    const payload = {
      paymentId: 'payment-123',
      status: 'success',
    };

    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'payment-123')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send(payload)
      .expect(202);

    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'payment-123')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send(payload)
      .expect(202);

    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-b')
      .set('Idempotency-Key', 'payment-123')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send(payload)
      .expect(202);

    const rows = (await dataSource.query(
      `SELECT brand_id AS "brandId", COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%' GROUP BY brand_id ORDER BY brand_id`,
    )) as Array<{ brandId: string; count: number }>;
    const [{ count: totalCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;

    expect(rows).toEqual([
      { brandId: 'test-brand-a', count: 1 },
      { brandId: 'test-brand-b', count: 1 },
    ]);
    expect(totalCount).toBe(2);
  });

  it('rejects invalid callback input before database insert', async () => {
    await request(app.getHttpServer())
      .post(`/webhooks/psp/${'a'.repeat(81)}`)
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'edge-long-provider')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send({ ok: true })
      .expect(400);

    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'a'.repeat(161))
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send({ ok: true })
      .expect(400);

    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'edge-empty-body')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send({})
      .expect(400);

    const [{ count: rawEventsCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;

    expect(rawEventsCount).toBe(0);
  });

  it('rejects too long correlation id before database insert', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'edge-long-correlation-id')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .set('X-Correlation-Id', 'a'.repeat(121))
      .send({ ok: true })
      .expect(400)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          code: 'VALIDATION_ERROR',
          message: 'X-Correlation-Id must be at most 120 characters',
        });
      });

    const [{ count: rawEventsCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;

    expect(rawEventsCount).toBe(0);
  });

  it('rejects same idempotency key with different payload', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'payment-777')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send({ paymentId: 'payment-777', amount: 100, status: 'success' })
      .expect(202);

    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'payment-777')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .send({ paymentId: 'payment-777', amount: 999999, status: 'failed' })
      .expect(409);

    const [{ count: rawEventsCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;

    expect(rawEventsCount).toBe(1);
  });

  it('rejects callbacks without trusted webhook secret', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-victim')
      .set('Idempotency-Key', 'tenant-victim-1')
      .send({ paymentId: 'tenant-victim-1', amount: 100 })
      .expect(401);

    const [{ count: rawEventsCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM raw_events WHERE brand_id LIKE 'test-%'`,
    )) as Array<{ count: number }>;

    expect(rawEventsCount).toBe(0);
  });

  it('documents each webhook header only once', async () => {
    const response = await request(app.getHttpServer()).get('/docs-json').expect(200);
    const parameters = response.body.paths['/webhooks/psp/{provider}'].post.parameters as Array<{
      in: string;
      name: string;
    }>;
    const headerNames = parameters
      .filter((parameter) => parameter.in === 'header')
      .map((parameter) => parameter.name.toLowerCase());

    expect(headerNames.filter((name) => name === 'x-brand-id')).toHaveLength(1);
    expect(headerNames.filter((name) => name === 'idempotency-key')).toHaveLength(1);
    expect(headerNames.filter((name) => name === 'x-webhook-secret')).toHaveLength(1);
  });

  it('stores audit-critical provider headers', async () => {
    await request(app.getHttpServer())
      .post('/webhooks/psp/fake')
      .set('X-Brand-Id', 'test-brand-a')
      .set('Idempotency-Key', 'audit-headers-1')
      .set('X-Webhook-Secret', 'local-webhook-secret')
      .set('X-Provider-Signature', 'provider-signature')
      .set('X-Provider-Delivery-Id', 'delivery-1')
      .send({ ok: true })
      .expect(202);

    const [row] = (await dataSource.query(
      `
        SELECT headers
        FROM raw_events
        WHERE brand_id = 'test-brand-a' AND idempotency_key = 'audit-headers-1'
      `,
    )) as Array<{ headers: Record<string, string> }>;

    expect(row.headers).toMatchObject({
      'x-brand-id': 'test-brand-a',
      'idempotency-key': 'audit-headers-1',
      'x-provider-signature': 'provider-signature',
      'x-provider-delivery-id': 'delivery-1',
      'x-webhook-secret': '[redacted]',
    });
  });
});
