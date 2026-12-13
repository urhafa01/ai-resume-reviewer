import "server-only";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { OPENAI_TIMEOUT_MS } from "@/lib/config";
import { AppError } from "@/lib/server/errors";
import { buildUserPrompt, SYSTEM_PROMPT } from "./prompt";
import { AiInsightsSchema, type AiInsights } from "./schema";
import type { AnalysisReport } from "@/lib/analysis/types";

export interface OpenAiRequest {
  report: AnalysisReport;
  resumeText: string;
  jobText: string;
  model: string;
}

/** The subset of the SDK we use, so tests can inject a fake client. */
export interface ResponsesClient {
  responses: Pick<OpenAI["responses"], "parse">;
}

let cachedClient: OpenAI | null = null;

function defaultClient(): OpenAI {
  if (!cachedClient) {
    cachedClient = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: OPENAI_TIMEOUT_MS,
      maxRetries: 1,
    });
  }
  return cachedClient;
}

/**
 * Calls the Responses API with a strict structured-output schema. Provider
 * errors are mapped to a single `ai_unavailable` code; the raw provider
 * message is logged server-side but never sent to the browser.
 */
export async function generateOpenAiInsights(
  { report, resumeText, jobText, model }: OpenAiRequest,
  client: ResponsesClient = defaultClient(),
): Promise<AiInsights> {
  try {
    const response = await client.responses.parse({
      model,
      instructions: SYSTEM_PROMPT,
      input: buildUserPrompt(report, resumeText, jobText),
      text: { format: zodTextFormat(AiInsightsSchema, "resume_insights") },
      max_output_tokens: 4_000,
      store: false,
    });
    const parsed = response.output_parsed;
    if (!parsed) throw new Error(`Model returned no parsable output (status: ${response.status ?? "unknown"})`);
    return parsed;
  } catch (error) {
    const status = error instanceof OpenAI.APIError ? error.status : undefined;
    console.error("[openai]", status ?? "", error instanceof Error ? error.message : error);
    const reason =
      status === 401
        ? "The OpenAI API key was rejected."
        : status === 429
          ? "The OpenAI rate limit or quota was reached."
          : "The AI provider did not return a usable response.";
    throw new AppError("ai_unavailable", reason, 502, { providerStatus: status ?? null });
  }
}
