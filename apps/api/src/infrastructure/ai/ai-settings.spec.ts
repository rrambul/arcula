import { ANTHROPIC_DEFAULT_MODELS, describeAi, isLocalHost, readAiSettings } from "./ai-settings";

const env = (values: Record<string, string>) => (key: string) => values[key];

describe("readAiSettings", () => {
  it("is off without AI_PROVIDER, even with a key", () => {
    expect(readAiSettings(env({ ANTHROPIC_API_KEY: "k" })).provider).toBeNull();
    expect(readAiSettings(env({ AI_PROVIDER: "something-else" })).provider).toBeNull();
  });

  it("needs a key for Anthropic, and defaults its models", () => {
    expect(readAiSettings(env({ AI_PROVIDER: "anthropic" })).provider).toBeNull();
    const settings = readAiSettings(env({ AI_PROVIDER: " Anthropic ", AI_API_KEY: "k" }));
    expect(settings).toEqual({
      provider: "anthropic",
      baseUrl: "https://api.anthropic.com",
      apiKey: "k",
      models: ANTHROPIC_DEFAULT_MODELS,
    });
  });

  it("needs a base URL and a model for an OpenAI-compatible server", () => {
    expect(
      readAiSettings(env({ AI_PROVIDER: "openai-compatible", AI_MODEL: "llama3.1" })).provider,
    ).toBeNull();
    expect(
      readAiSettings(
        env({ AI_PROVIDER: "openai-compatible", AI_BASE_URL: "http://ollama:11434/v1" }),
      ).provider,
    ).toBeNull();
  });

  it("uses AI_MODEL for every text role and turns vision on only with its own model", () => {
    const settings = readAiSettings(
      env({
        AI_PROVIDER: "openai-compatible",
        AI_BASE_URL: "http://ollama:11434/v1/",
        AI_MODEL: "llama3.1",
        AI_MODEL_SMART: "qwen2.5:14b",
      }),
    );
    expect(settings).toEqual({
      provider: "openai-compatible",
      baseUrl: "http://ollama:11434/v1",
      apiKey: null,
      models: { fast: "llama3.1", smart: "qwen2.5:14b", vision: null },
    });
  });
});

describe("isLocalHost", () => {
  it.each([
    "localhost",
    "127.0.0.1",
    "::1",
    "[::1]",
    "10.0.0.5",
    "172.20.1.1",
    "192.168.1.20",
    "ollama",
    "nas.local",
    "host.docker.internal",
    "box.lan",
    "fd12:3456::1",
    "fe80::1",
  ])("%s is local", (host) => expect(isLocalHost(host)).toBe(true));

  it.each(["api.openai.com", "openrouter.ai", "8.8.8.8", "172.32.0.1", "2001:db8::1"])(
    "%s is not local",
    (host) => expect(isLocalHost(host)).toBe(false),
  );
});

describe("describeAi", () => {
  it("reports an off install", () => {
    const info = describeAi(readAiSettings(env({})));
    expect(info).toMatchObject({ enabled: false, provider: null, endpoint: null, vision: false });
  });

  it("reports a local server and its models", () => {
    const info = describeAi(
      readAiSettings(
        env({
          AI_PROVIDER: "openai-compatible",
          AI_BASE_URL: "http://192.168.1.9:11434/v1",
          AI_MODEL: "llama3.1",
          AI_MODEL_VISION: "llava",
        }),
      ),
    );
    expect(info).toEqual({
      enabled: true,
      provider: "openai-compatible",
      endpoint: "192.168.1.9:11434",
      local: true,
      models: { fast: "llama3.1", smart: "llama3.1", vision: "llava" },
      vision: true,
    });
  });
});
