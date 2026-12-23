import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  jsonResponse,
  makeAuthSession,
  makeAuthUser,
  restoreWebLocks,
  stubWebLocks,
} from "@/test-utils";
import { ApiError } from "@/lib/api-error";
import { DATA_CACHE } from "@/lib/pwa/service-worker-source";
import {
  clearSession,
  getAccessToken,
  getUser,
  isSessionKnown,
  refreshSession,
  resetSessionForTests,
  setSession,
  subscribe,
  withRefreshLock,
} from "./session";

/** A BroadcastChannel that records what it posts and lets a test play another tab. */
class FakeChannel {
  static instances: FakeChannel[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  posted: unknown[] = [];
  closed = false;
  constructor(public readonly name: string) {
    FakeChannel.instances.push(this);
  }
  postMessage(data: unknown) {
    this.posted.push(data);
  }
  close() {
    this.closed = true;
  }
  /** A message from another tab of the same browser. */
  receive(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

const mockFetch = vi.fn<typeof fetch>();
let lockRequest: ReturnType<typeof stubWebLocks>;
// The service worker's data cache (session.ts is loaded by vitest.setup.ts, so
// its import of data-cache cannot be mocked here; the Cache API can).
const deleteCache = vi.fn<(name: string) => Promise<boolean>>(() => Promise.resolve(true));

beforeEach(() => {
  FakeChannel.instances = [];
  vi.stubGlobal("fetch", mockFetch);
  vi.stubGlobal("caches", { delete: deleteCache });
  vi.stubGlobal("BroadcastChannel", FakeChannel);
  lockRequest = stubWebLocks();
});

afterEach(() => {
  deleteCache.mockClear();
  resetSessionForTests();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  mockFetch.mockReset();
  restoreWebLocks();
});

describe("setSession", () => {
  it("keeps the user, marks the session known and tells every subscriber", () => {
    const listener = vi.fn();
    const unsubscribe = subscribe(listener);
    expect(getUser()).toBeNull();
    expect(isSessionKnown()).toBe(false);

    setSession(makeAuthSession({ user: makeAuthUser({ id: "u1" }) }));

    expect(getUser()).toEqual(makeAuthUser({ id: "u1" }));
    expect(isSessionKnown()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    setSession(makeAuthSession());
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe("refreshSession", () => {
  it("trades the refresh cookie for a session and keeps it", async () => {
    const session = makeAuthSession({ accessToken: "fresh" });
    mockFetch.mockResolvedValue(jsonResponse(session));

    await expect(refreshSession()).resolves.toEqual(session);

    expect(mockFetch).toHaveBeenCalledWith("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
    });
    expect(getUser()).toEqual(session.user);
    await expect(getAccessToken()).resolves.toBe("fresh");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("shares one request between callers, and sends a new one after it settled", async () => {
    let answer: (response: Response) => void = () => {};
    mockFetch.mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));

    const first = refreshSession();
    const second = refreshSession();
    expect(second).toBe(first);
    answer(jsonResponse(makeAuthSession({ accessToken: "shared" })));

    await expect(first).resolves.toMatchObject({ accessToken: "shared" });
    await expect(second).resolves.toMatchObject({ accessToken: "shared" });
    expect(mockFetch).toHaveBeenCalledTimes(1);

    mockFetch.mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "next" })));
    await expect(refreshSession()).resolves.toMatchObject({ accessToken: "next" });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("holds a Web Lock across tabs while it refreshes", async () => {
    mockFetch.mockResolvedValue(jsonResponse(makeAuthSession()));

    await refreshSession();

    expect(lockRequest).toHaveBeenCalledWith("arcula-auth-refresh", expect.any(Function));
  });

  it("still refreshes in a browser without Web Locks", async () => {
    vi.stubGlobal("navigator", {});
    mockFetch.mockResolvedValue(jsonResponse(makeAuthSession({ accessToken: "no-lock" })));

    await expect(refreshSession()).resolves.toMatchObject({ accessToken: "no-lock" });
    expect(lockRequest).not.toHaveBeenCalled();
  });

  it("on 401, knows that nobody is signed in and tells subscribers a user left", async () => {
    setSession(makeAuthSession());
    const listener = vi.fn();
    subscribe(listener);
    mockFetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));

    await expect(refreshSession()).resolves.toBeNull();

    expect(getUser()).toBeNull();
    expect(isSessionKnown()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("on 401, empties the offline copy of the ended session's data", async () => {
    setSession(makeAuthSession());
    mockFetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));

    await refreshSession();

    expect(deleteCache).toHaveBeenCalledTimes(1);
    expect(deleteCache).toHaveBeenCalledWith(DATA_CACHE);
  });

  it("keeps the offline data on a refresh that works or fails for another reason", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(makeAuthSession()));
    await refreshSession();
    mockFetch.mockResolvedValueOnce(jsonResponse({ message: "Slow down" }, 429));
    await refreshSession().catch(() => undefined);

    expect(deleteCache).not.toHaveBeenCalled();
  });

  it("on the first 401 of a page load, marks the session known without a notice", async () => {
    const listener = vi.fn();
    subscribe(listener);
    mockFetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));

    await refreshSession();

    expect(isSessionKnown()).toBe(true);
    expect(listener).not.toHaveBeenCalled();
  });

  it("throws an ApiError at once on a 4xx other than 401, keeps the session unknown and can retry", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse({ message: "Slow down" }, 429, { "x-request-id": "req-1" }),
    );

    const error = await refreshSession().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 429, message: "Slow down", requestId: "req-1" });
    expect(isSessionKnown()).toBe(false);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    mockFetch.mockResolvedValueOnce(jsonResponse(makeAuthSession()));
    await expect(refreshSession()).resolves.not.toBeNull();
  });
});

