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

describe('Auth e2e', () => {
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
    await dataSource.query(`DELETE FROM users WHERE brand_id = 'test-brand-race'`);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('maps concurrent duplicate registration to conflict', async () => {
    const requests = Array.from({ length: 10 }, () =>
      request(app.getHttpServer()).post('/auth/register').send({
        brandId: 'test-brand-race',
        email: 'race@example.com',
        password: 'strong-password',
      }),
    );

    const responses = await Promise.all(requests);
    const statuses = responses.map((response) => response.status).sort();
    const [{ count: usersCount }] = (await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM users WHERE brand_id = 'test-brand-race' AND email = 'race@example.com'`,
    )) as Array<{ count: number }>;

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 409)).toHaveLength(9);
    expect(statuses.every((status) => status === 201 || status === 409)).toBe(true);
    expect(usersCount).toBe(1);
  });

  it('uses runtime validation pipe in e2e', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        brandId: 'test-runtime-validation',
        email: 'runtime-validation@example.com',
        password: 'strong-password',
        unexpected: true,
      })
      .expect(400)
      .expect(({ body }) => {
        expect(body).toMatchObject({
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
        });
      });
  });

  it('revokes current session on logout', async () => {
    const credentials = {
      brandId: 'test-brand-logout',
      email: 'logout@example.com',
      password: 'strong-password',
    };

    await dataSource.query(`DELETE FROM users WHERE brand_id = 'test-brand-logout'`);

    await request(app.getHttpServer()).post('/auth/register').send(credentials).expect(201);

    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send(credentials)
      .expect(201);
    const token = loginResponse.body.token as string;

    await request(app.getHttpServer())
      .get('/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    await request(app.getHttpServer())
      .get('/profile/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('keeps profiles isolated between brands with the same email', async () => {
    const email = 'shared@example.com';
    const password = 'strong-password';

    await dataSource.query(`DELETE FROM users WHERE brand_id IN ('test-tenant-a', 'test-tenant-b')`);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ brandId: 'test-tenant-a', email, password })
      .expect(201);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ brandId: 'test-tenant-b', email, password })
      .expect(201);

    const brandALogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ brandId: 'test-tenant-a', email, password })
      .expect(201);
    const brandBLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ brandId: 'test-tenant-b', email, password })
      .expect(201);

    const brandAProfile = await request(app.getHttpServer())
      .get('/profile/me')
      .set('Authorization', `Bearer ${brandALogin.body.token as string}`)
      .expect(200);
    const brandBProfile = await request(app.getHttpServer())
      .get('/profile/me')
      .set('Authorization', `Bearer ${brandBLogin.body.token as string}`)
      .expect(200);

    expect(brandAProfile.body).toMatchObject({ brandId: 'test-tenant-a', email });
    expect(brandBProfile.body).toMatchObject({ brandId: 'test-tenant-b', email });
    expect(brandAProfile.body.id).not.toBe(brandBProfile.body.id);
  });
});
