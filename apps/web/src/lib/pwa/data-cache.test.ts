import { describe, it, expect, vi, afterEach } from "vitest";
import { clearDataCache } from "./data-cache";
import { DATA_CACHE } from "./service-worker-source";

afterEach(() => vi.unstubAllGlobals());

describe("clearDataCache", () => {
  it("deletes the service worker's copy of API answers", async () => {
    const del = vi.fn(() => Promise.resolve(true));
    vi.stubGlobal("caches", { delete: del });

    await clearDataCache();

    expect(del).toHaveBeenCalledWith(DATA_CACHE);
  });

  it("does nothing where the Cache API does not exist", async () => {
    vi.stubGlobal("caches", undefined);

    await expect(clearDataCache()).resolves.toBeUndefined();
  });

  it("swallows a refusal from blocked storage", async () => {
    vi.stubGlobal("caches", { delete: vi.fn(() => Promise.reject(new Error("SecurityError"))) });

    await expect(clearDataCache()).resolves.toBeUndefined();
  });
});
