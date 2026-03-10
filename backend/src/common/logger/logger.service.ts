import { Injectable, LoggerService as NestLoggerService } from '@nestjs/common';
import { getRequestId } from '../request-context/request-context';

export type LogLevel = 'log' | 'error' | 'warn' | 'debug' | 'verbose';

@Injectable()
export class LoggerService implements NestLoggerService {
  private static formatMessage(level: LogLevel, context: string, message: string, ...rest: unknown[]): string {
    const requestId = getRequestId();
    const payload: Record<string, unknown> = {
      timestamp: new Date().toISOString(),
      level,
      context: context || 'Application',
      message,
      requestId: requestId ?? undefined,
    };
    if (rest.length > 0) {
      payload.meta = rest.length === 1 && typeof rest[0] === 'object' ? rest[0] : rest;
    }
    return JSON.stringify(payload);
  }

  log(message: string, context = 'Application', ...rest: unknown[]): void {
    // eslint-disable-next-line no-console
    console.log(LoggerService.formatMessage('log', context, message, ...rest));
  }

  error(message: string, trace?: string, context = 'Application', ...rest: unknown[]): void {
    const out = LoggerService.formatMessage('error', context, message, ...rest);
    // eslint-disable-next-line no-console
    console.error(out);
    if (trace) {
      // eslint-disable-next-line no-console
      console.error(trace);
    }
  }

  warn(message: string, context = 'Application', ...rest: unknown[]): void {
    // eslint-disable-next-line no-console
    console.warn(LoggerService.formatMessage('warn', context, message, ...rest));
  }

  debug(message: string, context = 'Application', ...rest: unknown[]): void {
    if (LoggerService.isLevelEnabled('debug')) {
      // eslint-disable-next-line no-console
      console.debug(LoggerService.formatMessage('debug', context, message, ...rest));
    }
  }

  verbose(message: string, context = 'Application', ...rest: unknown[]): void {
    if (LoggerService.isLevelEnabled('verbose')) {
      // eslint-disable-next-line no-console
      console.log(LoggerService.formatMessage('verbose', context, message, ...rest));
    }
  }

  private static isLevelEnabled(level: 'debug' | 'verbose'): boolean {
    if (process.env.NODE_ENV !== 'production') return true;
    const logLevel = (process.env.LOG_LEVEL || '').toLowerCase();
    if (level === 'verbose') return logLevel === 'verbose';
    if (level === 'debug') return logLevel === 'debug' || logLevel === 'verbose';
    return false;
  }
}
