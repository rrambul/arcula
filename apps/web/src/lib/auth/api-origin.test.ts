import { describe, it, expect, vi, afterEach } from "vitest";

async function load() {
  vi.resetModules();
  return (await import("./api-origin")).API_INTERNAL_URL;
}

afterEach(() => vi.unstubAllEnvs());

describe("API_INTERNAL_URL", () => {
  it("defaults to the API on this machine", async () => {
    vi.stubEnv("API_INTERNAL_URL", "");
    expect(await load()).toBe("http://localhost:3001");
  });

  it("takes the configured origin without trailing slashes", async () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:3001//");
    expect(await load()).toBe("http://api:3001");
  });
});
