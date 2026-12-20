import { ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Anthropic from "@anthropic-ai/sdk";
import { AnthropicAiProvider } from "./anthropic-ai.provider";

jest.mock("@anthropic-ai/sdk");

const MockAnthropic = Anthropic as unknown as jest.Mock;
const mockCreate = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  MockAnthropic.mockImplementation(() => ({ messages: { create: mockCreate } }));
});

/** The admin picked Anthropic; each test adds the rest. */
function providerWith(values: Record<string, string | undefined>): AnthropicAiProvider {
  const all: Record<string, string | undefined> = { AI_PROVIDER: "anthropic", ...values };
  const config = { get: (k: string) => all[k] } as unknown as ConfigService;
  return new AnthropicAiProvider(config);
}

const okResponse = (overrides: Record<string, unknown> = {}) => ({
  content: [
    { type: "text", text: "Hello " },
    { type: "thinking", thinking: "ignored" },
    { type: "text", text: "world" },
  ],
  usage: {
    input_tokens: 10,
    output_tokens: 5,
    cache_read_input_tokens: 3,
    cache_creation_input_tokens: 2,
  },
  ...overrides,
});

describe("AnthropicAiProvider", () => {
  describe("enablement", () => {
    it("is disabled when no API key is configured", () => {
      expect(providerWith({}).isEnabled()).toBe(false);
    });

    it("is enabled when an API key is present", () => {
      expect(providerWith({ ANTHROPIC_API_KEY: "sk-test" }).isEnabled()).toBe(true);
    });

    it("stays off with a key but no AI_PROVIDER: nothing is sent until the admin chooses", () => {
      expect(
        providerWith({ AI_PROVIDER: undefined, ANTHROPIC_API_KEY: "sk-test" }).isEnabled(),
      ).toBe(false);
    });

    it("reports the provider, its host and models, and that data leaves the server", () => {
      expect(providerWith({ ANTHROPIC_API_KEY: "sk-test" }).info()).toEqual({
        enabled: true,
        provider: "anthropic",
        endpoint: "api.anthropic.com",
        local: false,
        models: {
          fast: "claude-haiku-5-5",
          smart: "claude-sonnet-5-5",
          vision: "claude-sonnet-5-5",
        },
        vision: true,
      });
      expect(providerWith({}).info().enabled).toBe(false);
    });

    it("throws ServiceUnavailable when completing while disabled", async () => {
      await expect(
        providerWith({}).complete({ role: "smart", messages: [{ role: "user", content: "hi" }] }),
      ).rejects.toThrow(ServiceUnavailableException);
    });
  });

  describe("complete", () => {
    it("joins text blocks and maps usage", async () => {
      mockCreate.mockResolvedValue(okResponse());
      const provider = providerWith({ ANTHROPIC_API_KEY: "sk-test" });
      const result = await provider.complete({
        role: "smart",
        messages: [{ role: "user", content: "hi" }],
      });
      expect(result.text).toBe("Hello world");
      expect(result.usage).toEqual({
        inputTokens: 10,
        outputTokens: 5,
        cacheReadTokens: 3,
        cacheCreationTokens: 2,
      });
    });

    it("resolves the smart role to the default Sonnet model", async () => {
      mockCreate.mockResolvedValue(okResponse());
      await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).complete({
        role: "smart",
        messages: [{ role: "user", content: "hi" }],
      });
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ model: "claude-sonnet-5-5" }),
      );
    });

    it("resolves the fast role to the default Haiku model", async () => {
      mockCreate.mockResolvedValue(okResponse());
      await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).complete({
        role: "fast",
        messages: [{ role: "user", content: "hi" }],
      });
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ model: "claude-haiku-5-5" }),
      );
    });

    it("honours per-role model overrides from env", async () => {
      mockCreate.mockResolvedValue(okResponse());
      await providerWith({
        ANTHROPIC_API_KEY: "sk-test",
        AI_MODEL_SMART: "claude-opus-4-8",
      }).complete({
        role: "smart",
        messages: [{ role: "user", content: "hi" }],
      });
      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({ model: "claude-opus-4-8" }),
      );
    });

    it("adds an ephemeral cache breakpoint to the system prompt by default", async () => {
      mockCreate.mockResolvedValue(okResponse());
      await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).complete({
        role: "smart",
        system: "You are helpful.",
        messages: [{ role: "user", content: "hi" }],
      });
      const arg = mockCreate.mock.calls[0]![0];
      expect(arg.system[0]).toEqual({
        type: "text",
        text: "You are helpful.",
        cache_control: { type: "ephemeral" },
      });
    });

    it("omits cache_control when cacheSystem is false", async () => {
      mockCreate.mockResolvedValue(okResponse());
      await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).complete({
        role: "smart",
        system: "You are helpful.",
        cacheSystem: false,
        messages: [{ role: "user", content: "hi" }],
      });
      const arg = mockCreate.mock.calls[0]![0];
      expect(arg.system[0].cache_control).toBeUndefined();
    });

    it("defaults missing cache usage fields to zero", async () => {
      mockCreate.mockResolvedValue(okResponse({ usage: { input_tokens: 4, output_tokens: 2 } }));
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).complete({
        role: "smart",
        messages: [{ role: "user", content: "hi" }],
      });
      expect(result.usage.cacheReadTokens).toBe(0);
      expect(result.usage.cacheCreationTokens).toBe(0);
    });
  });

  describe("completeWithTools", () => {
    const toolUseResponse = {
      stop_reason: "tool_use",
      content: [{ type: "tool_use", id: "tu1", name: "get_thing", input: { a: 1 } }],
      usage: {
        input_tokens: 8,
        output_tokens: 4,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
    };
    const finalResponse = {
      stop_reason: "end_turn",
      content: [{ type: "text", text: "The answer is 42." }],
      usage: {
        input_tokens: 6,
        output_tokens: 3,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
    };

    const opts = (executeTool: any, over: Record<string, unknown> = {}) => ({
      role: "smart" as const,
      system: "You are an assistant.",
      messages: [{ role: "user" as const, content: "What is it?" }],
      tools: [
        {
          name: "get_thing",
          description: "Get a thing",
          inputSchema: { type: "object", properties: {} },
        },
      ],
      executeTool,
      ...over,
    });

    it("maps tools to the SDK input_schema shape", async () => {
      mockCreate.mockResolvedValue(finalResponse);
      await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(opts(jest.fn()));
      const arg = mockCreate.mock.calls[0]![0];
      expect(arg.tools).toEqual([
        {
          name: "get_thing",
          description: "Get a thing",
          input_schema: { type: "object", properties: {} },
        },
      ]);
    });

    it("returns immediately when the model does not request a tool", async () => {
      mockCreate.mockResolvedValue(finalResponse);
      const exec = jest.fn();
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(
        opts(exec),
      );
      expect(result.text).toBe("The answer is 42.");
      expect(exec).not.toHaveBeenCalled();
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });

    it("runs the tool, feeds the result back, and returns the final answer", async () => {
      mockCreate.mockResolvedValueOnce(toolUseResponse).mockResolvedValueOnce(finalResponse);
      const exec = jest.fn().mockResolvedValue('{"value":42}');
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(
        opts(exec),
      );

      expect(exec).toHaveBeenCalledWith("get_thing", { a: 1 });
      expect(result.text).toBe("The answer is 42.");
      // second call includes the assistant tool_use turn + the user tool_result
      const secondMessages = mockCreate.mock.calls[1]![0].messages;
      expect(secondMessages).toHaveLength(3);
      expect(secondMessages[2]).toEqual({
        role: "user",
        content: [{ type: "tool_result", tool_use_id: "tu1", content: '{"value":42}' }],
      });
      // usage accumulates across both turns
      expect(result.usage.inputTokens).toBe(14);
    });

    it("captures tool executor errors as the tool result", async () => {
      mockCreate.mockResolvedValueOnce(toolUseResponse).mockResolvedValueOnce(finalResponse);
      const exec = jest.fn().mockRejectedValue(new Error("boom"));
      await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(opts(exec));
      const toolResult = mockCreate.mock.calls[1]![0].messages[2].content[0];
      expect(toolResult.content).toContain("boom");
    });

    it("stops at maxIterations and reports the turn as a fragment", async () => {
      mockCreate.mockResolvedValue(toolUseResponse); // always asks for a tool
      const exec = jest.fn().mockResolvedValue("{}");
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(
        opts(exec, { maxIterations: 2 }),
      );
      expect(mockCreate).toHaveBeenCalledTimes(2);
      expect(result.text).toBe("");
      expect(result.stopReason).toBe("max_iterations");
    });

    it("flags a turn cut off at the output cap instead of passing the preamble off as an answer", async () => {
      // The model started announcing a batch of writes and ran out of room; the
      // tool_use block it had begun is unusable.
      mockCreate.mockResolvedValue({
        stop_reason: "max_tokens",
        content: [
          { type: "text", text: "Now I will propose all the changes:" },
          { type: "tool_use", id: "tu9", name: "get_thing", input: {} },
        ],
        usage: {
          input_tokens: 8,
          output_tokens: 1024,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      });
      const exec = jest.fn();
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(
        opts(exec),
      );

      expect(result.stopReason).toBe("truncated");
      expect(result.text).toBe("Now I will propose all the changes:");
      // Nothing from a half-written message is executed, and the loop stops.
      expect(exec).not.toHaveBeenCalled();
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });

    it("marks a normal finish as complete", async () => {
      mockCreate.mockResolvedValue(finalResponse);
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithTools(
        opts(jest.fn()),
      );
      expect(result.stopReason).toBe("complete");
    });

    it("throws ServiceUnavailable when disabled", async () => {
      await expect(providerWith({}).completeWithTools(opts(jest.fn()))).rejects.toThrow(
        "AI features are not configured",
      );
    });
  });

  describe("completeWithImage", () => {
    const imageOpts = (over: Record<string, unknown> = {}) => ({
      role: "vision" as const,
      prompt: "Extract the total.",
      image: { data: "BASE64DATA", mediaType: "image/jpeg" as const },
      ...over,
    });

    it("sends an image block followed by the prompt to the vision model", async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: "text", text: '{"amount":42}' }],
        usage: {
          input_tokens: 9,
          output_tokens: 4,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      });
      const result = await providerWith({ ANTHROPIC_API_KEY: "sk-test" }).completeWithImage(
        imageOpts(),
      );

      expect(result.text).toBe('{"amount":42}');
      const arg = mockCreate.mock.calls[0]![0];
      expect(arg.model).toBe("claude-sonnet-5-5"); // vision default
      expect(arg.messages[0].content).toEqual([
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: "BASE64DATA" } },
        { type: "text", text: "Extract the total." },
      ]);
    });

    it("honours the AI_MODEL_VISION override", async () => {
      mockCreate.mockResolvedValue({
        content: [{ type: "text", text: "ok" }],
        usage: { input_tokens: 1, output_tokens: 1 },
      });
      await providerWith({
        ANTHROPIC_API_KEY: "sk-test",
        AI_MODEL_VISION: "claude-opus-4-8",
      }).completeWithImage(imageOpts());
      expect(mockCreate.mock.calls[0]![0].model).toBe("claude-opus-4-8");
    });

    it("throws ServiceUnavailable when disabled", async () => {
      await expect(providerWith({}).completeWithImage(imageOpts())).rejects.toThrow(
        "AI features are not configured",
      );
    });
  });
});
