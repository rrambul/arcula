import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import posthog from "posthog-js";
import { initAnalytics, track, identifyUser, isAnalyticsEnabled } from "./analytics";

vi.mock("posthog-js", () => ({
  default: {
    init: vi.fn(),
    capture: vi.fn(),
    identify: vi.fn(),
    reset: vi.fn(),
    opt_in_capturing: vi.fn(),
  },
}));

describe("analytics", () => {
  beforeEach(() => vi.clearAllMocks());

  it("stays dormant and no-ops when no PostHog key is configured", () => {
    initAnalytics();
    expect(isAnalyticsEnabled()).toBe(false);
    expect(posthog.init).not.toHaveBeenCalled();

    // Helpers must be safe to call even when uninitialized.
    expect(() => track("transaction_created", { type: "EXPENSE" })).not.toThrow();
    expect(() => identifyUser("user-1")).not.toThrow();
    expect(posthog.capture).not.toHaveBeenCalled();
    expect(posthog.identify).not.toHaveBeenCalled();
  });
});

// The module keeps `enabled` in closure state, so the enabled-path cases reset
// the registry and re-import with a key set, sharing a fresh posthog mock.
describe("analytics (enabled with a PostHog key)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_KEY", "phc_test_key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it("initializes PostHog, honors prior consent, and forwards every helper", async () => {
    window.localStorage.setItem("arcula-cookie-consent", "1");
    const ph = (await import("posthog-js")).default;
    const a = await import("./analytics");

    a.initAnalytics();
    expect(a.isAnalyticsEnabled()).toBe(true);
    // PostHog is imported on demand, so init lands once the import resolves.
    await vi.waitFor(() => expect(ph.init).toHaveBeenCalled());
    expect(ph.init).toHaveBeenCalledWith(
      "phc_test_key",
      expect.objectContaining({ opt_out_capturing_by_default: true, respect_dnt: true }),
    );
    // Stored consent opts the visitor back in.
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(1);

    // A second init is a no-op once enabled.
    a.initAnalytics();
    expect(ph.init).toHaveBeenCalledTimes(1);

    a.track("transaction_created", { type: "EXPENSE" });
    expect(ph.capture).toHaveBeenCalledWith("transaction_created", { type: "EXPENSE" });

    // Identified by id only — no email or other PII.
    a.identifyUser("user-1");
    expect(ph.identify).toHaveBeenCalledWith("user-1");
    expect(vi.mocked(ph.identify).mock.calls[0]).toHaveLength(1);

    a.capturePageview("/dashboard");
    expect(ph.capture).toHaveBeenCalledWith("$pageview", {
      $current_url: `${window.location.origin}/dashboard`,
      $pathname: "/dashboard",
    });

    // A query string never reaches PostHog, even if a caller passes one.
    a.capturePageview("/chat?ask=how+much+do+I+owe");
    expect(ph.capture).toHaveBeenLastCalledWith("$pageview", {
      $current_url: `${window.location.origin}/chat`,
      $pathname: "/chat",
    });

    a.grantAnalyticsConsent();
    expect(ph.opt_in_capturing).toHaveBeenCalledTimes(2);

    a.resetAnalytics();
    expect(ph.reset).toHaveBeenCalledTimes(1);
  });

  it("initializes without opting in when no prior consent is stored", async () => {
    const ph = (await import("posthog-js")).default;
    const a = await import("./analytics");
    a.initAnalytics();
    await vi.waitFor(() => expect(ph.init).toHaveBeenCalledTimes(1));
    expect(ph.opt_in_capturing).not.toHaveBeenCalled();
  });

  it("replays calls made while PostHog was still loading, after init", async () => {
    const ph = (await import("posthog-js")).default;
    const a = await import("./analytics");

    a.initAnalytics();
    a.identifyUser("user-1");
    a.capturePageview("/transactions");
    expect(ph.identify).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(ph.identify).toHaveBeenCalledWith("user-1"));
    expect(ph.capture).toHaveBeenCalledWith(
      "$pageview",
      expect.objectContaining({ $pathname: "/transactions" }),
    );
    expect(vi.mocked(ph.init).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(ph.identify).mock.invocationCallOrder[0]!,
    );
  });

  it("still enables analytics when reading stored consent throws", async () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage denied");
    });
    const a = await import("./analytics");
    expect(() => a.initAnalytics()).not.toThrow();
    expect(a.isAnalyticsEnabled()).toBe(true);
    getItem.mockRestore();
  });
});
