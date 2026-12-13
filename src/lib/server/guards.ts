import { AppError } from "./errors";

/**
 * Rejects cross-site browser requests. Browsers always send `Origin` on
 * cross-origin POSTs, so a mismatch means another site is trying to spend
 * this deployment's OpenAI quota. Requests without `Origin` (curl, server
 * to server, tests) are allowed; they are still rate limited.
 */
export function assertSameOrigin(request: Request, allowedOrigins: string[] = configuredOrigins()): void {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new AppError("forbidden_origin", "Cross-origin requests are not allowed.", 403);
  }
  if (originHost === host || allowedOrigins.includes(origin)) return;
  throw new AppError("forbidden_origin", "Cross-origin requests are not allowed.", 403);
}

function configuredOrigins(): string[] {
  return (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

/** Rejects bodies that declare a size above `maxBytes` before reading them. */
export function assertContentLength(request: Request, maxBytes: number): void {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    throw new AppError("payload_too_large", `Request body exceeds ${Math.round(maxBytes / 1024)} KB.`, 413);
  }
}
