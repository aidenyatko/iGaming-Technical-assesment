import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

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
      return incomingCorrelationId[0] ?? randomUUID();
    }

    return incomingCorrelationId ?? randomUUID();
  }
}
