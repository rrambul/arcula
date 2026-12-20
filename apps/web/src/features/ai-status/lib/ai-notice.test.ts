import { describe, it, expect } from "vitest";
import type { AiStatus } from "../api/use-ai-status";
import { destinationKey, noticeKey, shouldShowNotice } from "./ai-notice";

const status = (overrides: Partial<AiStatus> = {}): AiStatus => ({
  enabled: true,
  provider: "openai-compatible",
  endpoint: "ollama:11434",
  local: true,
  models: { fast: "llama3.1", smart: "llama3.1", vision: null },
  vision: false,
  ...overrides,
});

const storage = (values: Record<string, string> = {}) => ({
  getItem: (key: string) => values[key] ?? null,
});

describe("shouldShowNotice", () => {
  it("is false while AI is off or the user is unknown", () => {
    expect(shouldShowNotice(undefined, "u1", storage())).toBe(false);
    expect(shouldShowNotice(status({ enabled: false }), "u1", storage())).toBe(false);
    expect(shouldShowNotice(status(), undefined, storage())).toBe(false);
  });

  it("is true until the user read the notice for this provider and host", () => {
    const s = status();
    expect(shouldShowNotice(s, "u1", storage())).toBe(true);
    expect(shouldShowNotice(s, "u1", storage({ [noticeKey("u1", s)]: "1" }))).toBe(false);
    const moved = status({ provider: "anthropic", endpoint: "api.anthropic.com", local: false });
    expect(shouldShowNotice(moved, "u1", storage({ [noticeKey("u1", s)]: "1" }))).toBe(true);
  });

  it("shows the notice when storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(shouldShowNotice(status(), "u1", blocked)).toBe(true);
  });
});

describe("destinationKey", () => {
  it("tells a local server from a remote one", () => {
    expect(destinationKey(status())).toBe("noticeLocal");
    expect(destinationKey(status({ local: false }))).toBe("noticeRemote");
  });
});
