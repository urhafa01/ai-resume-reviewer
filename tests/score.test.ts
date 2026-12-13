import { describe, expect, it } from "vitest";
import { analyzeResume, combineComponents, scoreBand, SCORING_MODEL, STATUS_CREDIT } from "@/lib/analysis/score";
import { SAMPLE_JOB, SAMPLE_RESUME } from "@/lib/samples";
import { JOB, NOW, STRONG_RESUME, WEAK_RESUME } from "./support/fixtures";

describe("scoring model", () => {
  it("publishes weights that sum to 100", () => {
    expect(SCORING_MODEL.reduce((sum, m) => sum + m.weight, 0)).toBe(100);
  });

  it("orders evidence credit from demonstrated to missing", () => {
    expect(STATUS_CREDIT.demonstrated).toBeGreaterThan(STATUS_CREDIT.claimed);
    expect(STATUS_CREDIT.claimed).toBeGreaterThan(STATUS_CREDIT.transferable);
    expect(STATUS_CREDIT.missing).toBe(0);
  });

  it("redistributes the weight of components that do not apply", () => {
    const { components, overall } = combineComponents([
      { id: "requiredSkills", score: 100, summary: "" },
      { id: "preferredSkills", score: null, summary: "" },
      { id: "keywords", score: 100, summary: "" },
      { id: "impact", score: 100, summary: "" },
      { id: "experience", score: null, summary: "" },
      { id: "structure", score: 100, summary: "" },
    ]);
    const applicable = components.filter((c) => c.score !== null);
    expect(applicable.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(100, 0);
    expect(components.find((c) => c.id === "preferredSkills")?.weight).toBe(0);
    expect(overall).toBe(100);
  });

  it("clamps out-of-range component scores", () => {
    const { overall } = combineComponents(SCORING_MODEL.map((m) => ({ id: m.id, score: 150, summary: "" })));
    expect(overall).toBe(100);
  });

  it("maps scores to bands at the documented thresholds", () => {
    expect([85, 84, 70, 69, 50, 49].map(scoreBand)).toEqual(["excellent", "strong", "strong", "moderate", "moderate", "weak"]);
  });
});

describe("analyzeResume", () => {
  it("is deterministic", () => {
    const a = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    const b = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    expect(a).toEqual(b);
  });

  it("produces an overall score that reconciles with component points", () => {
    const report = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    const points = report.components.reduce((s, c) => s + c.points, 0);
    expect(Math.abs(points - report.overall)).toBeLessThanOrEqual(0.5);
    expect(report.overall).toBeGreaterThanOrEqual(0);
    expect(report.overall).toBeLessThanOrEqual(100);
  });

  it("ranks a well-matched resume above a poorly matched one", () => {
    const strong = analyzeResume(STRONG_RESUME, JOB, { now: NOW });
    const weak = analyzeResume(WEAK_RESUME, JOB, { now: NOW });
    expect(strong.overall).toBeGreaterThan(70);
    expect(weak.overall).toBeLessThan(30);
    expect(strong.band === "strong" || strong.band === "excellent").toBe(true);
  });

  it("distinguishes demonstrated, listed-only and transferable skills", () => {
    const report = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    const status = (id: string) => report.skills.find((s) => s.id === id)?.status;
    expect(status("typescript")).toBe("demonstrated");
    expect(status("docker")).toBe("claimed");
    expect(status("postgresql")).toBe("transferable");
    expect(report.skills.find((s) => s.id === "postgresql")?.transferableFrom).toContain("MySQL");
    expect(status("graphql")).toBe("missing");
  });

  it("quotes evidence without bullet glyphs", () => {
    const report = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    const evidence = report.skills.map((s) => s.evidence).filter(Boolean) as string[];
    expect(evidence.length).toBeGreaterThan(0);
    expect(evidence.every((e) => !/^[•\-*]\s/.test(e))).toBe(true);
  });

  it("scores experience against the years required", () => {
    const report = analyzeResume(STRONG_RESUME, JOB, { now: NOW });
    expect(report.resume.yearsExperience).toBeCloseTo(5, 0);
    expect(report.components.find((c) => c.id === "experience")?.score).toBe(100);
    const weak = analyzeResume(WEAK_RESUME, JOB, { now: NOW });
    expect(weak.components.find((c) => c.id === "experience")?.score).toBeLessThan(100);
  });

  it("marks experience as not applicable when the posting gives no requirement", () => {
    const job = "Backend Engineer\nRequirements\n- TypeScript and Node.js\n- PostgreSQL\n- Clear communication with the team";
    const report = analyzeResume(STRONG_RESUME, job, { now: NOW });
    const experience = report.components.find((c) => c.id === "experience");
    expect(experience?.score).toBeNull();
    expect(experience?.weight).toBe(0);
  });

  it("lists resume skills the posting does not ask for", () => {
    const report = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });
    expect(report.additionalSkills).toEqual(expect.arrayContaining(["Python", "Flask"]));
    expect(report.additionalSkills).not.toContain("TypeScript");
  });
});
