import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { usePersistedAi, usePersistedAiBatch } from "./use-persisted-ai";
import { ApiError } from "./api-error";
import { useCurrentUserId } from "./use-current-user-id";
import { createQueryWrapper } from "@/test-utils";
import { useUiStore } from "@/lib/stores/ui-store";

// useLocale is globally mocked to "en" (vitest.setup.ts), so keys end in :en.
// The signed-in user is "u1", so keys are arcula:ai:u1:<feature>:<month>:en.
vi.mock("./use-current-user-id", () => ({ useCurrentUserId: vi.fn(() => "u1") }));
const mockUseCurrentUserId = vi.mocked(useCurrentUserId);

beforeEach(() => {
  vi.clearAllMocks();
  mockUseCurrentUserId.mockReturnValue("u1");
  localStorage.clear();
});

describe("usePersistedAi", () => {
  it("does not call the fetcher on mount and reports no result", () => {
    const fetcher = vi.fn();
    const { result } = renderHook(() => usePersistedAi("feat", "2026-06", fetcher), {
      wrapper: createQueryWrapper(),
    });
    expect(fetcher).not.toHaveBeenCalled();
    expect(result.current.hasResult).toBe(false);
    expect(result.current.data).toBeUndefined();
  });

  it("seeds the last result from localStorage without fetching", () => {
    localStorage.setItem("arcula:ai:u1:feat:2026-06:en", JSON.stringify({ v: 1 }));
    const fetcher = vi.fn();
    const { result } = renderHook(() => usePersistedAi<{ v: number }>("feat", "2026-06", fetcher), {
      wrapper: createQueryWrapper(),
    });
    expect(result.current.hasResult).toBe(true);
    expect(result.current.data).toEqual({ v: 1 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("generate() fetches, exposes, and persists the result for month+locale", async () => {
    const fetcher = vi.fn().mockResolvedValue({ v: 2 });
    const { result } = renderHook(() => usePersistedAi<{ v: number }>("feat", "2026-06", fetcher), {
      wrapper: createQueryWrapper(),
    });
    act(() => result.current.generate());
    await waitFor(() => expect(result.current.hasResult).toBe(true));
    expect(result.current.data).toEqual({ v: 2 });
    expect(fetcher).toHaveBeenCalledWith("en");
    expect(JSON.parse(localStorage.getItem("arcula:ai:u1:feat:2026-06:en")!)).toEqual({ v: 2 });
  });

  it("keeps results separate per month", () => {
    localStorage.setItem("arcula:ai:u1:feat:2026-05:en", JSON.stringify({ v: "may" }));
    const fetcher = vi.fn();
    const { result } = renderHook(() => usePersistedAi("feat", "2026-06", fetcher), {
      wrapper: createQueryWrapper(),
    });
    // June has no cache even though May does
    expect(result.current.hasResult).toBe(false);
  });

  describe("per-user scoping", () => {
    it("does not read another user's cached result", () => {
      localStorage.setItem("arcula:ai:u2:feat:2026-06:en", JSON.stringify({ v: "theirs" }));
      const { result } = renderHook(() => usePersistedAi("feat", "2026-06", vi.fn()), {
        wrapper: createQueryWrapper(),
      });
      expect(result.current.hasResult).toBe(false);
    });

    it("neither reads nor writes while the session is unknown", async () => {
      mockUseCurrentUserId.mockReturnValue(undefined);
      // An unscoped entry from before user scoping must not surface either.
      localStorage.setItem("arcula:ai:feat:2026-06:en", JSON.stringify({ v: "legacy" }));
      const fetcher = vi.fn().mockResolvedValue({ v: "fresh" });
      const { result } = renderHook(
        () => usePersistedAi<{ v: string }>("feat", "2026-06", fetcher),
        {
          wrapper: createQueryWrapper(),
        },
      );
      expect(result.current.hasResult).toBe(false);

      act(() => result.current.generate());
      await waitFor(() => expect(result.current.data).toEqual({ v: "fresh" }));
      const aiKeys = Object.keys(localStorage).filter((k) => k.startsWith("arcula:ai:"));
      expect(aiKeys).toEqual(["arcula:ai:feat:2026-06:en"]);
    });

    it("picks up the user's cached result once the session resolves", () => {
      localStorage.setItem("arcula:ai:u1:feat:2026-06:en", JSON.stringify({ v: "mine" }));
      mockUseCurrentUserId.mockReturnValue(undefined);
      const { result, rerender } = renderHook(
        () => usePersistedAi<{ v: string }>("feat", "2026-06", vi.fn()),
        {
          wrapper: createQueryWrapper(),
        },
      );
      expect(result.current.hasResult).toBe(false);

      mockUseCurrentUserId.mockReturnValue("u1");
      rerender();
      expect(result.current.data).toEqual({ v: "mine" });
    });
  });

  it("regenerates when the dashboard requests a monthly review", async () => {
    const fetcher = vi.fn().mockResolvedValue({ v: 3 });
    const { result } = renderHook(() => usePersistedAi<{ v: number }>("feat", "2026-06", fetcher), {
      wrapper: createQueryWrapper(),
    });
    expect(fetcher).not.toHaveBeenCalled();

    act(() => {
      useUiStore.getState().requestMonthlyReview();
    });

    await waitFor(() => expect(fetcher).toHaveBeenCalledWith("en"));
    await waitFor(() => expect(result.current.data).toEqual({ v: 3 }));
  });

  it("leaves a card that has a result alone on a 'missing' request, and regenerates it on 'all'", async () => {
    localStorage.setItem("arcula:ai:u1:feat:2026-06:en", JSON.stringify({ v: 1 }));
    const fetcher = vi.fn().mockResolvedValue({ v: 2 });
    const { result } = renderHook(() => usePersistedAi<{ v: number }>("feat", "2026-06", fetcher), {
      wrapper: createQueryWrapper(),
    });

    act(() => {
      useUiStore.getState().requestMonthlyReview("missing");
    });
    expect(fetcher).not.toHaveBeenCalled();

    act(() => {
      useUiStore.getState().requestMonthlyReview("all");
    });
    await waitFor(() => expect(result.current.data).toEqual({ v: 2 }));
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("flags a 503 as AI unavailable, and any other failure as retryable", async () => {
    const unavailable = vi.fn().mockRejectedValue(new ApiError("off", 503, null));
    const { result } = renderHook(() => usePersistedAi("feat", "2026-06", unavailable), {
      wrapper: createQueryWrapper(),
    });
    act(() => result.current.generate());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.isUnavailable).toBe(true);

    const broken = vi.fn().mockRejectedValue(new ApiError("boom", 500, null));
    const other = renderHook(() => usePersistedAi("feat2", "2026-06", broken), {
      wrapper: createQueryWrapper(),
    });
    act(() => other.result.current.generate());
    await waitFor(() => expect(other.result.current.isError).toBe(true));
    expect(other.result.current.isUnavailable).toBe(false);
  });

  it("does not regenerate on mount for a review requested before it existed", () => {
    act(() => {
      useUiStore.getState().requestMonthlyReview();
    });
    const fetcher = vi.fn().mockResolvedValue({ v: 4 });

    renderHook(() => usePersistedAi("feat", "2026-06", fetcher), { wrapper: createQueryWrapper() });

    expect(fetcher).not.toHaveBeenCalled();
  });

  describe("when localStorage misbehaves", () => {
    it("ignores a corrupt cached entry instead of blowing up the card", () => {
      localStorage.setItem("arcula:ai:u1:feat:2026-06:en", "{oops");
      const fetcher = vi.fn();

      const { result } = renderHook(() => usePersistedAi("feat", "2026-06", fetcher), {
        wrapper: createQueryWrapper(),
      });

      expect(result.current.hasResult).toBe(false);
      expect(result.current.data).toBeUndefined();
      expect(result.current.isError).toBe(false);
      expect(fetcher).not.toHaveBeenCalled();
    });

    it("overwrites the corrupt entry once the user generates again", async () => {
      localStorage.setItem("arcula:ai:u1:feat:2026-06:en", "{oops");
      const fetcher = vi.fn().mockResolvedValue({ v: "fresh" });

      const { result } = renderHook(
        () => usePersistedAi<{ v: string }>("feat", "2026-06", fetcher),
        { wrapper: createQueryWrapper() },
      );
      act(() => result.current.generate());
      await waitFor(() => expect(result.current.hasResult).toBe(true));

      expect(result.current.data).toEqual({ v: "fresh" });
      expect(JSON.parse(localStorage.getItem("arcula:ai:u1:feat:2026-06:en")!)).toEqual({
        v: "fresh",
      });
    });

    it("still shows the result when the write is rejected for quota", async () => {
      const setItem = vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
        throw new DOMException("exceeded the quota", "QuotaExceededError");
      });
      const fetcher = vi.fn().mockResolvedValue({ v: "too big" });

      try {
        const { result } = renderHook(
          () => usePersistedAi<{ v: string }>("feat", "2026-06", fetcher),
          { wrapper: createQueryWrapper() },
        );
        act(() => result.current.generate());
        await waitFor(() => expect(result.current.hasResult).toBe(true));

        expect(result.current.data).toEqual({ v: "too big" });
        expect(result.current.isError).toBe(false);
        expect(setItem).toHaveBeenCalled();
      } finally {
        setItem.mockRestore();
      }

      // Nothing was persisted, so a fresh mount starts empty rather than
      // resurrecting a half-written entry.
      expect(localStorage.getItem("arcula:ai:u1:feat:2026-06:en")).toBeNull();
    });
  });
});

describe("usePersistedAiBatch", () => {
  it("counts the features with a result and the ones generating", async () => {
    localStorage.setItem("arcula:ai:u1:a:2026-06:en", JSON.stringify({ v: 1 }));
    let resolve: (v: unknown) => void = () => {};
    const slow = vi.fn(() => new Promise((r) => (resolve = r)));
    const features = ["a", "b", "c"] as const;
    const { result } = renderHook(
      () => ({
        a: usePersistedAi("a", "2026-06", vi.fn()),
        b: usePersistedAi("b", "2026-06", slow),
        batch: usePersistedAiBatch(features, "2026-06"),
      }),
      { wrapper: createQueryWrapper() },
    );
    expect(result.current.batch).toEqual({ ready: 1, fetching: 0, total: 3 });

    act(() => result.current.b.generate());
    await waitFor(() => expect(result.current.batch.fetching).toBe(1));

    await act(async () => resolve({ v: 2 }));
    await waitFor(() => expect(result.current.batch).toEqual({ ready: 2, fetching: 0, total: 3 }));
  });
});
