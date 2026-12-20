import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { clearLocalUserData, AI_CACHE_PREFIX, USER_DATA_PREFIX } from "./clear-user-data";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("clearLocalUserData", () => {
  it("empties the query cache and drops every persisted AI result", () => {
    const client = new QueryClient();
    client.setQueryData(["summary", "2026-06"], { income: 1 });
    localStorage.setItem(`${AI_CACHE_PREFIX}u1:insights:2026-06:en`, "{}");
    localStorage.setItem(`${AI_CACHE_PREFIX}u1:cashflow:2026-06:pt-BR`, "{}");

    clearLocalUserData(client);

    expect(client.getQueryData(["summary", "2026-06"])).toBeUndefined();
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(localStorage.getItem(`${AI_CACHE_PREFIX}u1:insights:2026-06:en`)).toBeNull();
    expect(localStorage.getItem(`${AI_CACHE_PREFIX}u1:cashflow:2026-06:pt-BR`)).toBeNull();
  });

  it("drops a stored money figure, like the projection's starting amount", () => {
    localStorage.setItem(`${USER_DATA_PREFIX}projection:initial-amount`, "25000");

    clearLocalUserData(new QueryClient());

    expect(localStorage.getItem(`${USER_DATA_PREFIX}projection:initial-amount`)).toBeNull();
  });

  it("leaves UI preferences and unrelated keys alone", () => {
    localStorage.setItem("arcula:installments:view", "grid");
    localStorage.setItem("arcula:guides:seen", "[]");
    localStorage.setItem("arcula-cookie-consent", "1");
    localStorage.setItem("something-else", "x");
    localStorage.setItem(`${AI_CACHE_PREFIX}u1:insights:2026-06:en`, "{}");

    clearLocalUserData(new QueryClient());

    expect(localStorage.getItem("arcula:installments:view")).toBe("grid");
    expect(localStorage.getItem("arcula:guides:seen")).toBe("[]");
    expect(localStorage.getItem("arcula-cookie-consent")).toBe("1");
    expect(localStorage.getItem("something-else")).toBe("x");
    expect(localStorage.length).toBe(4);
  });

  it("still clears the query cache when localStorage is unavailable", () => {
    const client = new QueryClient();
    client.setQueryData(["profile"], { id: "u1" });
    vi.spyOn(Storage.prototype, "key").mockImplementation(() => {
      throw new Error("storage denied");
    });

    expect(() => clearLocalUserData(client)).not.toThrow();
    expect(client.getQueryData(["profile"])).toBeUndefined();
  });
});
