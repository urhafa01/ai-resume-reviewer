import { z } from "zod";
import { LIMITS } from "./config";
import { AppError } from "./server/errors";

export const AnalyzeRequestSchema = z.object({
  resumeText: z
    .string({ error: "Resume text is required." })
    .trim()
    .min(LIMITS.resumeMinChars, `Resume text must be at least ${LIMITS.resumeMinChars} characters.`)
    .max(LIMITS.resumeMaxChars, `Resume text must be at most ${LIMITS.resumeMaxChars.toLocaleString("en-US")} characters.`),
  jobDescription: z
    .string({ error: "Job description is required." })
    .trim()
    .min(LIMITS.jobMinChars, `Job description must be at least ${LIMITS.jobMinChars} characters.`)
    .max(LIMITS.jobMaxChars, `Job description must be at most ${LIMITS.jobMaxChars.toLocaleString("en-US")} characters.`),
  demo: z.boolean().optional(),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

/** Parses with a schema and converts failures into a 400 with per-field messages. */
export function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "body";
    fields[key] ??= issue.message;
  }
  throw new AppError("invalid_request", Object.values(fields)[0] ?? "Invalid request.", 400, { fields });
}
