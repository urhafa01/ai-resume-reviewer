import { describe, expect, it } from "vitest";
import { estimateExperienceMonths, parseResume } from "@/lib/analysis/resume";
import { SAMPLE_RESUME } from "@/lib/samples";
import { NOW } from "./support/fixtures";

describe("parseResume", () => {
  it("detects standard sections", () => {
    const kinds = parseResume(SAMPLE_RESUME, NOW).sections.map((s) => s.kind);
    expect(kinds).toEqual(expect.arrayContaining(["header", "summary", "experience", "projects", "education", "skills"]));
  });

  it("extracts bullets and folds wrapped PDF lines back together", () => {
    const resume = parseResume(
      `EXPERIENCE\nEngineer, Acme\n• Migrated the billing service to a new queue, cutting nightly job\nruntime from 4 hours to 25 minutes.\n• Wrote docs.`,
      NOW,
    );
    expect(resume.bullets.map((b) => b.text)).toEqual([
      "Migrated the billing service to a new queue, cutting nightly job runtime from 4 hours to 25 minutes.",
      "Wrote docs.",
    ]);
  });

  it("falls back to sentence lines when a resume has no bullet glyphs", () => {
    const resume = parseResume(`EXPERIENCE\nEngineer, Acme\nBuilt an internal tool that reduced manual reporting work by half.`, NOW);
    expect(resume.bullets).toHaveLength(1);
  });

  it("detects contact signals", () => {
    expect(parseResume(SAMPLE_RESUME, NOW).contact).toEqual({ email: true, phone: true, linkedin: true, portfolio: true });
  });
});

describe("estimateExperienceMonths", () => {
  it("sums ranges and handles 'Present'", () => {
    expect(estimateExperienceMonths("Jan 2025 – Present", NOW)).toBe(24);
    expect(estimateExperienceMonths("Jun 2025 – Aug 2025", NOW)).toBe(3);
  });

  it("merges overlapping roles instead of double counting", () => {
    const months = estimateExperienceMonths("Jan 2020 - Dec 2021\nJun 2021 - Jun 2022", NOW);
    expect(months).toBe(30);
  });

  it("supports numeric and year-only formats", () => {
    expect(estimateExperienceMonths("03/2022 to 02/2023", NOW)).toBe(12);
    expect(estimateExperienceMonths("2019 - 2020", NOW)).toBe(24);
  });

  it("ignores impossible ranges", () => {
    expect(estimateExperienceMonths("2024 - 2020", NOW)).toBe(0);
  });
});
