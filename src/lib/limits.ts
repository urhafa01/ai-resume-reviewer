/**
 * Input limits shared by the API validation, the UI hints and the tests.
 * Safe to import from client components (no environment access here).
 */
export const LIMITS = {
  /** Max PDF upload size in bytes (5 MB). */
  pdfMaxBytes: 5 * 1024 * 1024,
  /** Max pages we will parse from a PDF; resumes longer than this are unusual. */
  pdfMaxPages: 10,
  resumeMinChars: 200,
  resumeMaxChars: 30_000,
  jobMinChars: 150,
  jobMaxChars: 20_000,
  /** Requests per window per client for the analyze endpoint. */
  analyzeRateLimit: { limit: 10, windowMs: 60_000 },
  /** Requests per window per client for the extract endpoint. */
  extractRateLimit: { limit: 20, windowMs: 60_000 },
} as const;
