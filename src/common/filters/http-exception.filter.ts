import {
  ArgumentsHost,
  Catch,
  ConflictException,
  ExceptionFilter,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorCode } from '../errors/error-code.enum';

type ErrorDetails = Record<string, unknown> | string;

type StructuredErrorResponse = {
  statusCode: number;
  code: ErrorCode;
  message: string;
  correlationId: string | null;
  details: ErrorDetails[];
};

type HttpExceptionResponse = {
  code?: ErrorCode;
  message?: string | string[];
  details?: ErrorDetails[];
};

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    const statusCode = this.getStatusCode(exception);
    const exceptionResponse = this.getExceptionResponse(exception);

    response.status(statusCode).json({
      statusCode,
      code: exceptionResponse.code ?? this.getErrorCode(exception, statusCode),
      message: this.getMessage(exceptionResponse, statusCode),
      correlationId: this.getCorrelationId(request),
      details: exceptionResponse.details ?? [],
    } satisfies StructuredErrorResponse);
  }

  private getStatusCode(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private getExceptionResponse(exception: unknown): HttpExceptionResponse {
    if (!(exception instanceof HttpException)) {
      return {};
    }

    const response = exception.getResponse();

    if (typeof response === 'string') {
      return { message: response };
    }

    return response as HttpExceptionResponse;
  }

  private getErrorCode(exception: unknown, statusCode: number): ErrorCode {
    if (exception instanceof UnauthorizedException) {
      return ErrorCode.Unauthorized;
    }

    if (exception instanceof ForbiddenException) {
      return ErrorCode.Forbidden;
    }

    if (exception instanceof NotFoundException) {
      return ErrorCode.NotFound;
    }

    if (exception instanceof ConflictException) {
      return ErrorCode.Conflict;
    }

    if (statusCode === HttpStatus.BAD_REQUEST) {
      return ErrorCode.ValidationError;
    }

    return ErrorCode.InternalServerError;
  }

  private getMessage(exceptionResponse: HttpExceptionResponse, statusCode: number): string {
    if (typeof exceptionResponse.message === 'string') {
      return exceptionResponse.message;
    }

    if (Array.isArray(exceptionResponse.message)) {
      return 'Request validation failed';
    }

    if (statusCode === HttpStatus.INTERNAL_SERVER_ERROR) {
      return 'Internal server error';
    }

    return 'Request failed';
  }

  private getCorrelationId(request: Request): string | null {
    const correlationId = request.headers['x-correlation-id'];

    if (Array.isArray(correlationId)) {
      return correlationId[0] ?? null;
    }

    return correlationId ?? null;
  }
}
