import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { CallbackSource } from '../../domain/callback-source.enum';
import { RawEventEntity } from './raw-event.entity';

@Entity({ name: 'idempotency_keys' })
@Unique('uq_idempotency_keys_scope_key', ['brandId', 'source', 'provider', 'key'])
@Index('idx_idempotency_keys_raw_event', ['rawEventId'])
export class IdempotencyKeyEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'brand_id', type: 'varchar', length: 80 })
  brandId!: string;

  @Column({ type: 'enum', enum: CallbackSource, enumName: 'callback_source' })
  source!: CallbackSource;

  @Column({ type: 'varchar', length: 80 })
  provider!: string;

  @Column({ type: 'varchar', length: 160 })
  key!: string;

  @Column({ name: 'request_hash', type: 'varchar', length: 64 })
  requestHash!: string;

  @Column({ name: 'raw_event_id', type: 'uuid', nullable: true })
  rawEventId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToOne(() => RawEventEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'raw_event_id' })
  rawEvent!: RawEventEntity | null;
}