describe("refreshSession on a busy or unreachable server", () => {
  const busy = () =>
    jsonResponse({ message: "The server is busy. Try again in a moment." }, 503, {
      "x-request-id": "req-busy",
    });
  const race = () =>
    jsonResponse({ message: "Refreshed by another request.", code: "REFRESH_RACE" }, 401);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
  });

  /** Starts a refresh and plays every backoff wait to its end. */
  async function refreshThroughRetries(): Promise<unknown> {
    const pending = refreshSession().catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    return pending;
  }

  it("retries a 503 after a short wait and keeps the session it then gets", async () => {
    mockFetch
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "after-retry" })));

    const pending = refreshSession();
    await vi.advanceTimersByTimeAsync(499);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(pending).resolves.toMatchObject({ accessToken: "after-retry" });
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(getUser()).not.toBeNull();
  });

  it("waits longer before each retry", async () => {
    mockFetch.mockResolvedValue(busy());

    void refreshSession().catch(() => undefined);
    await vi.advanceTimersByTimeAsync(500);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1_499);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it("retries a network error", async () => {
    mockFetch
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "back-online" })));

    await expect(refreshThroughRetries()).resolves.toMatchObject({ accessToken: "back-online" });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("after the last retry throws the server's error and signs nobody out", async () => {
    setSession(makeAuthSession({ user: makeAuthUser({ id: "u1" }), expiresIn: 0 }));
    const listener = vi.fn();
    subscribe(listener);
    mockFetch.mockImplementation(() => Promise.resolve(busy()));

    const error = await refreshThroughRetries();

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 503, requestId: "req-busy" });
    expect(mockFetch).toHaveBeenCalledTimes(4);
    expect(getUser()).toMatchObject({ id: "u1" });
    expect(listener).not.toHaveBeenCalled();
    expect(deleteCache).not.toHaveBeenCalled();
    expect(FakeChannel.instances[0]!.posted).toEqual([]);
  });

  it("after the last retry of a network error throws it and signs nobody out", async () => {
    setSession(makeAuthSession({ user: makeAuthUser({ id: "u1" }), expiresIn: 0 }));
    const offline = new TypeError("Failed to fetch");
    mockFetch.mockRejectedValue(offline);

    await expect(refreshThroughRetries()).resolves.toBe(offline);
    expect(getUser()).toMatchObject({ id: "u1" });
    expect(deleteCache).not.toHaveBeenCalled();
  });

  it("on a page load leaves the session unknown, not signed out, when the server stays busy", async () => {
    mockFetch.mockImplementation(() => Promise.resolve(busy()));

    await refreshThroughRetries();

    expect(isSessionKnown()).toBe(false);
  });

  it("retries every kind of 5xx", async () => {
    mockFetch
      .mockResolvedValueOnce(new Response("<html>Bad gateway</html>", { status: 502 }))
      .mockResolvedValueOnce(jsonResponse({ message: "Internal server error" }, 500))
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "third" })));

    await expect(refreshThroughRetries()).resolves.toMatchObject({ accessToken: "third" });
  });

  it("retries a refresh that lost a race, since the browser then holds the newer cookie", async () => {
    setSession(makeAuthSession({ expiresIn: 0 }));
    const listener = vi.fn();
    subscribe(listener);
    mockFetch
      .mockResolvedValueOnce(race())
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "newer" })));

    await expect(refreshThroughRetries()).resolves.toMatchObject({ accessToken: "newer" });
    expect(deleteCache).not.toHaveBeenCalled();
    // Only the new session's notice: the user never looked signed out.
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getUser()).not.toBeNull();
  });

  it("throws, without signing out, when every retry loses the race", async () => {
    setSession(makeAuthSession({ user: makeAuthUser({ id: "u1" }), expiresIn: 0 }));
    mockFetch.mockImplementation(() => Promise.resolve(race()));

    const error = await refreshThroughRetries();

    expect(error).toMatchObject({ statusCode: 401, code: "REFRESH_RACE" });
    expect(getUser()).toMatchObject({ id: "u1" });
    expect(deleteCache).not.toHaveBeenCalled();
  });

  it("signs out at once, without a retry, on a 401 that ends the session", async () => {
    setSession(makeAuthSession());
    mockFetch.mockResolvedValue(
      jsonResponse({ message: "Your session has ended.", code: "SIGNED_OUT" }, 401),
    );

    await expect(refreshSession()).resolves.toBeNull();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(getUser()).toBeNull();
    expect(deleteCache).toHaveBeenCalledWith(DATA_CACHE);
  });

  it("keeps the Web Lock through the retries, so no other tab sends the cookie meanwhile", async () => {
    mockFetch.mockResolvedValueOnce(busy()).mockResolvedValueOnce(jsonResponse(makeAuthSession()));

    await refreshThroughRetries();

    expect(lockRequest).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("shares the retrying request with every caller", async () => {
    mockFetch
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "shared" })));

    const first = refreshSession();
    const second = refreshSession();
    await vi.runAllTimersAsync();

    await expect(first).resolves.toMatchObject({ accessToken: "shared" });
    await expect(second).resolves.toMatchObject({ accessToken: "shared" });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});

