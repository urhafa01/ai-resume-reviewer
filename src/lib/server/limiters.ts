import { LIMITS } from "@/lib/config";
import { RateLimiter } from "./rate-limit";

/** Process-wide limiters, shared by route handlers and reset between tests. */
export const analyzeLimiter = new RateLimiter(LIMITS.analyzeRateLimit.limit, LIMITS.analyzeRateLimit.windowMs);
export const extractLimiter = new RateLimiter(LIMITS.extractRateLimit.limit, LIMITS.extractRateLimit.windowMs);
