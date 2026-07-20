import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiAcceptedResponse, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { ReceiveCallbackUseCase } from '../application/receive-callback.use-case';
import { CallbackSource } from '../domain/callback-source.enum';
import { CallbackHeadersDto } from './dto/callback-headers.dto';
import { CallbackResponseDto } from './dto/callback-response.dto';

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly maxBrandIdLength = 80;
  private readonly maxProviderLength = 80;
  private readonly maxIdempotencyKeyLength = 160;

  constructor(private readonly receiveCallbackUseCase: ReceiveCallbackUseCase) {}

  @ApiParam({ name: 'provider', example: 'fake' })
  @ApiHeader({ name: 'X-Brand-Id', example: 'brand-a' })
  @ApiHeader({ name: 'Idempotency-Key', example: 'payment-123' })
  @ApiAcceptedResponse({ type: CallbackResponseDto })
  @HttpCode(HttpStatus.ACCEPTED)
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
  @HttpCode(HttpStatus.ACCEPTED)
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
      throw this.validationError('X-Brand-Id header is required', 'x-brand-id');
    }

    if (!idempotencyKey) {
      throw this.validationError('Idempotency-Key header is required', 'idempotency-key');
    }

    if (brandId.length > this.maxBrandIdLength) {
      throw this.validationError('X-Brand-Id must be at most 80 characters', 'x-brand-id');
    }

    if (provider.length > this.maxProviderLength) {
      throw this.validationError('provider must be at most 80 characters', 'provider');
    }

    if (idempotencyKey.length > this.maxIdempotencyKeyLength) {
      throw this.validationError('Idempotency-Key must be at most 160 characters', 'idempotency-key');
    }

    if (!this.hasPayload(payload)) {
      throw this.validationError('Callback payload must be a non-empty JSON object', 'body');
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

  private hasPayload(payload: unknown): boolean {
    return (
      typeof payload === 'object' &&
      payload !== null &&
      !Array.isArray(payload) &&
      Object.keys(payload).length > 0
    );
  }

  private validationError(message: string, property: string): BadRequestException {
    return new BadRequestException({
      code: ErrorCode.ValidationError,
      message,
      details: [{ property }],
    });
  }
}
