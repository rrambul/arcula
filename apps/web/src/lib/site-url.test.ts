import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";

// SITE_URL is computed at module-eval time from NEXT_PUBLIC_SITE_URL, so each
// case resets the module registry and re-imports with a different env.
describe("SITE_URL", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("falls back to the local dev server when NEXT_PUBLIC_SITE_URL is unset", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", undefined);
    const { SITE_URL } = await import("./site-url");
    expect(SITE_URL).toBe("http://localhost:3000");
  });

  it("uses NEXT_PUBLIC_SITE_URL when provided and strips trailing slashes", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://custom.example.com///");
    const { SITE_URL } = await import("./site-url");
    expect(SITE_URL).toBe("https://custom.example.com");
  });

  it("leaves a slash-free override untouched", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://app.arcula.dev");
    const { SITE_URL } = await import("./site-url");
    expect(SITE_URL).toBe("https://app.arcula.dev");
  });
});
