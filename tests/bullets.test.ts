import { describe, expect, it } from "vitest";
import { assessBullet, BULLET_RUBRIC } from "@/lib/analysis/bullets";

const assess = (text: string) => assessBullet({ text, section: "experience" });

describe("assessBullet", () => {
  it("gives full marks to a quantified, action-led bullet", () => {
    const result = assess("Reduced p95 API latency from 820ms to 310ms by adding Redis caching to the order service.");
    expect(result.score).toBe(100);
    expect(result.issues).toEqual([]);
  });

  it("penalises passive filler, missing metrics and short bullets", () => {
    const result = assess("Responsible for testing.");
    expect(result.issues).toEqual(expect.arrayContaining(["no-action-verb", "no-metric", "too-short", "weak-phrase"]));
    expect(result.score).toBe(BULLET_RUBRIC.noFirstPerson);
  });

  it("flags first person and overly long bullets", () => {
    const long = `Built ${"a very long description of the work ".repeat(6)}for 20 users`;
    expect(assess(long).issues).toContain("too-long");
    expect(assess("I built a scheduling tool used by 30 nurses across two hospital wards.").issues).toContain("first-person");
  });

  it("recognises money, percentages and scale words as metrics", () => {
    expect(assess("Saved $40k a year by renegotiating cloud contracts with three vendors.").checks.quantified).toBe(true);
    expect(assess("Grew newsletter signups by 25% through a redesigned onboarding flow.").checks.quantified).toBe(true);
    expect(assess("Supported thousands of daily users with a redesigned onboarding flow.").checks.quantified).toBe(true);
  });

  it("keeps the rubric summing to 100", () => {
    expect(Object.values(BULLET_RUBRIC).reduce((a, b) => a + b, 0)).toBe(100);
  });
});
