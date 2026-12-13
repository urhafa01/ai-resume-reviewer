import type { AnalyzeResponse, ApiErrorResponse, ExtractResponse, StatusResponse } from "@/lib/api-types";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly status: number,
    public readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

async function handle<T>(response: Response): Promise<T> {
  if (response.ok) return (await response.json()) as T;
  let body: ApiErrorResponse | null = null;
  try {
    body = (await response.json()) as ApiErrorResponse;
  } catch {
    // Non-JSON error (proxy, platform limit). Fall through to a generic message.
  }
  const message =
    body?.error.message ??
    (response.status === 413 ? "The file is too large." : `Request failed (${response.status}). Please try again.`);
  const fields = body?.error.details?.fields as Record<string, string> | undefined;
  throw new ApiError(message, body?.error.code ?? "http_error", response.status, fields);
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch (error) {
    if (init?.signal?.aborted) throw error;
    throw new ApiError("Network error. Check your connection and try again.", "network_error", 0);
  }
  return handle<T>(response);
}

export function fetchStatus(): Promise<StatusResponse> {
  return request<StatusResponse>("/api/status", { cache: "no-store" });
}

export function extractPdf(file: File, signal?: AbortSignal): Promise<ExtractResponse> {
  const form = new FormData();
  form.append("file", file);
  return request<ExtractResponse>("/api/extract", { method: "POST", body: form, signal });
}

export function analyze(
  payload: { resumeText: string; jobDescription: string; demo?: boolean },
  signal?: AbortSignal,
): Promise<AnalyzeResponse> {
  return request<AnalyzeResponse>("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
}
