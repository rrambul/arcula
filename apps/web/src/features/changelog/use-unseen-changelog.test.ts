import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useUnseenChangelog, LATEST_CHANGELOG_VERSION } from "./use-unseen-changelog";

const STORAGE_KEY = "arcula:changelog:last-seen-version";

describe("useUnseenChangelog", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it("flags the newest release as unseen when nothing has been recorded", () => {
    const { result } = renderHook(() => useUnseenChangelog());
    expect(result.current.hasUnseen).toBe(true);
  });

  it("treats the newest release as seen once it has been recorded", () => {
    localStorage.setItem(STORAGE_KEY, LATEST_CHANGELOG_VERSION!);
    const { result } = renderHook(() => useUnseenChangelog());
    expect(result.current.hasUnseen).toBe(false);
  });

  it("still flags unseen when only an older version was recorded", () => {
    localStorage.setItem(STORAGE_KEY, "0.0.1");
    const { result } = renderHook(() => useUnseenChangelog());
    expect(result.current.hasUnseen).toBe(true);
  });

  it("markSeen persists the newest version and clears the flag", () => {
    const { result } = renderHook(() => useUnseenChangelog());
    expect(result.current.hasUnseen).toBe(true);

    act(() => result.current.markSeen());

    expect(result.current.hasUnseen).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(LATEST_CHANGELOG_VERSION);
  });

  it("syncs other mounted instances in the same tab when one marks seen", () => {
    const reader = renderHook(() => useUnseenChangelog());
    const writer = renderHook(() => useUnseenChangelog());
    expect(reader.result.current.hasUnseen).toBe(true);

    act(() => writer.result.current.markSeen());

    expect(reader.result.current.hasUnseen).toBe(false);
  });
});
