import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReceiveCallbackUseCase } from './application/receive-callback.use-case';
import { IdempotencyKeyEntity } from './infrastructure/entities/idempotency-key.entity';
import { RawEventEntity } from './infrastructure/entities/raw-event.entity';
import { WebhooksController } from './presentation/webhooks.controller';

@Module({
  imports: [TypeOrmModule.forFeature([RawEventEntity, IdempotencyKeyEntity])],
  controllers: [WebhooksController],
  providers: [ReceiveCallbackUseCase],
})
export class CallbacksModule {}
