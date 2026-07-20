import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiAcceptedResponse, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import { ErrorCode } from '../../../common/errors/error-code.enum';
import { ReceiveCallbackUseCase } from '../application/receive-callback.use-case';
import { CallbackSource } from '../domain/callback-source.enum';
import { CallbackResponseDto } from './dto/callback-response.dto';

type CallbackHeaders = Record<string, string | string[] | undefined>;

@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  private readonly maxBrandIdLength = 80;
  private readonly maxProviderLength = 80;
  private readonly maxIdempotencyKeyLength = 160;

  constructor(
    private readonly receiveCallbackUseCase: ReceiveCallbackUseCase,
    private readonly configService: ConfigService,
  ) {}

  @ApiParam({ name: 'provider', example: 'fake' })
  @ApiHeader({ name: 'X-Brand-Id', example: 'brand-a' })
  @ApiHeader({ name: 'Idempotency-Key', example: 'payment-123' })
  @ApiHeader({ name: 'X-Webhook-Secret', example: 'local-webhook-secret' })
  @ApiAcceptedResponse({ type: CallbackResponseDto })
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('psp/:provider')
  receivePspCallback(
    @Param('provider') provider: string,
    @Headers() headers: CallbackHeaders,
    @Body() payload: unknown,
  ): Promise<CallbackResponseDto> {
    return this.receiveCallback(CallbackSource.PSP, provider, headers, payload);
  }

  @ApiParam({ name: 'provider', example: 'fake' })
  @ApiHeader({ name: 'X-Brand-Id', example: 'brand-a' })
  @ApiHeader({ name: 'Idempotency-Key', example: 'round-123' })
  @ApiHeader({ name: 'X-Webhook-Secret', example: 'local-webhook-secret' })
  @ApiAcceptedResponse({ type: CallbackResponseDto })
  @HttpCode(HttpStatus.ACCEPTED)
  @Post('gsp/:provider')
  receiveGspCallback(
    @Param('provider') provider: string,
    @Headers() headers: CallbackHeaders,
    @Body() payload: unknown,
  ): Promise<CallbackResponseDto> {
    return this.receiveCallback(CallbackSource.GSP, provider, headers, payload);
  }

  private receiveCallback(
    source: CallbackSource,
    provider: string,
    headers: CallbackHeaders,
    payload: unknown,
  ): Promise<CallbackResponseDto> {
    const brandId = this.getSingleHeader(headers, 'x-brand-id');
    const idempotencyKey = this.getSingleHeader(headers, 'idempotency-key');
    const webhookSecret = this.getSingleHeader(headers, 'x-webhook-secret');
    const correlationId = this.getSingleHeader(headers, 'x-correlation-id');

    this.assertWebhookSecret(webhookSecret);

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
      headers: this.buildAuditHeaders(headers),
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

  private getSingleHeader(headers: CallbackHeaders, name: string): string | undefined {
    const value = headers[name];

    if (Array.isArray(value)) {
      return value[0];
    }

    return value;
  }

  private buildAuditHeaders(headers: CallbackHeaders): Record<string, string> {
    const auditHeaderNames = [
      'x-brand-id',
      'idempotency-key',
      'x-correlation-id',
      'x-provider-signature',
      'x-provider-delivery-id',
      'user-agent',
      'content-type',
    ];
    const auditHeaders = Object.fromEntries(
      auditHeaderNames
        .map((name) => [name, this.getSingleHeader(headers, name)] as const)
        .filter((entry): entry is readonly [string, string] => Boolean(entry[1])),
    );

    if (headers['x-webhook-secret']) {
      auditHeaders['x-webhook-secret'] = '[redacted]';
    }

    return auditHeaders;
  }

  private assertWebhookSecret(webhookSecret: string | undefined): void {
    const expectedSecret = this.configService.get<string>('WEBHOOK_SECRET');

    if (!expectedSecret) {
      return;
    }

    if (webhookSecret !== expectedSecret) {
      throw new UnauthorizedException('Invalid webhook secret');
    }
  }
}
