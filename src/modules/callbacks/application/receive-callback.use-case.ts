import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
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
    return this.dataSource.transaction(async (manager) => {
      const insertRows = (await manager.query(
        `
          INSERT INTO idempotency_keys (brand_id, source, provider, key)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (brand_id, source, provider, key) DO NOTHING
          RETURNING id
        `,
        [input.brandId, input.source, input.provider, input.idempotencyKey],
      )) as Array<{ id: string }>;

      const insertedId = insertRows[0]?.id;

      if (!insertedId) {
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
}
