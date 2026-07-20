import { ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppService } from './app.service';

describe('AppService', () => {
  it('returns ready when database schema exists', async () => {
    const dataSource = {
      query: jest.fn().mockResolvedValue([
        { table_name: 'users' },
        { table_name: 'sessions' },
        { table_name: 'raw_events' },
        { table_name: 'idempotency_keys' },
      ]),
    } as unknown as DataSource;
    const service = new AppService(dataSource);

    await expect(service.getHealth()).resolves.toEqual({ status: 'ok', database: 'ready' });
  });

  it('throws unavailable when database schema is missing', async () => {
    const dataSource = {
      query: jest.fn().mockResolvedValue([{ table_name: 'users' }]),
    } as unknown as DataSource;
    const service = new AppService(dataSource);

    await expect(service.getHealth()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
