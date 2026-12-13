import { describe, expect, it } from "vitest";
import { parseJob } from "@/lib/analysis/job";
import { SAMPLE_JOB } from "@/lib/samples";
import { JOB } from "./support/fixtures";

const importanceOf = (text: string, id: string) => parseJob(text).skills.find((s) => s.id === id)?.importance;

describe("parseJob", () => {
  it("separates required and preferred skills by section", () => {
    expect(importanceOf(JOB, "typescript")).toBe("required");
    expect(importanceOf(JOB, "graphql")).toBe("preferred");
    expect(importanceOf(JOB, "kubernetes")).toBe("preferred");
  });

  it("treats preferred cues inside a line as preferred", () => {
    const text = `Requirements\n- Python required\n- Experience with Terraform is a plus\n- More details here about the job role`;
    expect(importanceOf(text, "python")).toBe("required");
    expect(importanceOf(text, "terraform")).toBe("preferred");
  });

  it("ignores benefits and EEO sections", () => {
    expect(importanceOf(JOB, "python")).toBeUndefined();
  });

  it("promotes a skill mentioned in both contexts to required", () => {
    expect(importanceOf(SAMPLE_JOB, "postgresql")).toBe("required");
  });

  it("does not mistake a short skill line for a section heading", () => {
    const text = `Requirements\nStrong React skills\nNice to have\nVue`;
    expect(importanceOf(text, "react")).toBe("required");
    expect(importanceOf(text, "vue")).toBe("preferred");
  });

  it("reads years required, seniority and title", () => {
    const job = parseJob(JOB);
    expect(job.yearsRequired).toBe(3);
    expect(job.title).toBe("Backend Engineer, Payments");
    expect(parseJob(SAMPLE_JOB).seniority).toBe("intern");
    expect(parseJob("Senior Data Engineer\nWe need Spark.").seniority).toBe("senior");
  });

  it("extracts domain keywords without boilerplate or bigrams across lines", () => {
    const terms = parseJob(SAMPLE_JOB).keywords.map((k) => k.term);
    expect(terms).toContain("payments");
    expect(terms).not.toContain("experience");
    expect(terms).not.toContain("alerting write");
    expect(terms.every((t) => !/\bwe\b|\byou\b/.test(t))).toBe(true);
  });
});
