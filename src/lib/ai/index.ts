import "server-only";
import type { AnalysisReport } from "@/lib/analysis/types";
import type { AiConfig } from "@/lib/config";
import { AppError } from "@/lib/server/errors";
import { redactPii } from "@/lib/server/redact";
import { generateDemoInsights } from "./demo";
import { groundInsights } from "./grounding";
import { generateOpenAiInsights, type ResponsesClient } from "./openai";
import type { InsightSource, Insights } from "./schema";

export interface InsightResult {
  insights: Insights;
  source: InsightSource;
  model: string | null;
  /** Number of PII tokens removed before the text was sent to the model. */
  redactions: number;
  warnings: string[];
}

export interface InsightRequest {
  report: AnalysisReport;
  resumeText: string;
  jobText: string;
  config: AiConfig;
  /** Forces rule-based insights even when a key is configured. */
  demo?: boolean;
  client?: ResponsesClient;
}

/**
 * Chooses the insight provider. Live AI failures degrade to the rule-based
 * engine with a visible warning instead of failing the whole analysis: the
 * deterministic score is still valid without the model.
 */
export async function generateInsights(request: InsightRequest): Promise<InsightResult> {
  const { report, config } = request;
  const bullets = report.bullets.map((b) => b.text);
  const demo = (warnings: string[] = []): InsightResult => ({
    insights: groundInsights(generateDemoInsights(report), bullets),
    source: "demo",
    model: null,
    redactions: 0,
    warnings,
  });

  if (!config.enabled || request.demo) return demo();

  const resume = redactPii(request.resumeText);
  const job = redactPii(request.jobText);
  try {
    const raw = await generateOpenAiInsights(
      { report, resumeText: resume.text, jobText: job.text, model: config.model },
      request.client,
    );
    return {
      insights: groundInsights(raw, bullets),
      source: "openai",
      model: config.model,
      redactions: resume.redactions + job.redactions,
      warnings: [],
    };
  } catch (error) {
    if (error instanceof AppError && error.code === "ai_unavailable") {
      return demo([`${error.message} Showing rule-based insights instead; the score is unaffected.`]);
    }
    throw error;
  }
}
