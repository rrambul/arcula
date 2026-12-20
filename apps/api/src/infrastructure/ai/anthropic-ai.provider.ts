import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Anthropic from "@anthropic-ai/sdk";
import {
  type IAiProvider,
  type AiCompleteOptions,
  type AiCompletionResult,
  type AiCompleteWithToolsOptions,
  type AiCompleteWithImageOptions,
  type AiModelRole,
  type AiProviderInfo,
  type AiUsage,
} from "./ai-provider.interface";
import {
  ANTHROPIC_DEFAULT_MODELS,
  describeAi,
  readAiSettings,
  type AiSettings,
} from "./ai-settings";

@Injectable()
export class AnthropicAiProvider implements IAiProvider {
  private readonly logger = new Logger(AnthropicAiProvider.name);
  private readonly client: Anthropic | null;
  private readonly models: Record<AiModelRole, string>;
  private readonly settings: AiSettings;

  constructor(config: ConfigService) {
    this.settings = readAiSettings((key) => config.get<string>(key));
    const apiKey = this.settings.provider === "anthropic" ? this.settings.apiKey : null;
    this.client = apiKey ? new Anthropic({ apiKey }) : null;
    this.models = {
      fast: this.settings.models.fast ?? ANTHROPIC_DEFAULT_MODELS.fast,
      smart: this.settings.models.smart ?? ANTHROPIC_DEFAULT_MODELS.smart,
      vision: this.settings.models.vision ?? ANTHROPIC_DEFAULT_MODELS.vision,
    };
    if (!this.client) {
      this.logger.log("AI is off: set AI_PROVIDER (and its settings) to turn it on");
    }
  }

  isEnabled(): boolean {
    return this.client !== null;
  }

  info(): AiProviderInfo {
    return describeAi(this.client ? this.settings : { ...this.settings, provider: null });
  }

  async complete(options: AiCompleteOptions): Promise<AiCompletionResult> {
    if (!this.client) {
      throw new ServiceUnavailableException("AI features are not configured");
    }

    const model = this.models[options.role];
    const cacheSystem = options.cacheSystem ?? true;

    const system = options.system
      ? [
          {
            type: "text" as const,
            text: options.system,
            ...(cacheSystem ? { cache_control: { type: "ephemeral" as const } } : {}),
          },
        ]
      : undefined;

    const response = await this.client.messages.create({
      model,
      max_tokens: options.maxTokens ?? 1024,
      ...(system ? { system } : {}),
      messages: options.messages.map((m) => ({ role: m.role, content: m.content })),
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    return {
      text,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheCreationTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
      stopReason: response.stop_reason === "max_tokens" ? "truncated" : "complete",
    };
  }

  async completeWithTools(options: AiCompleteWithToolsOptions): Promise<AiCompletionResult> {
    if (!this.client) {
      throw new ServiceUnavailableException("AI features are not configured");
    }

    const model = this.models[options.role];
    const cacheSystem = options.cacheSystem ?? true;
    const maxIterations = options.maxIterations ?? 6;

    const system = options.system
      ? [
          {
            type: "text" as const,
            text: options.system,
            ...(cacheSystem ? { cache_control: { type: "ephemeral" as const } } : {}),
          },
        ]
      : undefined;

    const tools: Anthropic.Tool[] = options.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
    }));

    const messages: Anthropic.MessageParam[] = options.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const usage: AiUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    };
    let lastText = "";

    for (let i = 0; i < maxIterations; i++) {
      const response = await this.client.messages.create({
        model,
        max_tokens: options.maxTokens ?? 1024,
        ...(system ? { system } : {}),
        tools,
        messages,
      });

      usage.inputTokens += response.usage.input_tokens;
      usage.outputTokens += response.usage.output_tokens;
      usage.cacheReadTokens += response.usage.cache_read_input_tokens ?? 0;
      usage.cacheCreationTokens += response.usage.cache_creation_input_tokens ?? 0;

      lastText = response.content
        .filter((block): block is Anthropic.TextBlock => block.type === "text")
        .map((block) => block.text)
        .join("");

      // Hitting the output cap mid-message is not an answer. It usually happens
      // exactly as the model starts emitting a batch of tool calls, so the text
      // is a dangling preamble ("now I'll do X:") and any tool_use block in the
      // response may be half-written — executing those would act on truncated
      // input. Report the fragment instead of passing it off as a final answer.
      if (response.stop_reason === "max_tokens") {
        return { text: lastText, usage, stopReason: "truncated" };
      }

      if (response.stop_reason !== "tool_use") {
        return { text: lastText, usage, stopReason: "complete" };
      }

      const toolUses = response.content.filter(
        (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
      );

      messages.push({ role: "assistant", content: response.content });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of toolUses) {
        let result: string;
        try {
          result = await options.executeTool(block.name, block.input as Record<string, unknown>);
        } catch (err) {
          result = `Error: ${err instanceof Error ? err.message : "tool failed"}`;
        }
        toolResults.push({ type: "tool_result", tool_use_id: block.id, content: result });
      }

      messages.push({ role: "user", content: toolResults });
    }

    // Loop exhausted with the model still calling tools — the text we have is
    // whatever it said on the way, not a conclusion.
    return { text: lastText, usage, stopReason: "max_iterations" };
  }

  async completeWithImage(options: AiCompleteWithImageOptions): Promise<AiCompletionResult> {
    if (!this.client) {
      throw new ServiceUnavailableException("AI features are not configured");
    }

    const model = this.models[options.role];
    const cacheSystem = options.cacheSystem ?? true;

    const system = options.system
      ? [
          {
            type: "text" as const,
            text: options.system,
            ...(cacheSystem ? { cache_control: { type: "ephemeral" as const } } : {}),
          },
        ]
      : undefined;

    const response = await this.client.messages.create({
      model,
      max_tokens: options.maxTokens ?? 1024,
      ...(system ? { system } : {}),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: options.image.mediaType,
                data: options.image.data,
              },
            },
            { type: "text", text: options.prompt },
          ],
        },
      ],
    });

    const text = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === "text")
      .map((block) => block.text)
      .join("");

    return {
      text,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        cacheReadTokens: response.usage.cache_read_input_tokens ?? 0,
        cacheCreationTokens: response.usage.cache_creation_input_tokens ?? 0,
      },
      stopReason: response.stop_reason === "max_tokens" ? "truncated" : "complete",
    };
  }
}
