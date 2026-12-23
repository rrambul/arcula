import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getUser, setSession } from "@/lib/auth/session";
import { jsonResponse, makeAuthSession, restoreWebLocks, stubWebLocks } from "@/test-utils";
import { apiClient } from "./api-client";
import { ApiError } from "./api-error";

const mockFetch = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  stubWebLocks();
  // Signed in with a fresh token: requests carry it without a refresh first.
  setSession(makeAuthSession({ accessToken: "test-token" }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  mockFetch.mockReset();
  restoreWebLocks();
});

const init = (call = 0) => mockFetch.mock.calls[call]![1]!;
const headers = (call = 0) => init(call).headers as Record<string, string>;

describe("apiClient.get", () => {
  it("calls the API on this origin with the access token", async () => {
    mockFetch.mockResolvedValue(jsonResponse([{ id: "1" }]));

    const result = await apiClient.get("/transactions");

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/transactions",
      expect.objectContaining({
        credentials: "same-origin",
        headers: expect.objectContaining({
          Authorization: "Bearer test-token",
          "Content-Type": "application/json",
        }),
      }),
    );
    expect(result).toEqual([{ id: "1" }]);
  });

  it("throws ApiError on non-ok response, with the request id", async () => {
    mockFetch.mockImplementation(async () =>
      jsonResponse({ message: "Not found" }, 404, { "x-request-id": "req-9" }),
    );

    await expect(apiClient.get("/missing")).rejects.toThrow("Not found");
    const error = await apiClient.get("/missing").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 404, requestId: "req-9", isNotFound: true });
  });

  it("throws generic ApiError when response body is not JSON", async () => {
    mockFetch.mockResolvedValue(new Response("<html>oops</html>", { status: 500 }));

    await expect(apiClient.get("/error")).rejects.toThrow("HTTP 500");
  });

  it("joins an array message in the error", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse({ message: ["field1 error", "field2 error"], errors: { a: ["x"] } }, 400),
    );

    const error = await apiClient.get("/bad").catch((e: unknown) => e);
    expect(error).toMatchObject({ message: "field1 error, field2 error", isValidation: true });
  });
});

describe("apiClient tokens", () => {
  it("refreshes first when there is no token yet, then sends the new one", async () => {
    setSession(makeAuthSession({ accessToken: "old", expiresIn: 0 }));
    mockFetch
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "refreshed-token" })))
      .mockResolvedValueOnce(jsonResponse({}));

    await apiClient.get("/test");

    expect(mockFetch.mock.calls[0]![0]).toBe("/api/auth/refresh");
    expect(mockFetch.mock.calls[1]![0]).toBe("/api/test");
    expect(headers(1).Authorization).toBe("Bearer refreshed-token");
  });

  it("sends the request without Authorization when nobody is signed in", async () => {
    setSession(makeAuthSession({ expiresIn: 0 }));
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse({}));

    await apiClient.get("/test");

    expect(headers(1).Authorization).toBeUndefined();
  });

  it("refreshes once and retries when the token expired on the way", async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "new-token" })))
      .mockResolvedValueOnce(jsonResponse({ ok: 1 }));

    await expect(apiClient.get("/test")).resolves.toEqual({ ok: 1 });

    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(mockFetch.mock.calls[1]![0]).toBe("/api/auth/refresh");
    expect(headers(2).Authorization).toBe("Bearer new-token");
  });

  it("gives up with the 401 when the refresh says the session ended", async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401));

    const error = await apiClient.get("/test").catch((e: unknown) => e);

    expect(error).toMatchObject({ statusCode: 401, isUnauthorized: true });
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});

describe("apiClient when the refresh meets a busy server", () => {
  const busy = () => jsonResponse({ message: "The server is busy. Try again in a moment." }, 503);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("waits out a 503 on the refresh, then sends the request with the new token", async () => {
    setSession(makeAuthSession({ accessToken: "old", expiresIn: 0 }));
    mockFetch
      .mockResolvedValueOnce(busy())
      .mockResolvedValueOnce(jsonResponse(makeAuthSession({ accessToken: "after-retry" })))
      .mockResolvedValueOnce(jsonResponse({ ok: 1 }));

    const pending = apiClient.get("/test");
    await vi.runAllTimersAsync();

    await expect(pending).resolves.toEqual({ ok: 1 });
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      "/api/auth/refresh",
      "/api/auth/refresh",
      "/api/test",
    ]);
    expect(headers(2).Authorization).toBe("Bearer after-retry");
  });

  it("fails the request with the 503, and keeps the user signed in, when the server stays busy", async () => {
    setSession(makeAuthSession({ accessToken: "old", expiresIn: 0 }));
    mockFetch.mockImplementation(() => Promise.resolve(busy()));

    const pending = apiClient.get("/test").catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    const error = await pending;

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ statusCode: 503, isUnauthorized: false });
    expect(getUser()).not.toBeNull();
    // Only refresh attempts: the request itself never went out without a token.
    expect(mockFetch.mock.calls.every(([url]) => url === "/api/auth/refresh")).toBe(true);
  });

  it("fails the next request at once, with no new refresh, while the failed one cools down", async () => {
    setSession(makeAuthSession({ accessToken: "old", expiresIn: 0 }));
    mockFetch.mockImplementation(() => Promise.resolve(busy()));
    const first = apiClient.get("/test").catch((e: unknown) => e);
    await vi.runAllTimersAsync();
    await first;
    mockFetch.mockClear();

    // A React Query retry a second later: it must not start a new round of refreshes.
    const second = await apiClient.get("/test").catch((e: unknown) => e);

    expect(second).toMatchObject({ statusCode: 503 });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(getUser()).not.toBeNull();
  });

  it("keeps the user signed in when the refresh after a 401 fails on the network", async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse({ message: "Unauthorized" }, 401))
      .mockRejectedValue(new TypeError("Failed to fetch"));

    const pending = apiClient.get("/test").catch((e: unknown) => e);
    await vi.runAllTimersAsync();

    await expect(pending).resolves.toBeInstanceOf(TypeError);
    expect(getUser()).not.toBeNull();
  });
});

describe("apiClient.post", () => {
  it("sends POST request with body", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ id: "2" }));

    const body = { title: "Test", amount: 100 };
    await apiClient.post("/transactions", body);

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/transactions",
      expect.objectContaining({ method: "POST", body: JSON.stringify(body) }),
    );
  });
});

describe("apiClient.patch", () => {
  it("sends PATCH request with body", async () => {
    mockFetch.mockResolvedValue(jsonResponse({ id: "1", title: "Updated" }));

    await apiClient.patch("/transactions/1", { title: "Updated" });

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/transactions/1",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ title: "Updated" }) }),
    );
  });
});

describe("apiClient.delete", () => {
  it("sends DELETE request", async () => {
    mockFetch.mockResolvedValue(new Response(null, { status: 204 }));

    await apiClient.delete("/transactions/1");

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/transactions/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("throws ApiError on non-ok response", async () => {
    mockFetch.mockImplementation(async () => jsonResponse({ message: "Forbidden" }, 403));

    await expect(apiClient.delete("/transactions/1")).rejects.toThrow("Forbidden");
    await expect(apiClient.delete("/transactions/1")).rejects.toBeInstanceOf(ApiError);
  });
});
