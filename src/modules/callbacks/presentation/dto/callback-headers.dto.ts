import { ApiProperty } from '@nestjs/swagger';

export class CallbackHeadersDto {
  @ApiProperty({ example: 'brand-a' })
  'x-brand-id'!: string;

  @ApiProperty({ example: 'payment-123' })
  'idempotency-key'!: string;

  @ApiProperty({ example: 'local-webhook-secret' })
  'x-webhook-secret'!: string;

  @ApiProperty({ example: 'callback-request-1', required: false })
  'x-correlation-id'?: string;
}
