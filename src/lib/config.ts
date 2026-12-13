/** Server-side configuration. Client components import `./limits` instead. */
import "server-only";

export { LIMITS } from "./limits";

export const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini";
/** Per-attempt timeout; with one retry this stays inside the route's 60 s maxDuration. */
export const OPENAI_TIMEOUT_MS = 25_000;

export interface AiConfig {
  enabled: boolean;
  model: string;
}

/**
 * Reads AI configuration from the server environment. The API key itself is
 * never returned from here, so it cannot leak into a response by accident.
 */
export function getAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const key = env.OPENAI_API_KEY?.trim();
  const forcedDemo = env.DEMO_MODE === "true";
  return {
    enabled: Boolean(key) && !forcedDemo,
    model: env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
  };
}
