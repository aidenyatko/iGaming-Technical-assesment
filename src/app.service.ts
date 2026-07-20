import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

@Injectable()
export class AppService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async getHealth(): Promise<{ status: string; database: string }> {
    const rows = (await this.dataSource.query(
      `
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('users', 'sessions', 'raw_events', 'idempotency_keys')
      `,
    )) as Array<{ table_name: string }>;

    if (rows.length !== 4) {
      throw new ServiceUnavailableException('Database schema is not ready');
    }

    return { status: 'ok', database: 'ready' };
  }
}
