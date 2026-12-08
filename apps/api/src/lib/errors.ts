export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "INPUT_TOO_LONG"
  | "INTERNAL_ERROR"
  | "CONFLICT"
  | "UNAUTHENTICATED"
  | "LLM_RATE_LIMITED"
  | "LLM_UNAVAILABLE"
  | "RATE_LIMITED"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "SCANNED_PDF"
  | "DOCUMENT_LIMIT_REACHED";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details: Record<string, unknown>;

  constructor(statusCode: number, code: ErrorCode, message: string, details: Record<string, unknown> = {}) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
