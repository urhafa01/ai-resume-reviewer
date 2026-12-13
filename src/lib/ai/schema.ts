import { z } from "zod";

/**
 * Structured output contract for the model. Every field is required and no
 * length constraints are encoded, because strict JSON-schema mode rejects
 * some of them; list lengths are enforced after parsing instead.
 */
export const AiInsightsSchema = z.object({
  headline: z.string().describe("One sentence, plain-language verdict on fit for this specific role."),
  strengths: z.array(z.string()).describe("2-4 specific strengths, each grounded in resume evidence."),
  gaps: z
    .array(
      z.object({
        area: z.string().describe("Skill or area the job needs."),
        whyItMatters: z.string().describe("Why this posting cares, citing the job description."),
        howToAddress: z
          .string()
          .describe("Honest next step: surface existing evidence if the candidate has it, otherwise how to build it."),
      }),
    )
    .describe("Up to 5 most important gaps, highest impact first."),
  bulletRewrites: z
    .array(
      z.object({
        original: z.string().describe("The exact bullet from the resume, copied verbatim."),
        rewrite: z
          .string()
          .describe("Improved bullet. Never invent numbers; use [bracketed placeholders] for metrics the candidate must fill in."),
        rationale: z.string().describe("What changed and why, in one sentence."),
      }),
    )
    .describe("Rewrites for up to 5 of the weakest bullets."),
  tailoredSummary: z
    .string()
    .describe("A 2-3 sentence professional summary for this role, using only facts from the resume."),
  actionPlan: z
    .array(
      z.object({
        title: z.string(),
        detail: z.string(),
        impact: z.enum(["high", "medium", "low"]),
        effort: z.enum(["quick", "moderate", "significant"]),
      }),
    )
    .describe("3-6 prioritised actions, highest impact first."),
});

export type AiInsights = z.infer<typeof AiInsightsSchema>;

export interface BulletRewrite {
  original: string;
  rewrite: string;
  rationale: string;
  /** True when the rewrite contains a number that is neither in the original nor a placeholder. */
  needsVerification: boolean;
}

/** Insights after grounding checks, as returned to the client. */
export interface Insights extends Omit<AiInsights, "bulletRewrites"> {
  bulletRewrites: BulletRewrite[];
}

/** Where the insights came from: the live model, or the rule-based demo engine. */
export type InsightSource = "openai" | "demo";
