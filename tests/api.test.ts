import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: async () => {} }));

import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as extractPost } from "@/app/api/extract/route";
import { GET as statusGet } from "@/app/api/status/route";
import { analyzeLimiter, extractLimiter } from "@/lib/server/limiters";
import { LIMITS } from "@/lib/limits";
import { SAMPLE_JOB, SAMPLE_RESUME } from "@/lib/samples";
import type { AnalyzeResponse } from "@/lib/api-types";
import { makePdf } from "./support/fixtures";

const HOST = "reviewer.test";

function jsonRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}/api/analyze`, {
    method: "POST",
    headers: { "content-type": "application/json", host: HOST, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function uploadRequest(file: File, headers: Record<string, string> = {}) {
  const form = new FormData();
  form.append("file", file);
  return new Request(`http://${HOST}/api/extract`, { method: "POST", body: form, headers: { host: HOST, ...headers } });
}

beforeEach(() => {
  analyzeLimiter.reset();
  extractLimiter.reset();
  vi.unstubAllEnvs();
  vi.stubEnv("OPENAI_API_KEY", "");
});

describe("POST /api/analyze", () => {
  it("returns a full report in demo mode without an API key", async () => {
    const response = await analyzePost(jsonRequest({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOB }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = (await response.json()) as AnalyzeResponse;
    expect(body.meta.source).toBe("demo");
    expect(body.report.overall).toBeGreaterThan(0);
    expect(body.insights.actionPlan.length).toBeGreaterThan(0);
    expect(JSON.stringify(body)).not.toMatch(/sk-|OPENAI_API_KEY/);
  });

  it("validates inputs with per-field messages", async () => {
    const response = await analyzePost(jsonRequest({ resumeText: "too short", jobDescription: 42 }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.code).toBe("invalid_request");
    expect(Object.keys(body.error.details.fields)).toEqual(expect.arrayContaining(["resumeText", "jobDescription"]));
  });

  it("rejects malformed JSON", async () => {
    const response = await analyzePost(jsonRequest("{not json"));
    expect(response.status).toBe(400);
    expect((await response.json()).error.message).toMatch(/valid JSON/);
  });

  it("rejects oversized bodies before parsing", async () => {
    const huge = "a".repeat((LIMITS.resumeMaxChars + LIMITS.jobMaxChars) * 4 + 10);
    const response = await analyzePost(jsonRequest({ resumeText: huge, jobDescription: SAMPLE_JOB }));
    expect(response.status).toBe(413);
  });

  it("blocks cross-origin browser requests but allows same-origin ones", async () => {
    const blocked = await analyzePost(
      jsonRequest({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOB }, { origin: "https://evil.example" }),
    );
    expect(blocked.status).toBe(403);
    const allowed = await analyzePost(
      jsonRequest({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOB }, { origin: `https://${HOST}` }),
    );
    expect(allowed.status).toBe(200);
  });

  it("rate limits per client", async () => {
    const statuses: number[] = [];
    for (let i = 0; i <= LIMITS.analyzeRateLimit.limit; i++) {
      const res = await analyzePost(
        jsonRequest({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOB }, { "x-forwarded-for": "203.0.113.9" }),
      );
      statuses.push(res.status);
    }
    expect(statuses.slice(0, -1).every((s) => s === 200)).toBe(true);
    expect(statuses.at(-1)).toBe(429);
    const other = await analyzePost(
      jsonRequest({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOB }, { "x-forwarded-for": "198.51.100.1" }),
    );
    expect(other.status).toBe(200);
  });
});

describe("POST /api/extract", () => {
  it("extracts text from an uploaded PDF", async () => {
    const pdf = await makePdf(SAMPLE_RESUME);
    const response = await extractPost(uploadRequest(new File([pdf], "resume.pdf", { type: "application/pdf" })));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.fileName).toBe("resume.pdf");
    expect(body.text).toContain("Jordan Avery");
  });

  it("rejects a renamed non-PDF file", async () => {
    const response = await extractPost(uploadRequest(new File(["plain text"], "resume.pdf", { type: "application/pdf" })));
    expect(response.status).toBe(415);
  });

  it("requires a file field", async () => {
    const form = new FormData();
    form.append("other", "x");
    const response = await extractPost(new Request(`http://${HOST}/api/extract`, { method: "POST", body: form }));
    expect(response.status).toBe(400);
  });

  it("rejects non-multipart bodies", async () => {
    const response = await extractPost(
      new Request(`http://${HOST}/api/extract`, { method: "POST", body: "x", headers: { "content-type": "text/plain" } }),
    );
    expect(response.status).toBe(400);
  });
});

describe("GET /api/status", () => {
  it("reports demo mode without a key and never exposes the key", async () => {
    const off = await (await statusGet()).json();
    expect(off).toEqual({ aiEnabled: false, model: null });

    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("OPENAI_MODEL", "my-model");
    const on = await statusGet();
    const text = await on.text();
    expect(JSON.parse(text)).toEqual({ aiEnabled: true, model: "my-model" });
    expect(text).not.toContain("sk-test");
  });

  it("honours DEMO_MODE=true even with a key", async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("DEMO_MODE", "true");
    expect((await (await statusGet()).json()).aiEnabled).toBe(false);
  });
});
