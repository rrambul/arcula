import { Logger, ServiceUnavailableException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { OpenAiCompatibleAiProvider } from "./openai-compatible-ai.provider";

const BASE = {
  AI_PROVIDER: "openai-compatible",
  AI_BASE_URL: "http://ollama:11434/v1",
  AI_MODEL: "llama3.1",
};

function make(values: Record<string, string | undefined> = BASE) {
  const fetchMock = jest.fn();
  const config = { get: (k: string) => values[k] } as unknown as ConfigService;
  return { provider: new OpenAiCompatibleAiProvider(config, fetchMock), fetchMock };
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const answer = (content: string | null, extra: Record<string, unknown> = {}) =>
  reply({
    choices: [
      { message: { content, ...extra }, finish_reason: extra.tool_calls ? "tool_calls" : "stop" },
    ],
    usage: { prompt_tokens: 10, completion_tokens: 5 },
  });

const sentBody = (fetchMock: jest.Mock, call = 0) =>
  JSON.parse((fetchMock.mock.calls[call]![1] as RequestInit).body as string);

describe("OpenAiCompatibleAiProvider", () => {
  beforeEach(() => jest.spyOn(Logger.prototype, "log").mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it("is off unless configured as the provider", async () => {
    const { provider } = make({ AI_PROVIDER: "anthropic", ANTHROPIC_API_KEY: "k" });
    expect(provider.isEnabled()).toBe(false);
    expect(provider.info().enabled).toBe(false);
    await expect(provider.complete({ role: "fast", messages: [] })).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it("reports a local server with no vision", () => {
    expect(make().provider.info()).toMatchObject({
      enabled: true,
      endpoint: "ollama:11434",
      local: true,
      vision: false,
    });
  });

  it("completes with the role's model, the system prompt first, and maps usage", async () => {
    const { provider, fetchMock } = make({ ...BASE, AI_API_KEY: "secret" });
    fetchMock.mockResolvedValue(answer("Olá"));
    const result = await provider.complete({
      role: "smart",
      system: "Be brief",
      messages: [{ role: "user", content: "Hi" }],
      maxTokens: 50,
    });
    expect(result).toEqual({
      text: "Olá",
      usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheCreationTokens: 0 },
      stopReason: "complete",
    });
    expect(fetchMock.mock.calls[0]![0]).toBe("http://ollama:11434/v1/chat/completions");
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
    expect(sentBody(fetchMock)).toEqual({
      model: "llama3.1",
      max_tokens: 50,
      messages: [
        { role: "system", content: "Be brief" },
        { role: "user", content: "Hi" },
      ],
    });
  });

  it("asks the server to hold the answer to a JSON schema when one is given", async () => {
    const { provider, fetchMock } = make();
    fetchMock.mockResolvedValue(answer('{"items":[]}'));
    const schema = { type: "object", properties: { items: { type: "array" } } };
    await provider.complete({
      role: "smart",
      messages: [{ role: "user", content: "Hi" }],
      jsonSchema: { name: "list", schema },
    });
    expect(sentBody(fetchMock).response_format).toEqual({
      type: "json_schema",
      json_schema: { name: "list", schema },
    });
  });

  it("sends no Authorization header without a key, and flags a truncated reply", async () => {
    const { provider, fetchMock } = make();
    fetchMock.mockResolvedValue(
      reply({ choices: [{ message: { content: "cut" }, finish_reason: "length" }] }),
    );
    const result = await provider.complete({ role: "fast", messages: [] });
    expect(result.stopReason).toBe("truncated");
    expect(result.usage.inputTokens).toBe(0);
    const init = fetchMock.mock.calls[0]![1] as RequestInit;
    expect(init.headers).not.toHaveProperty("Authorization");
  });

  it("answers an empty text for a choice with no content", async () => {
    const { provider, fetchMock } = make();
    fetchMock.mockResolvedValue(reply({ choices: [{ message: { content: null } }] }));
    expect((await provider.complete({ role: "fast", messages: [] })).text).toBe("");
  });

  it("throws on a reply with no choice instead of passing it on as an empty answer", async () => {
    const { provider, fetchMock } = make();
    fetchMock.mockResolvedValueOnce(reply({}));
    await expect(provider.complete({ role: "fast", messages: [] })).rejects.toThrow(
      "AI server answered with no choices",
    );
    // OpenRouter reports some failures as HTTP 200 with an error body.
    fetchMock.mockResolvedValueOnce(reply({ error: { message: "Rate limit exceeded" } }));
    await expect(provider.complete({ role: "fast", messages: [] })).rejects.toThrow(
      "AI server answered with no choices: Rate limit exceeded",
    );
  });

  it("throws with the server's status and message on an error", async () => {
    const { provider, fetchMock } = make();
    fetchMock.mockResolvedValue(new Response("model not found", { status: 404 }));
    await expect(provider.complete({ role: "fast", messages: [] })).rejects.toThrow(
      "AI server answered 404: model not found",
    );
  });

  describe("completeWithTools", () => {
    const tools = [{ name: "list", description: "List", inputSchema: { type: "object" } }];

    it("runs the tool calls, feeds results back and returns the final answer", async () => {
      const { provider, fetchMock } = make();
      fetchMock
        .mockResolvedValueOnce(
          answer(null, {
            tool_calls: [
              {
                id: "c1",
                type: "function",
                function: { name: "list", arguments: '{"month":"2026-12"}' },
              },
              { id: "c2", type: "function", function: { name: "list", arguments: "not json" } },
            ],
          }),
        )
        .mockResolvedValueOnce(answer("Done"));
      const executeTool = jest
        .fn()
        .mockResolvedValueOnce("[1]")
        .mockRejectedValueOnce(new Error("boom"));

      const result = await provider.completeWithTools({
        role: "smart",
        messages: [{ role: "user", content: "?" }],
        tools,
        executeTool,
      });

      expect(result).toMatchObject({ text: "Done", stopReason: "complete" });
      expect(result.usage.inputTokens).toBe(20);
      expect(executeTool).toHaveBeenNthCalledWith(1, "list", { month: "2026-12" });
      expect(executeTool).toHaveBeenNthCalledWith(2, "list", {});
      expect(sentBody(fetchMock, 0).tools).toEqual([
        {
          type: "function",
          function: { name: "list", description: "List", parameters: { type: "object" } },
        },
      ]);
      const second = sentBody(fetchMock, 1).messages;
      expect(second.slice(-2)).toEqual([
        { role: "tool", tool_call_id: "c1", content: "[1]" },
        { role: "tool", tool_call_id: "c2", content: "Error: boom" },
      ]);
    });

    it("stops at a truncated reply without running its tool calls", async () => {
      const { provider, fetchMock } = make();
      fetchMock.mockResolvedValue(
        reply({ choices: [{ message: { content: "Now I'll" }, finish_reason: "length" }] }),
      );
      const executeTool = jest.fn();
      const result = await provider.completeWithTools({
        role: "smart",
        system: "s",
        messages: [],
        tools,
        executeTool,
      });
      expect(result.stopReason).toBe("truncated");
      expect(executeTool).not.toHaveBeenCalled();
    });

    it("reports max_iterations when the model keeps calling tools", async () => {
      const { provider, fetchMock } = make();
      fetchMock.mockImplementation(() =>
        Promise.resolve(
          answer("still going", {
            tool_calls: [
              { id: "c", type: "function", function: { name: "list", arguments: "[]" } },
            ],
          }),
        ),
      );
      const result = await provider.completeWithTools({
        role: "smart",
        messages: [],
        tools: [],
        executeTool: jest.fn().mockResolvedValue("ok"),
        maxIterations: 2,
      });
      expect(result).toMatchObject({ text: "still going", stopReason: "max_iterations" });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(sentBody(fetchMock)).not.toHaveProperty("tools");
    });
  });

  describe("completeWithImage", () => {
    it("refuses without a vision model", async () => {
      const { provider } = make();
      await expect(
        provider.completeWithImage({
          role: "vision",
          prompt: "p",
          image: { data: "aGk=", mediaType: "image/png" },
        }),
      ).rejects.toThrow("No vision model is configured");
    });

    it("sends the image as a data URL to the vision model", async () => {
      const { provider, fetchMock } = make({ ...BASE, AI_MODEL_VISION: "llava" });
      fetchMock.mockResolvedValue(answer('{"total": 10}'));
      const result = await provider.completeWithImage({
        role: "vision",
        system: "Read receipts",
        prompt: "Extract",
        image: { data: "aGk=", mediaType: "image/png" },
      });
      expect(result.text).toBe('{"total": 10}');
      const body = sentBody(fetchMock);
      expect(body.model).toBe("llava");
      expect(body.messages[1].content[0]).toEqual({
        type: "image_url",
        image_url: { url: "data:image/png;base64,aGk=" },
      });
    });
  });
});
