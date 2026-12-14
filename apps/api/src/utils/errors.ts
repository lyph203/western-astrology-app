import { z } from 'zod';

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'PROFILE_NOT_FOUND'
  | 'OUT_OF_SUPPORTED_DATE_RANGE'
  | 'RANGE_TOO_LARGE'
  | 'INVALID_TIMEZONE'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INTERNAL_ENGINE_ERROR';

export interface ErrorEnvelope {
  readonly error: {
    readonly code: ApiErrorCode;
    readonly message: string;
    readonly requestId: string;
    readonly details?: unknown;
  };
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode;
  public readonly details?: unknown;

  public constructor(
    statusCode: number,
    code: ApiErrorCode,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

interface CustomIssueParams {
  readonly errorCode?: ApiErrorCode;
  readonly statusCode?: number;
}

export function zodErrorToAppError(err: z.ZodError): AppError {
  const custom422 = err.issues.find((issue) => {
    if (issue.code !== z.ZodIssueCode.custom) return false;
    const params = (issue as { params?: CustomIssueParams }).params;
    return params?.statusCode === 422 && params.errorCode !== undefined;
  });

  const non422 = err.issues.find((issue) => {
    if (issue.code !== z.ZodIssueCode.custom) return true;
    const params = (issue as { params?: CustomIssueParams }).params;
    return params?.statusCode !== 422;
  });

  // Structural/syntax/calendar validation errors (400) take precedence over semantic 422s
  // unless the only issues are 422 domain constraints.
  if (non422) {
    return new AppError(400, 'VALIDATION_ERROR', non422.message, {
      issues: err.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message
      }))
    });
  }

  if (custom422) {
    const params = (custom422 as { params?: CustomIssueParams }).params!;
    return new AppError(
      422,
      params.errorCode ?? 'VALIDATION_ERROR',
      custom422.message,
      {
        issues: err.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message
        }))
      }
    );
  }

  return new AppError(400, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', {
    issues: err.issues
  });
}
