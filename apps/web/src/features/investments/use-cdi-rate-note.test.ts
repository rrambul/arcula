import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useCdiRateNote } from "./use-cdi-rate-note";

describe("useCdiRateNote", () => {
  it("says nothing for a rate the Banco Central published now", () => {
    const { result } = renderHook(() => useCdiRateNote({ rateDate: "01/06/2026", isLive: true }));
    expect(result.current).toBeNull();
  });

  it("says the built-in rate is an estimate", () => {
    const { result } = renderHook(() => useCdiRateNote({ rateDate: "fallback", isLive: false }));
    expect(result.current).toMatch(/built-in estimate, not today's\.$/);
  });

  it("dates a stale rate and says it may not be today's", () => {
    const { result } = renderHook(() => useCdiRateNote({ rateDate: "01/06/2026", isLive: false }));
    expect(result.current).toMatch(/could not be reached just now/);
    expect(result.current).toMatch(/published Jun 1, 2026\), which may not be today's\.$/);
  });

  it("shows the raw date when it does not parse", () => {
    const { result } = renderHook(() => useCdiRateNote({ rateDate: "2026-06-01", isLive: false }));
    expect(result.current).toMatch(/published 2026-06-01\)/);
  });
});
