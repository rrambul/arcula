import { AiStatusController } from "./ai-status.controller";

describe("AiStatusController", () => {
  it("reports the provider's info", () => {
    const info = {
      enabled: true,
      provider: "openai-compatible" as const,
      endpoint: "ollama:11434",
      local: true,
      models: { fast: "llama3.1", smart: "llama3.1", vision: null },
      vision: false,
    };
    const controller = new AiStatusController({ info: () => info } as any);
    expect(controller.status()).toBe(info);
  });
});
