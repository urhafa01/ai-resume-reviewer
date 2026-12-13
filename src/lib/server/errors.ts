/**
 * Typed application errors. Route handlers convert these into JSON responses
 * with a stable `code` the UI can branch on; anything else becomes a generic
 * 500 so internal details (stack traces, provider messages) never leak.
 */
export type ErrorCode =
  | "invalid_request"
  | "payload_too_large"
  | "unsupported_media_type"
  | "pdf_unreadable"
  | "pdf_no_text"
  | "forbidden_origin"
  | "rate_limited"
  | "ai_unavailable"
  | "internal_error";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: Record<string, unknown> };
}

export function errorResponse(error: unknown, headers: HeadersInit = {}): Response {
  if (error instanceof AppError) {
    const body: ErrorBody = { error: { code: error.code, message: error.message, details: error.details } };
    return Response.json(body, { status: error.status, headers });
  }
  console.error("[unhandled]", error);
  const body: ErrorBody = { error: { code: "internal_error", message: "Something went wrong. Please try again." } };
  return Response.json(body, { status: 500, headers });
}
