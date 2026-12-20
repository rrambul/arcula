import type { AiModelRole, AiProviderInfo } from "./ai-provider.interface";

/** Claude models used when the admin picks Anthropic without naming models. */
export const ANTHROPIC_DEFAULT_MODELS: Record<AiModelRole, string> = {
  fast: "claude-haiku-5-5",
  smart: "claude-sonnet-5-5",
  vision: "claude-sonnet-5-5",
};

const ANTHROPIC_ENDPOINT = "https://api.anthropic.com";

export interface AiSettings {
  provider: "anthropic" | "openai-compatible" | null;
  /** The API root, such as http://ollama:11434/v1. */
  baseUrl: string | null;
  apiKey: string | null;
  models: Record<AiModelRole, string | null>;
}

type Get = (key: string) => string | undefined;

const read = (get: Get, key: string): string | null => get(key)?.trim() || null;

/**
 * Reads the AI settings. AI is off unless `AI_PROVIDER` names a provider and
 * that provider has what it needs: an install sends nothing anywhere until the
 * admin chooses to.
 *
 * - `anthropic`: `ANTHROPIC_API_KEY` (or `AI_API_KEY`); models default to Claude.
 * - `openai-compatible`: `AI_BASE_URL` and `AI_MODEL` (or one `AI_MODEL_<ROLE>`
 *   per role); `AI_API_KEY` when the server wants one. Vision only with
 *   `AI_MODEL_VISION`, since most local models cannot read images.
 */
export function readAiSettings(get: Get): AiSettings {
  const off: AiSettings = {
    provider: null,
    baseUrl: null,
    apiKey: null,
    models: { fast: null, smart: null, vision: null },
  };
  const provider = read(get, "AI_PROVIDER")?.toLowerCase();

  if (provider === "anthropic") {
    const apiKey = read(get, "ANTHROPIC_API_KEY") ?? read(get, "AI_API_KEY");
    if (!apiKey) return off;
    return {
      provider: "anthropic",
      baseUrl: ANTHROPIC_ENDPOINT,
      apiKey,
      models: {
        fast: read(get, "AI_MODEL_FAST") ?? ANTHROPIC_DEFAULT_MODELS.fast,
        smart: read(get, "AI_MODEL_SMART") ?? ANTHROPIC_DEFAULT_MODELS.smart,
        vision: read(get, "AI_MODEL_VISION") ?? ANTHROPIC_DEFAULT_MODELS.vision,
      },
    };
  }

  if (provider === "openai-compatible") {
    const baseUrl = read(get, "AI_BASE_URL")?.replace(/\/+$/, "") ?? null;
    const fallback = read(get, "AI_MODEL");
    const fast = read(get, "AI_MODEL_FAST") ?? fallback;
    const smart = read(get, "AI_MODEL_SMART") ?? fallback;
    if (!baseUrl || !fast || !smart) return off;
    return {
      provider: "openai-compatible",
      baseUrl,
      apiKey: read(get, "AI_API_KEY"),
      models: { fast, smart, vision: read(get, "AI_MODEL_VISION") },
    };
  }

  return off;
}

/**
 * True for this machine and private networks, including a compose service
 * name ("ollama") or an mDNS name ("nas.local"): nothing sent there leaves
 * the household.
 */
export function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host === "::1" || host === "host.docker.internal") return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".lan")) return true;
  if (!host.includes(".") && !host.includes(":")) return true;
  const ipv4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  // IPv6 unique-local (fc00::/7) and link-local (fe80::/10).
  return /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host);
}

export function describeAi(settings: AiSettings): AiProviderInfo {
  if (!settings.provider || !settings.baseUrl) {
    return {
      enabled: false,
      provider: null,
      endpoint: null,
      local: false,
      models: settings.models,
      vision: false,
    };
  }
  const url = new URL(settings.baseUrl);
  return {
    enabled: true,
    provider: settings.provider,
    endpoint: url.host,
    local: isLocalHost(url.hostname),
    models: settings.models,
    vision: settings.models.vision !== null,
  };
}
