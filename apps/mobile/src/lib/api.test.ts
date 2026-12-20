import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: { auth: { getSession: vi.fn() } } }));
import { supabase } from "./supabase";
import { apiClient } from "./api";

const getSession = vi.mocked(supabase.auth.getSession);
const fetchMock = vi.fn();

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

beforeEach(() => {
  vi.clearAllMocks();
  getSession.mockResolvedValue({ data: { session: { access_token: "tok" } } } as never);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiClient", () => {
  it("GET prefixes /api, attaches the bearer token, and returns JSON", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: "1" }));
    const result = await apiClient.get("/profile");
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3001/api/profile", {
      headers: { "Content-Type": "application/json", Authorization: "Bearer tok" },
    });
    expect(result).toEqual({ id: "1" });
  });

  it("omits Authorization when there is no session", async () => {
    getSession.mockResolvedValue({ data: { session: null } } as never);
    fetchMock.mockResolvedValue(jsonResponse([]));
    await apiClient.get("/x");
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:3001/api/x", {
      headers: { "Content-Type": "application/json" },
    });
  });

  it("POST and PATCH send a JSON body", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));
    await apiClient.post("/funds", { name: "X" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/api/funds",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "X" }) }),
    );

    await apiClient.patch("/funds/1", { name: "Y" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3001/api/funds/1",
      expect.objectContaining({ method: "PATCH", body: JSON.stringify({ name: "Y" }) }),
    );
  });

  it("throws the server message on failure", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "Bad request" }, false, 400));
    await expect(apiClient.get("/x")).rejects.toThrow("Bad request");
  });

  it("joins array validation messages", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: ["a", "b"] }, false, 400));
    await expect(apiClient.get("/x")).rejects.toThrow("a, b");
  });

  it("DELETE resolves on ok and throws on failure", async () => {
    fetchMock.mockResolvedValue(jsonResponse(undefined));
    await expect(apiClient.delete("/x/1")).resolves.toBeUndefined();

    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await expect(apiClient.delete("/x/1")).rejects.toThrow();
  });
});