describe("withRefreshLock", () => {
  it("runs the work under the refresh's Web Lock and returns its result", async () => {
    const work = vi.fn(() => Promise.resolve("done"));

    await expect(withRefreshLock(work)).resolves.toBe("done");

    expect(lockRequest).toHaveBeenCalledWith("arcula-auth-refresh", work);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("waits for a refresh in flight before it runs", async () => {
    // A lock that queues requests one after the other, as the browser does.
    let tail = Promise.resolve<unknown>(undefined);
    lockRequest.mockImplementation((_name: string, callback: () => unknown) => {
      const run = tail.then(callback);
      tail = run.catch(() => undefined);
      return run;
    });
    let answer: (response: Response) => void = () => {};
    mockFetch.mockReturnValueOnce(new Promise<Response>((resolve) => (answer = resolve)));
    let userWhenRun: unknown = "not run";

    const refreshing = refreshSession();
    const signingOut = withRefreshLock(() => {
      userWhenRun = getUser();
      return Promise.resolve();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(userWhenRun).toBe("not run");

    answer(jsonResponse(makeAuthSession({ user: makeAuthUser({ id: "refreshed" }) })));
    await Promise.all([refreshing, signingOut]);

    // It ran only once the refresh had stored its session.
    expect(userWhenRun).toMatchObject({ id: "refreshed" });
  });

  it("runs the work at once in a browser without Web Locks", async () => {
    vi.stubGlobal("navigator", {});

    await expect(withRefreshLock(() => Promise.resolve(7))).resolves.toBe(7);
    expect(lockRequest).not.toHaveBeenCalled();
  });
});

describe("getAccessToken", () => {
  it("returns the cached token until 30 s before it expires, then refreshes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
    setSession(makeAuthSession({ accessToken: "first", expiresIn: 60 }));

    vi.setSystemTime(new Date("2026-12-20T12:00:29Z"));
    await expect(getAccessToken()).resolves.toBe("first");
    expect(mockFetch).not.toHaveBeenCalled();

    vi.setSystemTime(new Date("2026-12-20T12:00:31Z"));
    mockFetch.mockResolvedValue(jsonResponse(makeAuthSession({ accessToken: "second" })));
    await expect(getAccessToken()).resolves.toBe("second");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("asks the server when there is no token yet, and is null when signed out", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));

    await expect(getAccessToken()).resolves.toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe("clearSession", () => {
  it("forgets the session and tells the other tabs", async () => {
    setSession(makeAuthSession());
    const listener = vi.fn();
    subscribe(listener);

    clearSession();

    expect(getUser()).toBeNull();
    expect(isSessionKnown()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    const [channel] = FakeChannel.instances;
    expect(FakeChannel.instances).toHaveLength(1);
    expect(channel!.name).toBe("arcula-auth");
    expect(channel!.posted).toEqual(["signed-out"]);

    // The token went with it: the next call has to ask the server.
    mockFetch.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));
    await expect(getAccessToken()).resolves.toBeNull();
  });

  it("works where BroadcastChannel does not exist", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    setSession(makeAuthSession());

    expect(() => clearSession()).not.toThrow();
    expect(getUser()).toBeNull();
  });
});

describe("another tab", () => {
  it("signing out clears this tab's session too", () => {
    setSession(makeAuthSession());
    const listener = vi.fn();
    subscribe(listener);

    FakeChannel.instances[0]!.receive("signed-out");

    expect(getUser()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("sending anything else changes nothing", () => {
    setSession(makeAuthSession({ user: makeAuthUser({ id: "u1" }) }));

    FakeChannel.instances[0]!.receive("hello");

    expect(getUser()).toMatchObject({ id: "u1" });
  });
});

describe("resetSessionForTests", () => {
  it("goes back to a fresh page load and closes the channel", () => {
    const listener = vi.fn();
    subscribe(listener);
    setSession(makeAuthSession());
    listener.mockClear();

    resetSessionForTests();

    expect(getUser()).toBeNull();
    expect(isSessionKnown()).toBe(false);
    expect(FakeChannel.instances[0]!.closed).toBe(true);
    setSession(makeAuthSession());
    expect(listener).not.toHaveBeenCalled();
    expect(FakeChannel.instances).toHaveLength(2);
  });
});
