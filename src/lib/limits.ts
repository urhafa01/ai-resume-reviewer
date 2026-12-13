/**
 * Input limits shared by the API validation, the UI hints and the tests.
 * Safe to import from client components (no environment access here).
 */
export const LIMITS = {
  /**
   * Max PDF upload size in bytes (4 MB). Kept below Vercel's 4.5 MB request
   * body limit so oversized files get this app's error, not the platform's.
   */
  pdfMaxBytes: 4 * 1024 * 1024,
  pdfMaxLabel: "4 MB",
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
