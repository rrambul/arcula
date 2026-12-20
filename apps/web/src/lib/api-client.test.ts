import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { setSession } from "@/lib/auth/session";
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
