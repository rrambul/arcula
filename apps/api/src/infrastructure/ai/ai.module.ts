import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AI_PROVIDER, type IAiProvider } from "./ai-provider.interface";
import { AnthropicAiProvider } from "./anthropic-ai.provider";
import { OpenAiCompatibleAiProvider } from "./openai-compatible-ai.provider";
import { AI_BACKEND, CachingAiProvider } from "./caching-ai.provider";
import { readAiSettings } from "./ai-settings";

/**
 * Binds the AI provider the admin chose with `AI_PROVIDER` (off when unset),
 * wrapped in a caching decorator that memoizes single-shot completions by
 * input hash (so unchanged data doesn't re-call the model). Models are
 * configured per role via env vars; see ai-settings.ts.
 */
@Module({
  providers: [
    {
      provide: AI_BACKEND,
      inject: [ConfigService],
      useFactory: (config: ConfigService): IAiProvider =>
        readAiSettings((key) => config.get<string>(key)).provider === "openai-compatible"
          ? new OpenAiCompatibleAiProvider(config)
          : new AnthropicAiProvider(config),
    },
    { provide: AI_PROVIDER, useClass: CachingAiProvider },
  ],
  exports: [AI_PROVIDER],
})
export class AiModule {}
