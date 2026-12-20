"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";

/** What the admin configured for AI (GET /api/ai/status). Never holds a key. */
export interface AiStatus {
  enabled: boolean;
  provider: "anthropic" | "openai-compatible" | null;
  /** The host the data goes to, such as "api.anthropic.com" or "ollama:11434". */
  endpoint: string | null;
  /** True when that host is on this machine or the local network. */
  local: boolean;
  models: { fast: string | null; smart: string | null; vision: string | null };
  vision: boolean;
}

/** Changes only when the admin edits the server's settings and restarts it. */
export function useAiStatus() {
  return useQuery({
    queryKey: ["ai-status"],
    queryFn: () => apiClient.get<AiStatus>("/ai/status"),
    staleTime: 60 * 60 * 1000,
  });
}
