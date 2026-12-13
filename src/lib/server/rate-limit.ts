import { AppError } from "./errors";

/**
 * Fixed-window, in-memory rate limiter keyed by client.
 *
 * Good enough for a single instance and for protecting an API key from
 * casual abuse. On serverless platforms each instance has its own memory, so
 * production deployments with real traffic should swap this for a shared
 * store (Upstash Redis, Vercel KV) behind the same `check` interface.
 */
export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  check(key: string): { remaining: number; resetAt: number } {
    const now = this.now();
    if (this.hits.size > 5_000) this.sweep(now);

    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      const resetAt = now + this.windowMs;
      this.hits.set(key, { count: 1, resetAt });
      return { remaining: this.limit - 1, resetAt };
    }
    if (entry.count >= this.limit) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      throw new AppError("rate_limited", `Too many requests. Try again in ${retryAfter}s.`, 429, { retryAfter });
    }
    entry.count += 1;
    return { remaining: this.limit - entry.count, resetAt: entry.resetAt };
  }

  reset(): void {
    this.hits.clear();
  }

  private sweep(now: number): void {
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key);
  }
}

/** Best-effort client identifier from proxy headers set by the hosting platform. */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}
