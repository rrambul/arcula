import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import {
  type AiCompleteOptions,
  type AiCompleteWithImageOptions,
  type AiCompleteWithToolsOptions,
  type AiCompletionResult,
  type AiProviderInfo,
  type IAiProvider,
} from "./ai-provider.interface";

/** The real provider the cache wraps: Anthropic or OpenAI-compatible, per AI_PROVIDER. */
export const AI_BACKEND = Symbol("AiBackend");

/**
 * Safety bounds for the in-memory completion cache. The cache KEY already
 * encodes the full request (role + system + messages), so a hit means the
 * inputs are byte-identical — i.e. the underlying data hasn't changed. The TTL
 * is just a backstop; size is capped to bound memory (oldest evicted first).
 */
const TTL_MS = 1000 * 60 * 60 * 6; // 6h
const MAX_ENTRIES = 500;

const ZERO_USAGE = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
};

/**
 * Wraps the real AI provider and memoizes single-shot `complete()` calls by a
 * hash of their inputs. Re-generating an AI insight/score/etc. when nothing has
 * changed returns the stored result instantly without calling the model — "if
 * there's no change, there's no recompute". Conversational tool-use (chat) and
 * vision (receipt scans) are never cached; they pass straight through.
 */
@Injectable()
export class CachingAiProvider implements IAiProvider {
  private readonly cache = new Map<string, { value: AiCompletionResult; expires: number }>();

  constructor(@Inject(AI_BACKEND) private readonly delegate: IAiProvider) {}

  isEnabled(): boolean {
    return this.delegate.isEnabled();
  }

  info(): AiProviderInfo {
    return this.delegate.info();
  }

  async complete(options: AiCompleteOptions): Promise<AiCompletionResult> {
    const key = this.keyFor(options);
    const hit = this.cache.get(key);
    if (hit && hit.expires > Date.now()) {
      // Served from cache — no tokens were spent on this request.
      return { text: hit.value.text, usage: { ...ZERO_USAGE } };
    }
    const value = await this.delegate.complete(options);
    this.store(key, value);
    return value;
  }

  completeWithTools(options: AiCompleteWithToolsOptions): Promise<AiCompletionResult> {
    return this.delegate.completeWithTools(options);
  }

  completeWithImage(options: AiCompleteWithImageOptions): Promise<AiCompletionResult> {
    return this.delegate.completeWithImage(options);
  }

  /** Stable hash of the semantic inputs (cacheSystem is a transport hint only). */
  private keyFor(options: AiCompleteOptions): string {
    const { role, system, messages, maxTokens, jsonSchema } = options;
    return createHash("sha256")
      .update(JSON.stringify({ role, system, messages, maxTokens, jsonSchema }))
      .digest("hex");
  }

  private store(key: string, value: AiCompletionResult): void {
    // Refresh position so eviction is roughly least-recently-written.
    this.cache.delete(key);
    if (this.cache.size >= MAX_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { value, expires: Date.now() + TTL_MS });
  }
}
