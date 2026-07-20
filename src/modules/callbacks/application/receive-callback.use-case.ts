import { ConflictException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { DataSource } from 'typeorm';
import { RawEventStatus } from '../domain/raw-event-status.enum';
import { IdempotencyKeyEntity } from '../infrastructure/entities/idempotency-key.entity';
import { RawEventEntity } from '../infrastructure/entities/raw-event.entity';
import { ReceiveCallbackInput, ReceiveCallbackResult } from './receive-callback.input';

@Injectable()
export class ReceiveCallbackUseCase {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async execute(input: ReceiveCallbackInput): Promise<ReceiveCallbackResult> {
    const requestHash = this.hashPayload(input.payload);

    return this.dataSource.transaction(async (manager) => {
      const insertRows = (await manager.query(
        `
          INSERT INTO idempotency_keys (brand_id, source, provider, key, request_hash)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (brand_id, source, provider, key) DO NOTHING
          RETURNING id
        `,
        [input.brandId, input.source, input.provider, input.idempotencyKey, requestHash],
      )) as Array<{ id: string }>;

      const insertedId = insertRows[0]?.id;

      if (!insertedId) {
        const existingRows = (await manager.query(
          `
            SELECT request_hash AS "requestHash"
            FROM idempotency_keys
            WHERE brand_id = $1 AND source = $2 AND provider = $3 AND key = $4
          `,
          [input.brandId, input.source, input.provider, input.idempotencyKey],
        )) as Array<{ requestHash: string }>;

        if (existingRows[0]?.requestHash !== requestHash) {
          throw new ConflictException('Idempotency key was already used with a different payload');
        }

        return {
          accepted: true,
          duplicate: true,
        };
      }

      const rawEvent = await manager.save(
        manager.create(RawEventEntity, {
          brandId: input.brandId,
          source: input.source,
          provider: input.provider,
          idempotencyKey: input.idempotencyKey,
          payload: input.payload,
          headers: input.headers,
          status: RawEventStatus.RECEIVED,
          correlationId: input.correlationId,
        }),
      );

      await manager.update(IdempotencyKeyEntity, insertedId, {
        rawEventId: rawEvent.id,
      });

      return {
        accepted: true,
        duplicate: false,
      };
    });
  }

  private hashPayload(payload: unknown): string {
    return createHash('sha256').update(this.stableStringify(payload)).digest('hex');
  }

  private stableStringify(value: unknown): string {
    if (value === null || typeof value !== 'object') {
      return JSON.stringify(value);
    }

    if (Array.isArray(value)) {
      return `[${value.map((item) => this.stableStringify(item)).join(',')}]`;
    }

    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${this.stableStringify(record[key])}`)
      .join(',')}}`;
  }
}
