import OpenAI from "openai";
import { describe, expect, it } from "vitest";
import { generateOpenAiInsights } from "@/lib/ai/openai";
import { AiInsightsSchema, type AiInsights } from "@/lib/ai/schema";
import { analyzeResume } from "@/lib/analysis/score";
import { AppError } from "@/lib/server/errors";
import { SAMPLE_JOB, SAMPLE_RESUME } from "@/lib/samples";
import { NOW } from "./support/fixtures";

/**
 * Drives the real OpenAI SDK against a stubbed fetch. This verifies the
 * structured-output JSON schema the SDK derives from our Zod schema and the
 * SDK's parsing of a Responses API payload, without a network call or key.
 */
const report = analyzeResume(SAMPLE_RESUME, SAMPLE_JOB, { now: NOW });

const insights: AiInsights = {
  headline: "Good fit.",
  strengths: ["A"],
  gaps: [],
  bulletRewrites: [],
  tailoredSummary: "Summary.",
  actionPlan: [{ title: "T", detail: "D", impact: "high", effort: "quick" }],
};

function responsePayload(text: string) {
  return {
    id: "resp_test",
    object: "response",
    created_at: 0,
    status: "completed",
    model: "test-model",
    output: [
      {
        type: "message",
        id: "msg_test",
        role: "assistant",
        status: "completed",
        content: [{ type: "output_text", text, annotations: [] }],
      },
    ],
    usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
  };
}

function clientWith(handler: (body: Record<string, unknown>) => Response) {
  const requests: Array<Record<string, unknown>> = [];
  const client = new OpenAI({
    apiKey: "sk-test-not-real",
    maxRetries: 0,
    fetch: async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      requests.push(body);
      return handler(body);
    },
  });
  return { client, requests };
}

describe("OpenAI SDK integration", () => {
  it("sends a strict JSON schema and parses the structured response", async () => {
    const { client, requests } = clientWith(() => Response.json(responsePayload(JSON.stringify(insights))));
    const result = await generateOpenAiInsights({ report, resumeText: "resume", jobText: "job", model: "test-model" }, client);

    expect(result).toEqual(insights);
    const body = requests[0] as { text: { format: { type: string; strict: boolean; schema: { required: string[] } } }; store: boolean };
    expect(body.text.format.type).toBe("json_schema");
    expect(body.text.format.strict).toBe(true);
    expect(body.text.format.schema.required).toEqual(Object.keys(AiInsightsSchema.shape));
    expect(body.store).toBe(false);
  });

  it("maps an invalid key to a safe ai_unavailable error", async () => {
    const { client } = clientWith(() =>
      Response.json({ error: { message: "Incorrect API key provided: sk-...", type: "invalid_request_error" } }, { status: 401 }),
    );
    const original = console.error;
    console.error = () => {};
    try {
      const error = await generateOpenAiInsights({ report, resumeText: "r", jobText: "j", model: "m" }, client).catch((e) => e);
      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe("ai_unavailable");
      expect(error.message).toBe("The OpenAI API key was rejected.");
      expect(error.message).not.toContain("sk-");
    } finally {
      console.error = original;
    }
  });

  it("rejects output that does not match the schema", async () => {
    const { client } = clientWith(() => Response.json(responsePayload(JSON.stringify({ headline: 1 }))));
    const original = console.error;
    console.error = () => {};
    try {
      await expect(generateOpenAiInsights({ report, resumeText: "r", jobText: "j", model: "m" }, client)).rejects.toMatchObject({
        code: "ai_unavailable",
      });
    } finally {
      console.error = original;
    }
  });
});
