import { describe, expect, it } from "vitest";
import { findSkills } from "@/lib/analysis/skills";
import { SKILLS } from "@/lib/analysis/taxonomy";

const ids = (text: string) => [...findSkills(text).keys()].sort();

describe("findSkills", () => {
  it("matches aliases to one canonical skill", () => {
    expect(ids("Postgres and psql")).toEqual(["postgresql"]);
    expect(findSkills("Postgres, PostgreSQL").get("postgresql")?.count).toBe(2);
  });

  it("does not confuse Java with JavaScript, or C with C++ and C#", () => {
    expect(ids("JavaScript")).toEqual(["javascript"]);
    expect(ids("C++ and C#")).toEqual(["cpp", "csharp"]);
    expect(ids("Java")).toEqual(["java"]);
  });

  it("matches ambiguous words only in their technical, case-sensitive form", () => {
    expect(ids("Services written in Go")).toContain("go");
    expect(ids("go to market and react quickly")).toEqual([]);
    expect(ids("excel at teamwork")).toEqual([]);
    expect(ids("Built dashboards in React")).toContain("react");
    expect(ids("Spring 2025 semester")).toEqual([]);
  });

  it("handles punctuation inside names and flexible spacing", () => {
    expect(ids("Node.js, Next.js and .NET")).toEqual(["dotnet", "nextjs", "nodejs"]);
    expect(ids("Power-BI dashboards")).toEqual(["powerbi"]);
    expect(ids("CI/CD with GitHub Actions")).toEqual(expect.arrayContaining(["cicd", "git"]));
  });

  it("does not match a skill inside a longer word", () => {
    expect(ids("reactivity and nodes")).toEqual([]);
  });

  it("has unique skill ids", () => {
    const all = SKILLS.map((s) => s.id);
    expect(new Set(all).size).toBe(all.length);
  });
});
