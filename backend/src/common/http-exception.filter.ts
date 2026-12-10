import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { DomainError, ValidationError } from './domain-exceptions';

const HTTP_CODE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
};

function isMalformedJsonError(exception: unknown): boolean {
  if (exception instanceof SyntaxError) return true;
  if (exception instanceof HttpException && exception.getStatus() === 400) {
    const cause = (exception as { cause?: unknown }).cause;
    if (cause instanceof SyntaxError) return true;
    // Domain validation errors never reach this branch (handled
    // above), so a 400 framework message mentioning JSON can only
    // be the body parser relaying a JSON.parse failure.
    return /JSON|Unexpected token|double-quoted property name/i.test(
      exception.message,
    );
  }
  return false;
}

/**
 * Renders every error as { error: { code, message, details } }
 * (≈ a Spring @ControllerAdvice). Domain errors carry their own
 * code/status; framework HttpExceptions (guards, routing) map by
 * status; anything unexpected becomes a 500 with no stack leak.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const request = host.switchToHttp().getRequest<Request>();

    if (exception instanceof DomainError) {
      response.status(exception.httpStatus).json({
        error: {
          code: exception.code,
          message: exception.message,
          details:
            exception instanceof ValidationError ? exception.details : [],
        },
      });
      return;
    }

    // body-parser rejects malformed JSON before routing. Depending
    // on the path it surfaces either as a raw SyntaxError (status
    // 400, `body` attached) or wrapped in a 400 HttpException
    // carrying the JSON.parse message. Both are client input
    // errors, so render one stable message instead of leaking
    // parser internals that change across Node versions.
    if (isMalformedJsonError(exception)) {
      response.status(HttpStatus.BAD_REQUEST).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Malformed JSON body',
          details: [],
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      response.status(status).json({
        error: {
          code: HTTP_CODE_BY_STATUS[status] ?? 'HTTP_ERROR',
          message: exception.message,
          details: [],
        },
      });
      return;
    }

    this.logger.error(
      `Unhandled error on ${request.method} ${request.url}`,
      exception instanceof Error ? exception.stack : String(exception),
    );
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
        details: [],
      },
    });
  }
}
