import type { InsightSource, Insights } from "./ai/schema";
import type { AnalysisReport } from "./analysis/types";

/** Shapes shared by the route handlers and the browser client. */
export interface AnalyzeResponse {
  report: AnalysisReport;
  insights: Insights;
  meta: {
    source: InsightSource;
    model: string | null;
    redactions: number;
    warnings: string[];
    durationMs: number;
  };
}

export interface ExtractResponse {
  text: string;
  pages: number;
  pagesRead: number;
  characters: number;
  fileName: string;
}

export interface StatusResponse {
  aiEnabled: boolean;
  model: string | null;
}

export interface ApiErrorResponse {
  error: { code: string; message: string; details?: Record<string, unknown> };
}
