import { generateInsights } from "@/lib/ai";
import { analyzeResume } from "@/lib/analysis/score";
import type { AnalyzeResponse } from "@/lib/api-types";
import { getAiConfig, LIMITS } from "@/lib/config";
import { AppError, errorResponse } from "@/lib/server/errors";
import { assertContentLength, assertSameOrigin } from "@/lib/server/guards";
import { analyzeLimiter } from "@/lib/server/limiters";
import { clientKey } from "@/lib/server/rate-limit";
import { AnalyzeRequestSchema, parseOrThrow } from "@/lib/validation";

// Upper bound for one analysis, including a live model call with one retry.
export const maxDuration = 60;

// JSON-encoded text can grow (escapes, unicode); leave generous headroom.
const MAX_BODY_BYTES = (LIMITS.resumeMaxChars + LIMITS.jobMaxChars) * 4;

export async function POST(request: Request): Promise<Response> {
  const started = performance.now();
  try {
    assertSameOrigin(request);
    assertContentLength(request, MAX_BODY_BYTES);
    analyzeLimiter.check(clientKey(request));

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) throw new AppError("payload_too_large", "Request body is too large.", 413);
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      throw new AppError("invalid_request", "Request body must be valid JSON.", 400);
    }
    const input = parseOrThrow(AnalyzeRequestSchema, json);

    const report = analyzeResume(input.resumeText, input.jobDescription);
    const result = await generateInsights({
      report,
      resumeText: input.resumeText,
      jobText: input.jobDescription,
      config: getAiConfig(),
      demo: input.demo,
    });

    const body: AnalyzeResponse = {
      report,
      insights: result.insights,
      meta: {
        source: result.source,
        model: result.model,
        redactions: result.redactions,
        warnings: result.warnings,
        durationMs: Math.round(performance.now() - started),
      },
    };
    return Response.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error, { "Cache-Control": "no-store" });
  }
}
