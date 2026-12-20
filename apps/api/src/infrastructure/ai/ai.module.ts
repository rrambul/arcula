import { Module } from "@nestjs/common";
import { AI_PROVIDER } from "./ai-provider.interface";
import { AnthropicAiProvider } from "./anthropic-ai.provider";
import { CachingAiProvider } from "./caching-ai.provider";

/**
 * Binds the swappable AI provider, wrapped in a caching decorator that memoizes
 * single-shot completions by input hash (so unchanged data doesn't re-call the
 * model). To use a different vendor, implement IAiProvider in a new adapter and
 * swap `AnthropicAiProvider` below. Models are configured per-role via env vars.
 */
@Module({
  providers: [AnthropicAiProvider, { provide: AI_PROVIDER, useClass: CachingAiProvider }],
  exports: [AI_PROVIDER],
})
export class AiModule {}
