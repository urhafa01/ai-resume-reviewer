import { tokenize } from "@/lib/analysis/text";
import type { AiInsights, BulletRewrite, Insights } from "./schema";

const LIST_LIMITS = { strengths: 4, gaps: 5, bulletRewrites: 5, actionPlan: 6 } as const;

function numbersOutsidePlaceholders(text: string): string[] {
  const withoutPlaceholders = text.replace(/\[[^\]]*\]/g, " ");
  return withoutPlaceholders.match(/\d+(?:[.,]\d+)?/g) ?? [];
}

/**
 * Flags rewrites that state a number the candidate never wrote. A resume
 * reviewer that invents "increased revenue by 40%" is worse than useless, so
 * the UI marks these for the user to verify instead of trusting them.
 */
export function introducesUnverifiedNumbers(original: string, rewrite: string): boolean {
  const known = new Set(numbersOutsidePlaceholders(original));
  return numbersOutsidePlaceholders(rewrite).some((n) => !known.has(n));
}

/** Token overlap used to confirm a quoted "original" bullet really is in the resume. */
function overlap(a: string, b: string): number {
  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  if (ta.size === 0) return 0;
  let shared = 0;
  for (const token of ta) if (tb.has(token)) shared += 1;
  return shared / ta.size;
}

/**
 * Post-processes model output: trims lists to their limits, drops rewrites of
 * bullets that do not exist in the resume, snaps each "original" to the real
 * bullet text, and marks rewrites with unverified numbers.
 */
export function groundInsights(raw: AiInsights, resumeBullets: string[]): Insights {
  const rewrites: BulletRewrite[] = [];
  const used = new Set<string>();

  for (const item of raw.bulletRewrites) {
    let best: string | null = null;
    let bestScore = 0;
    for (const bullet of resumeBullets) {
      const score = overlap(item.original, bullet);
      if (score > bestScore) {
        best = bullet;
        bestScore = score;
      }
    }
    if (!best || bestScore < 0.6 || used.has(best) || !item.rewrite.trim()) continue;
    used.add(best);
    rewrites.push({
      original: best,
      rewrite: item.rewrite.trim(),
      rationale: item.rationale.trim(),
      needsVerification: introducesUnverifiedNumbers(best, item.rewrite),
    });
    if (rewrites.length >= LIST_LIMITS.bulletRewrites) break;
  }

  return {
    headline: raw.headline.trim(),
    strengths: raw.strengths.map((s) => s.trim()).filter(Boolean).slice(0, LIST_LIMITS.strengths),
    gaps: raw.gaps.slice(0, LIST_LIMITS.gaps),
    bulletRewrites: rewrites,
    tailoredSummary: raw.tailoredSummary.trim(),
    actionPlan: raw.actionPlan.slice(0, LIST_LIMITS.actionPlan),
  };
}
