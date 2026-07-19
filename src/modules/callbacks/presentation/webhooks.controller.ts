import { BadRequestException, Body, Controller, Headers, Param, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import { ReceiveCallbackUseCase } from '../application/receive-callback.use-case';
import { CallbackSource } from '../domain/callback-source.enum';
import { CallbackHeadersDto } from './dto/callback-headers.dto';
import { CallbackResponseDto } from './dto/callback-response.dto';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly receiveCallbackUseCase: ReceiveCallbackUseCase) {}

  @ApiParam({ name: 'provider', example: 'fake' })
  @ApiHeader({ name: 'X-Brand-Id', example: 'brand-a' })
  @ApiHeader({ name: 'Idempotency-Key', example: 'payment-123' })
  @ApiAcceptedResponse({ type: CallbackResponseDto })
  @Post('psp/:provider')
  receivePspCallback(
    @Param('provider') provider: string,
    @Headers() headers: CallbackHeadersDto,
    @Body() payload: unknown,
  ): Promise<CallbackResponseDto> {
    return this.receiveCallback(CallbackSource.PSP, provider, headers, payload);
  }

  @ApiParam({ name: 'provider', example: 'fake' })
  @ApiHeader({ name: 'X-Brand-Id', example: 'brand-a' })
  @ApiHeader({ name: 'Idempotency-Key', example: 'round-123' })
  @ApiAcceptedResponse({ type: CallbackResponseDto })
  @Post('gsp/:provider')
  receiveGspCallback(
    @Param('provider') provider: string,
    @Headers() headers: CallbackHeadersDto,
    @Body() payload: unknown,
  ): Promise<CallbackResponseDto> {
    return this.receiveCallback(CallbackSource.GSP, provider, headers, payload);
  }

  private receiveCallback(
    source: CallbackSource,
    provider: string,
    headers: CallbackHeadersDto,
    payload: unknown,
  ): Promise<CallbackResponseDto> {
    const brandId = headers['x-brand-id'];
    const idempotencyKey = headers['idempotency-key'];
    const correlationId = headers['x-correlation-id'];

    if (!brandId) {
      throw new BadRequestException('X-Brand-Id header is required');
    }

    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    return this.receiveCallbackUseCase.execute({
      brandId,
      source,
      provider,
      idempotencyKey,
      payload,
      headers: {
        'x-brand-id': brandId,
        'idempotency-key': idempotencyKey,
        'x-correlation-id': correlationId ?? '',
      },
      correlationId: correlationId ?? '',
    });
  }
}
