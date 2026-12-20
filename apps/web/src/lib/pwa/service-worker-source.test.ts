import { describe, it, expect, vi } from "vitest";
import { DATA_CACHE, serviceWorkerSource } from "./service-worker-source";

const ORIGIN = "https://money.home.test";

/** Runs the generated worker against a fake `self` and returns its fetch handler. */
function loadWorker(source: string) {
  const listeners = new Map<string, (event: unknown) => void>();
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const cache = { match: vi.fn(), put: vi.fn(), add: vi.fn() };
  const caches = { open: vi.fn(() => Promise.resolve(cache)), keys: vi.fn(), delete: vi.fn() };
  const fetch = vi.fn(() => Promise.resolve(new Response("ok")));
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- runs the generated worker against fakes
  new Function("self", "caches", "fetch", source)(self, caches, fetch);

  /** True when the worker answers the request itself (and so may cache it). */
  return (path: string, init: { method?: string; mode?: string } = {}) => {
    const respondWith = vi.fn((response: Promise<unknown>) => {
      void response.catch(() => undefined);
    });
    listeners.get("fetch")!({
      request: {
        url: `${ORIGIN}${path}`,
        method: init.method ?? "GET",
        mode: init.mode ?? "cors",
        headers: new Headers(),
      },
      respondWith,
    });
    return respondWith.mock.calls.length > 0;
  };
}

describe("serviceWorkerSource", () => {
  const source = serviceWorkerSource("1.2.3");

  it("names the shell cache after the version, so a release installs a new worker", () => {
    expect(source).toContain('const SHELL = "arcula-shell-1.2.3";');
    expect(serviceWorkerSource("1.2.4")).not.toBe(source);
  });

  it("keeps API answers in the shared data cache and waits for the user", () => {
    expect(source).toContain(`const DATA = "${DATA_CACHE}";`);
    expect(source).not.toContain("self.skipWaiting();\n  });\n});");
    expect(source).toContain('if (event.data === "SKIP_WAITING") self.skipWaiting();');
  });

  it.each([
    ["/api/auth/me"],
    ["/api/auth/sessions"],
    ["/api/admin/users"],
    ["/api/admin/invites"],
    ["/api/profile/export"],
  ])("never answers (or caches) %s", (path) => {
    const handles = loadWorker(source);
    expect(handles(path)).toBe(false);
  });

  it.each([["/update-password?token=secret"], ["/invite/one-time-token"]])(
    "never keeps the page %s, whose address carries a token",
    (path) => {
      const handles = loadWorker(source);
      expect(handles(path, { mode: "navigate" })).toBe(false);
    },
  );

  it("still serves the user's own data and pages network first", () => {
    const handles = loadWorker(source);
    expect(handles("/api/transactions?month=2026-12")).toBe(true);
    expect(handles("/api/profile")).toBe(true);
    expect(handles("/settings", { mode: "navigate" })).toBe(true);
    expect(handles("/_next/static/chunk.js")).toBe(true);
  });

  it("leaves writes alone", () => {
    const handles = loadWorker(source);
    expect(handles("/api/transactions", { method: "POST" })).toBe(false);
  });

  it("is valid JavaScript", () => {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- parses the generated worker without running it
    expect(() => new Function(source)).not.toThrow();
  });
});
