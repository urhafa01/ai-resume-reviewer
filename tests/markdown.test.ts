import { describe, expect, it } from "vitest";
import { generateDemoInsights } from "@/lib/ai/demo";
import { groundInsights } from "@/lib/ai/grounding";
import { analyzeResume } from "@/lib/analysis/score";
import { reportToMarkdown } from "@/lib/report-markdown";
import { SAMPLE_JOB, SAMPLE_RESUME } from "@/lib/samples";
import { NOW } from "./support/fixtures";

describe("reportToMarkdown", () => {
  it("renders every section of the report", () => {
    const report = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    const insights = groundInsights(generateDemoInsights(report), report.bullets.map((b) => b.text));
    const md = reportToMarkdown(
      { report, insights, meta: { source: "demo", model: null, redactions: 0, warnings: [], durationMs: 10 } },
      NOW,
    );
    expect(md).toContain(`**Fit score: ${report.overall}/100`);
    for (const heading of ["## Score breakdown", "## Skills", "## Action plan", "## Bullet rewrites", "## Methodology"]) {
      expect(md).toContain(heading);
    }
    expect(md).toContain("| Required skills | 40% |");
    expect(md).toContain("Generated 2026-12-13");
  });
});
