import type { AnalyzeResponse } from "./api-types";
import { ISSUE_LABELS } from "./analysis/bullets";
import { SCORING_MODEL } from "./analysis/score";
import type { SkillStatus } from "./analysis/types";

const STATUS_LABEL: Record<SkillStatus, string> = {
  demonstrated: "Demonstrated",
  claimed: "Listed only",
  transferable: "Transferable",
  missing: "Missing",
};

/** Renders the full analysis as Markdown, for download or pasting into notes. */
export function reportToMarkdown({ report, insights, meta }: AnalyzeResponse, generatedAt = new Date()): string {
  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);

  push(`# Resume fit report${report.job.title ? `: ${report.job.title}` : ""}`, "");
  push(`**Fit score: ${report.overall}/100 (${report.band})** · scoring model \`${report.modelVersion}\``);
  push(
    `Generated ${generatedAt.toISOString().slice(0, 10)} · insights: ${meta.source === "openai" ? `OpenAI ${meta.model}` : "rule-based demo"}`,
    "",
  );
  push(`> ${insights.headline}`, "");

  push("## Score breakdown", "", "| Component | Weight | Score | Points |", "|---|---:|---:|---:|");
  for (const c of report.components) {
    push(`| ${c.label} | ${c.weight}% | ${c.score === null ? "n/a" : c.score} | ${c.points} |`);
  }
  push("", ...report.components.map((c) => `- **${c.label}:** ${c.summary}`), "");

  push("## Skills", "");
  for (const importance of ["required", "preferred"] as const) {
    const skills = report.skills.filter((s) => s.importance === importance);
    if (skills.length === 0) continue;
    push(`### ${importance === "required" ? "Required" : "Preferred"}`, "");
    for (const s of skills) {
      const extra = s.transferableFrom ? ` (related: ${s.transferableFrom})` : "";
      push(`- ${STATUS_LABEL[s.status]}: **${s.name}**${extra}`);
    }
    push("");
  }

  const missingKeywords = report.keywords.filter((k) => !k.present).map((k) => k.term);
  if (missingKeywords.length) push("## Missing keywords", "", missingKeywords.join(", "), "");

  if (insights.strengths.length) push("## Strengths", "", ...insights.strengths.map((s) => `- ${s}`), "");
  if (insights.gaps.length) {
    push("## Gaps", "");
    for (const g of insights.gaps) push(`- **${g.area}** — ${g.whyItMatters} ${g.howToAddress}`);
    push("");
  }
  if (insights.actionPlan.length) {
    push("## Action plan", "");
    insights.actionPlan.forEach((a, i) => push(`${i + 1}. **${a.title}** (impact: ${a.impact}, effort: ${a.effort}) — ${a.detail}`));
    push("");
  }
  if (insights.bulletRewrites.length) {
    push("## Bullet rewrites", "");
    for (const r of insights.bulletRewrites) {
      push(`- Before: ${r.original}`, `  - After: ${r.rewrite}${r.needsVerification ? " _(verify the numbers)_" : ""}`, `  - Why: ${r.rationale}`);
    }
    push("");
  }
  push("## Tailored summary", "", insights.tailoredSummary, "");

  const weak = report.bullets.filter((b) => b.issues.length > 0);
  if (weak.length) {
    push("## Bullet checks", "");
    for (const b of weak) push(`- [${b.score}] ${b.text}`, ...b.issues.map((i) => `  - ${ISSUE_LABELS[i]}`));
    push("");
  }

  push("## Methodology", "", ...SCORING_MODEL.map((m) => `- **${m.label} (${m.weight}%)** — ${m.description}`), "");
  return lines.join("\n");
}
