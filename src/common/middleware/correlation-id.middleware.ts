import { BadRequestException, Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { ErrorCode } from '../errors/error-code.enum';

export const CORRELATION_ID_HEADER = 'x-correlation-id';
const MAX_CORRELATION_ID_LENGTH = 120;

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  private readonly logger = new Logger(CorrelationIdMiddleware.name);

  use(request: Request, response: Response, next: NextFunction): void {
    const correlationId = this.getCorrelationId(request);
    const startedAt = Date.now();

    request.headers[CORRELATION_ID_HEADER] = correlationId;
    response.setHeader(CORRELATION_ID_HEADER, correlationId);

    response.on('finish', () => {
      this.logger.log(
        JSON.stringify({
          correlationId,
          method: request.method,
          path: request.originalUrl,
          statusCode: response.statusCode,
          durationMs: Date.now() - startedAt,
        }),
      );
    });

    next();
  }

  private getCorrelationId(request: Request): string {
    const incomingCorrelationId = request.headers[CORRELATION_ID_HEADER];

    if (Array.isArray(incomingCorrelationId)) {
      return this.normalizeCorrelationId(incomingCorrelationId[0]);
    }

    return this.normalizeCorrelationId(incomingCorrelationId);
  }

  private normalizeCorrelationId(correlationId: string | undefined): string {
    if (!correlationId) {
      return randomUUID();
    }

    if (correlationId.length > MAX_CORRELATION_ID_LENGTH) {
      throw new BadRequestException({
        code: ErrorCode.ValidationError,
        message: 'X-Correlation-Id must be at most 120 characters',
        details: [{ property: CORRELATION_ID_HEADER }],
      });
    }

    return correlationId;
  }
}
