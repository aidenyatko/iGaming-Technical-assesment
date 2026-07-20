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

describe('Auth e2e', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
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
});
