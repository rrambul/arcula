import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  AiCompleteOptions,
  AiCompleteWithImageOptions,
  AiCompleteWithToolsOptions,
  AiCompletionResult,
  AiJsonSchema,
  AiModelRole,
  AiProviderInfo,
  AiStopReason,
  AiUsage,
  IAiProvider,
} from "./ai-provider.interface";
import { describeAi, readAiSettings, type AiSettings } from "./ai-settings";

/** The Chat Completions shapes this adapter reads and sends. */
interface ChatToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

type ChatContentPart =
  { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

type ChatMessage =
  | { role: "system" | "user"; content: string | ChatContentPart[] }
  | { role: "assistant"; content: string | null; tool_calls?: ChatToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

interface ChatResponse {
  choices?: {
    message?: { content?: string | null; tool_calls?: ChatToolCall[] };
    finish_reason?: string | null;
  }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  /** Some servers (OpenRouter) report a failure as HTTP 200 with this and no choices. */
  error?: { message?: string };
}

/** Local models can take minutes on modest hardware; this bounds one request. */
const REQUEST_TIMEOUT_MS = 5 * 60_000;

const zeroUsage = (): AiUsage => ({
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheCreationTokens: 0,
});

/**
 * Any server that speaks the OpenAI Chat Completions API: Ollama, LM Studio,
 * vLLM, llama.cpp, OpenRouter. With a local server, no financial data leaves
 * the household. Plain fetch, no SDK: the API surface used here is small.
 */
@Injectable()
export class OpenAiCompatibleAiProvider implements IAiProvider {
  private readonly logger = new Logger(OpenAiCompatibleAiProvider.name);
  private readonly settings: AiSettings;

  constructor(
    config: ConfigService,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {
    this.settings = readAiSettings((key) => config.get<string>(key));
    if (this.settings.provider !== "openai-compatible") {
      this.logger.log("AI is off: set AI_PROVIDER, AI_BASE_URL and AI_MODEL to turn it on");
    }
  }

  isEnabled(): boolean {
    return this.settings.provider === "openai-compatible";
  }

  info(): AiProviderInfo {
    return describeAi(this.isEnabled() ? this.settings : { ...this.settings, provider: null });
  }

  async complete(options: AiCompleteOptions): Promise<AiCompletionResult> {
    const messages: ChatMessage[] = [
      ...(options.system ? [{ role: "system" as const, content: options.system }] : []),
      ...options.messages.map((m) => ({ role: m.role, content: m.content })),
    ];
    const response = await this.chat(
      options.role,
      messages,
      options.maxTokens,
      undefined,
      options.jsonSchema,
    );
    const choice = response.choices?.[0];
    return {
      text: choice?.message?.content ?? "",
      usage: usageOf(response),
      stopReason: stopOf(choice?.finish_reason),
    };
  }

  async completeWithTools(options: AiCompleteWithToolsOptions): Promise<AiCompletionResult> {
    const maxIterations = options.maxIterations ?? 6;
    const tools = options.tools.map((t) => ({
      type: "function" as const,
      function: { name: t.name, description: t.description, parameters: t.inputSchema },
    }));
    const messages: ChatMessage[] = [
      ...(options.system ? [{ role: "system" as const, content: options.system }] : []),
      ...options.messages.map((m) => ({ role: m.role, content: m.content })),
    ];
    const usage = zeroUsage();
    let lastText = "";

    for (let i = 0; i < maxIterations; i++) {
      const response = await this.chat(options.role, messages, options.maxTokens, tools);
      const total = usageOf(response);
      usage.inputTokens += total.inputTokens;
      usage.outputTokens += total.outputTokens;

      const choice = response.choices?.[0];
      lastText = choice?.message?.content ?? "";
      // As with Anthropic: a reply cut off at the token cap may hold half a tool call.
      if (choice?.finish_reason === "length") {
        return { text: lastText, usage, stopReason: "truncated" };
      }
      const calls = choice?.message?.tool_calls ?? [];
      if (calls.length === 0) return { text: lastText, usage, stopReason: "complete" };

      messages.push({
        role: "assistant",
        content: choice?.message?.content ?? null,
        tool_calls: calls,
      });
      for (const call of calls) {
        let result: string;
        try {
          result = await options.executeTool(
            call.function.name,
            parseArguments(call.function.arguments),
          );
        } catch (err) {
          result = `Error: ${err instanceof Error ? err.message : "tool failed"}`;
        }
        messages.push({ role: "tool", tool_call_id: call.id, content: result });
      }
    }
    return { text: lastText, usage, stopReason: "max_iterations" };
  }

  async completeWithImage(options: AiCompleteWithImageOptions): Promise<AiCompletionResult> {
    if (!this.settings.models.vision) {
      throw new ServiceUnavailableException("No vision model is configured");
    }
    const messages: ChatMessage[] = [
      ...(options.system ? [{ role: "system" as const, content: options.system }] : []),
      {
        role: "user",
        content: [
          {
            type: "image_url",
            image_url: { url: `data:${options.image.mediaType};base64,${options.image.data}` },
          },
          { type: "text", text: options.prompt },
        ],
      },
    ];
    const response = await this.chat("vision", messages, options.maxTokens);
    const choice = response.choices?.[0];
    return {
      text: choice?.message?.content ?? "",
      usage: usageOf(response),
      stopReason: stopOf(choice?.finish_reason),
    };
  }

  private async chat(
    role: AiModelRole,
    messages: ChatMessage[],
    maxTokens = 1024,
    tools?: unknown[],
    jsonSchema?: AiJsonSchema,
  ): Promise<ChatResponse> {
    const model = this.settings.models[role];
    if (!this.isEnabled() || !model) {
      throw new ServiceUnavailableException("AI features are not configured");
    }
    const response = await this.fetchImpl(`${this.settings.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(this.settings.apiKey ? { Authorization: `Bearer ${this.settings.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        ...(tools && tools.length > 0 ? { tools } : {}),
        // No "strict" flag: Ollama enforces the schema without it, and a server
        // with a strict mode may refuse keywords it does not support (maxLength).
        ...(jsonSchema
          ? {
              response_format: {
                type: "json_schema",
                json_schema: { name: jsonSchema.name, schema: jsonSchema.schema },
              },
            }
          : {}),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new Error(`AI server answered ${response.status}${detail ? `: ${detail}` : ""}`);
    }
    const body = (await response.json()) as ChatResponse;
    // A reply with no choice is a failure, not an empty answer: passing it on
    // as "" would store a blank chat reply or a card with nothing in it.
    if (!body.choices?.length) {
      const detail = body.error?.message?.slice(0, 300);
      throw new Error(`AI server answered with no choices${detail ? `: ${detail}` : ""}`);
    }
    return body;
  }
}

function usageOf(response: ChatResponse): AiUsage {
  return {
    ...zeroUsage(),
    inputTokens: response.usage?.prompt_tokens ?? 0,
    outputTokens: response.usage?.completion_tokens ?? 0,
  };
}

function stopOf(finishReason: string | null | undefined): AiStopReason {
  return finishReason === "length" ? "truncated" : "complete";
}

/** Tool arguments arrive as a JSON string; a model that writes broken JSON gets an empty object. */
function parseArguments(raw: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
