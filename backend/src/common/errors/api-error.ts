/**
 * Error codes for API responses, aligned with frontend ApiError.
 */
export type ApiErrorCode =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'NETWORK'
  | 'UNKNOWN';

export interface ApiErrorBody {
  message: string;
  code: ApiErrorCode;
  statusCode: number;
}

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  toBody(): ApiErrorBody {
    return { message: this.message, code: this.code, statusCode: this.statusCode };
  }
}
