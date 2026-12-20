import { describe, it, expect, vi, beforeEach } from "vitest";
import { apiClient } from "./api-client";
import { ApiError } from "./api-error";

vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(() => ({
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "test-token" } },
      }),
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
    },
  })),
}));

const mockHeaders = { get: () => null };
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("apiClient.get", () => {
  it("sends GET request with auth header", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve([{ id: "1" }]),
    });

    const result = await apiClient.get("/transactions");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3001/api/transactions",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer test-token",
          "Content-Type": "application/json",
        }),
      }),
    );
    expect(result).toEqual([{ id: "1" }]);
  });

  it("throws ApiError on non-ok response", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
      headers: mockHeaders,
      json: () => Promise.resolve({ message: "Not found" }),
    });

    await expect(apiClient.get("/missing")).rejects.toThrow("Not found");
    await expect(apiClient.get("/missing")).rejects.toBeInstanceOf(ApiError);
  });

  it("throws generic ApiError when response body is not JSON", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      headers: mockHeaders,
      json: () => Promise.reject(new Error("parse error")),
    });

    await expect(apiClient.get("/error")).rejects.toThrow("HTTP 500");
  });
});

describe("apiClient.get with token fallback", () => {
  it("falls back to getUser when session has no token", async () => {
    const { createClient } = await import("@/lib/supabase/client");
    const mockGetSession = vi
      .fn()
      .mockResolvedValueOnce({ data: { session: null } })
      .mockResolvedValueOnce({ data: { session: { access_token: "refreshed-token" } } });
    const mockGetUser = vi.fn().mockResolvedValue({ data: { user: { id: "u-1" } } });

    vi.mocked(createClient).mockReturnValue({
      auth: { getSession: mockGetSession, getUser: mockGetUser },
    } as any);

    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    await apiClient.get("/test");

    expect(mockGetUser).toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer refreshed-token" }),
      }),
    );
  });

  it("sends request without Authorization when no token at all", async () => {
    const { createClient } = await import("@/lib/supabase/client");
    vi.mocked(createClient).mockReturnValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as any);

    mockFetch.mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });
    await apiClient.get("/test");

    const callHeaders = mockFetch.mock.calls[0]![1]!.headers;
    expect(callHeaders.Authorization).toBeUndefined();
  });

  it("handles array message in error response", async () => {
    const { createClient } = await import("@/lib/supabase/client");
    vi.mocked(createClient).mockReturnValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "tok" } } }),
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as any);

    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      headers: mockHeaders,
      json: () => Promise.resolve({ message: ["field1 error", "field2 error"] }),
    });

    await expect(apiClient.get("/bad")).rejects.toThrow("field1 error, field2 error");
  });
});

describe("apiClient.post", () => {
  it("sends POST request with body", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: "2" }),
    });

    const body = { title: "Test", amount: 100 };
    await apiClient.post("/transactions", body);

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3001/api/transactions",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
  });
});

describe("apiClient.patch", () => {
  it("sends PATCH request with body", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ id: "1", title: "Updated" }),
    });

    await apiClient.patch("/transactions/1", { title: "Updated" });

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3001/api/transactions/1",
      expect.objectContaining({ method: "PATCH" }),
    );
  });
});

describe("apiClient.delete", () => {
  it("sends DELETE request", async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await apiClient.delete("/transactions/1");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://localhost:3001/api/transactions/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("throws ApiError on non-ok response", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 403,
      headers: mockHeaders,
      json: () => Promise.resolve({ message: "Forbidden" }),
    });

    await expect(apiClient.delete("/transactions/1")).rejects.toThrow("Forbidden");
    await expect(apiClient.delete("/transactions/1")).rejects.toBeInstanceOf(ApiError);
  });
});
