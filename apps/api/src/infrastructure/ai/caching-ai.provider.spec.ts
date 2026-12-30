import { CachingAiProvider } from "./caching-ai.provider";
import type { AiCompleteOptions, AiCompletionResult } from "./ai-provider.interface";

function makeResult(text: string): AiCompletionResult {
  return {
    text,
    usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheCreationTokens: 0 },
  };
}

const baseOptions: AiCompleteOptions = {
  role: "smart",
  system: "system prompt",
  messages: [{ role: "user", content: "snapshot-A" }],
  maxTokens: 700,
};

describe("CachingAiProvider", () => {
  let delegate: {
    isEnabled: jest.Mock;
    complete: jest.Mock;
    completeWithTools: jest.Mock;
    completeWithImage: jest.Mock;
    info: jest.Mock;
  };
  let provider: CachingAiProvider;

  beforeEach(() => {
    delegate = {
      isEnabled: jest.fn(() => true),
      info: jest.fn(() => ({ enabled: true })),
      complete: jest.fn(async () => makeResult("insight")),
      completeWithTools: jest.fn(async () => makeResult("answer")),
      completeWithImage: jest.fn(async () => makeResult("extraction")),
    };
    // The wrapper only depends on the delegate's IAiProvider surface.
    provider = new CachingAiProvider(delegate);
  });

  it("delegates isEnabled", () => {
    expect(provider.isEnabled()).toBe(true);
    delegate.isEnabled.mockReturnValue(false);
    expect(provider.isEnabled()).toBe(false);
  });

  it("returns the cached completion for identical inputs without re-calling the model", async () => {
    const first = await provider.complete(baseOptions);
    const second = await provider.complete({
      ...baseOptions,
      messages: [{ role: "user", content: "snapshot-A" }],
    });

    expect(delegate.complete).toHaveBeenCalledTimes(1);
    expect(first.text).toBe("insight");
    expect(second.text).toBe("insight");
  });

  it("reports zero token usage on a cache hit", async () => {
    await provider.complete(baseOptions);
    const cached = await provider.complete(baseOptions);

    expect(cached.usage).toEqual({
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    });
  });

  it("calls the model again when the inputs change", async () => {
    await provider.complete(baseOptions);
    await provider.complete({
      ...baseOptions,
      messages: [{ role: "user", content: "snapshot-B" }],
    });

    expect(delegate.complete).toHaveBeenCalledTimes(2);
  });

  it("keys on role and system too, not just messages", async () => {
    await provider.complete(baseOptions);
    await provider.complete({ ...baseOptions, system: "different system" });
    await provider.complete({ ...baseOptions, role: "fast" });

    expect(delegate.complete).toHaveBeenCalledTimes(3);
  });

  it("keys on the JSON schema too: a different schema is a different answer", async () => {
    await provider.complete(baseOptions);
    await provider.complete({ ...baseOptions, jsonSchema: { name: "a", schema: {} } });

    expect(delegate.complete).toHaveBeenCalledTimes(2);
  });

  it("never caches conversational tool-use (chat)", async () => {
    const opts = {
      role: "smart" as const,
      messages: [{ role: "user" as const, content: "hi" }],
      tools: [],
      executeTool: async () => "",
    };
    await provider.completeWithTools(opts);
    await provider.completeWithTools(opts);

    expect(delegate.completeWithTools).toHaveBeenCalledTimes(2);
  });

  it("never caches vision (receipt) completions", async () => {
    const opts = {
      role: "vision" as const,
      prompt: "extract",
      image: { data: "abc", mediaType: "image/jpeg" as const },
    };
    await provider.completeWithImage(opts);
    await provider.completeWithImage(opts);

    expect(delegate.completeWithImage).toHaveBeenCalledTimes(2);
  });

  /**
   * The two guards in `store()` are pure cost/memory backstops, so nothing
   * visibly breaks when they stop working — the cache just grows forever and
   * keeps serving a six-hour-old answer. Pin both.
   */
  describe("cache bounds", () => {
    const optionsFor = (i: number): AiCompleteOptions => ({
      ...baseOptions,
      messages: [{ role: "user", content: `snapshot-${i}` }],
    });

    it("still serves the oldest of exactly 500 cached completions", async () => {
      for (let i = 0; i < 500; i++) await provider.complete(optionsFor(i));

      await provider.complete(optionsFor(0));

      expect(delegate.complete).toHaveBeenCalledTimes(500);
    });

    it("evicts the oldest entry once a 501st completion is cached", async () => {
      for (let i = 0; i < 501; i++) await provider.complete(optionsFor(i));
      expect(delegate.complete).toHaveBeenCalledTimes(501);

      // The newest entry is still a hit — the cache stayed useful...
      await provider.complete(optionsFor(500));
      expect(delegate.complete).toHaveBeenCalledTimes(501);

      // ...but the first one was dropped to keep memory bounded.
      await provider.complete(optionsFor(0));
      expect(delegate.complete).toHaveBeenCalledTimes(502);
    });

    it("re-asks the model once the 6h TTL has elapsed", async () => {
      const sixHours = 1000 * 60 * 60 * 6;
      jest.useFakeTimers().setSystemTime(new Date("2026-08-26T09:00:00.000Z"));

      try {
        await provider.complete(baseOptions);

        jest.advanceTimersByTime(sixHours - 1);
        const stillFresh = await provider.complete(baseOptions);
        expect(delegate.complete).toHaveBeenCalledTimes(1);
        expect(stillFresh.usage.inputTokens).toBe(0);

        jest.advanceTimersByTime(1);
        const regenerated = await provider.complete(baseOptions);

        expect(delegate.complete).toHaveBeenCalledTimes(2);
        // A real generation, not a zero-usage replay of the expired entry.
        expect(regenerated.usage.inputTokens).toBe(10);
      } finally {
        jest.useRealTimers();
      }
    });

    it("restarts the TTL from the regenerated answer, not the original one", async () => {
      const sixHours = 1000 * 60 * 60 * 6;
      jest.useFakeTimers().setSystemTime(new Date("2026-08-26T09:00:00.000Z"));

      try {
        await provider.complete(baseOptions);
        jest.advanceTimersByTime(sixHours);
        delegate.complete.mockResolvedValueOnce(makeResult("fresher insight"));
        await provider.complete(baseOptions);

        jest.advanceTimersByTime(sixHours - 1);
        const cached = await provider.complete(baseOptions);

        expect(delegate.complete).toHaveBeenCalledTimes(2);
        expect(cached.text).toBe("fresher insight");
      } finally {
        jest.useRealTimers();
      }
    });
  });

  it("passes info through to the provider", () => {
    expect(provider.info()).toEqual({ enabled: true });
  });
});
