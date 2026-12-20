import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSeenGuides } from "./use-seen-guides";

describe("useSeenGuides", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("reports nothing seen initially", () => {
    const { result } = renderHook(() => useSeenGuides());
    expect(result.current.hasSeen("transactions")).toBe(false);
  });

  it("marks a guide seen and reflects it in hasSeen", () => {
    const { result } = renderHook(() => useSeenGuides());

    act(() => result.current.markSeen("transactions"));

    expect(result.current.hasSeen("transactions")).toBe(true);
    expect(result.current.hasSeen("investments")).toBe(false);
  });

  it("persists seen guides across mounts", () => {
    const first = renderHook(() => useSeenGuides());
    act(() => first.result.current.markSeen("investments"));

    const second = renderHook(() => useSeenGuides());
    expect(second.result.current.hasSeen("investments")).toBe(true);
  });

  it("persists to the arcula:guides:seen localStorage key", () => {
    const { result } = renderHook(() => useSeenGuides());
    act(() => result.current.markSeen("transactions"));

    const raw = window.localStorage.getItem("arcula:guides:seen");
    expect(JSON.parse(raw!)).toContain("transactions");
  });

  it("accumulates multiple seen guides", () => {
    const { result } = renderHook(() => useSeenGuides());
    act(() => result.current.markSeen("transactions"));
    act(() => result.current.markSeen("investments"));

    expect(result.current.hasSeen("transactions")).toBe(true);
    expect(result.current.hasSeen("investments")).toBe(true);
  });
});
