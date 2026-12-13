import { connection } from "next/server";
import type { StatusResponse } from "@/lib/api-types";
import { getAiConfig } from "@/lib/config";

/** Tells the UI whether live AI is configured. Never exposes the key itself. */
export async function GET(): Promise<Response> {
  // Read the environment at request time, not at build time.
  await connection();
  const config = getAiConfig();
  const body: StatusResponse = { aiEnabled: config.enabled, model: config.enabled ? config.model : null };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
