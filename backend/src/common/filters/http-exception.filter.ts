import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiErrorCode } from '../errors/api-error';

const SENSITIVE_KEYS = ['password', 'newPassword', 'token', 'refreshToken', 'accessToken', 'secret'];

function sanitizeBody(body: unknown): unknown {
  if (body == null || typeof body !== 'object') return body;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body)) {
    const keyLower = k.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => keyLower.includes(s))) {
      out[k] = '[REDACTED]';
    } else if (v != null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      out[k] = sanitizeBody(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    let statusCode: number;
    let code: ApiErrorCode;
    let message: string;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const response = exception.getResponse();
      const body = typeof response === 'object' ? (response as Record<string, unknown>) : { message: String(response) };
      const rawMsg = body.message;
      const rawMessage = Array.isArray(rawMsg) ? rawMsg.join('; ') : (rawMsg as string) || exception.message;
      if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
        message = 'Слишком много запросов. Попробуйте позже.';
      } else {
        message = rawMessage;
      }
      code = (body.code as ApiErrorCode) || this.statusToCode(statusCode);
    } else if (exception instanceof Error) {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      code = 'UNKNOWN';
      message = 'Internal server error';
    } else {
      statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
      code = 'UNKNOWN';
      message = 'Internal server error';
    }

    if (statusCode >= 500) {
      this.log5xx(req, statusCode, message, exception instanceof Error ? exception : undefined);
    }

    res.status(statusCode).json({ message, code, statusCode });
  }

  private log5xx(req: Request, statusCode: number, message: string, err?: Error): void {
    const userId = (req as Request & { user?: { id?: string } }).user?.id;
    const body = req.body != null ? sanitizeBody(req.body) : undefined;
    const payload = {
      timestamp: new Date().toISOString(),
      level: 'error',
      context: HttpExceptionFilter.name,
      path: req.path || req.url?.split('?')[0],
      method: req.method,
      statusCode,
      userId: userId ?? undefined,
      message,
      stack: err?.stack,
      body,
    };
    const line = JSON.stringify(payload);
    this.logger.error(line);
    console.error(line);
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
