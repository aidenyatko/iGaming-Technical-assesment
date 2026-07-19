import { config } from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';

config();

export const typeOrmOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'app_user',
  password: process.env.DB_PASSWORD ?? 'app_password',
  database: process.env.DB_DATABASE ?? 'app_db',
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/infrastructure/database/migrations/*.js'],
  synchronize: false,
};

export default new DataSource({
  ...typeOrmOptions,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/infrastructure/database/migrations/*.ts'],
});
