import 'reflect-metadata';
import { validateEnvironment } from './env.validation';

describe('validateEnvironment', () => {
  it('requires webhook secret', () => {
    expect(() =>
      validateEnvironment({
        PORT: '3000',
        DB_HOST: 'localhost',
        DB_PORT: '5432',
        DB_USERNAME: 'app_user',
        DB_PASSWORD: 'app_password',
        DB_DATABASE: 'app_db',
      }),
    ).toThrow();
  });
});
