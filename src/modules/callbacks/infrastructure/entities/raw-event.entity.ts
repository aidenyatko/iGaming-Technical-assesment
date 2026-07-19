import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { CallbackSource } from '../../domain/callback-source.enum';
import { RawEventStatus } from '../../domain/raw-event-status.enum';

@Entity({ name: 'raw_events' })
@Index('idx_raw_events_brand_source_provider', ['brandId', 'source', 'provider'])
@Index('idx_raw_events_idempotency', ['brandId', 'source', 'provider', 'idempotencyKey'])
export class RawEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'brand_id', type: 'varchar', length: 80 })
  brandId!: string;

  @Column({ type: 'enum', enum: CallbackSource, enumName: 'callback_source' })
  source!: CallbackSource;

  @Column({ type: 'varchar', length: 80 })
  provider!: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 160 })
  idempotencyKey!: string;

  @Column({ type: 'jsonb' })
  payload!: unknown;

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  headers!: Record<string, string | string[]>;

  @Column({ type: 'enum', enum: RawEventStatus, enumName: 'raw_event_status' })
  status!: RawEventStatus;

  @Column({ name: 'correlation_id', type: 'varchar', length: 120 })
  correlationId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
