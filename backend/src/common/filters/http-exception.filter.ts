import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiErrorCode } from '../errors/api-error';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    let statusCode: number;
    let code: ApiErrorCode;
    let message: string;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const response = exception.getResponse();
      const body = typeof response === 'object' ? (response as Record<string, unknown>) : { message: String(response) };
      const rawMsg = body.message;
      const rawMessage = Array.isArray(rawMsg) ? rawMsg.join('; ') : (rawMsg as string) || exception.message;
      // 429 (rate limit) — не показывать техническое сообщение (ThrottlerException)
      if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
        message = 'Слишком много запросов. Попробуйте позже.';
      } else {
        message = rawMessage;
      }
      code = (body.code as ApiErrorCode) || this.statusToCode(statusCode);
    } else if (exception instanceof Error) {
      this.logger.warn(exception.message, exception.stack);
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      code = 'UNKNOWN';
      message = 'Internal server error';
    } else {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      code = 'UNKNOWN';
      message = 'Internal server error';
    }

    res.status(statusCode).json({ message, code, statusCode });
  }

  private statusToCode(status: number): ApiErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'VALIDATION';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'UNKNOWN';
      default:
        return 'UNKNOWN';
    }
  }
}
