import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  useDismissedReminders,
  useGuideNudgesEnabled,
  useSeenChangelog,
  useSeenGuides,
} from "./prefs";

// AsyncStorage is globally mocked in vitest.setup.ts to resolve null on getItem,
// so every hook falls back to its documented default. Individual tests below
// override getItem to exercise the stored-value branches.

const mockGetItem = vi.mocked(AsyncStorage.getItem);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("useGuideNudgesEnabled", () => {
  it("defaults to enabled and setEnabled(false) flips it off", async () => {
    const { result } = renderHook(() => useGuideNudgesEnabled());
    expect(result.current.enabled).toBe(true);

    act(() => {
      result.current.setEnabled(false);
    });
    expect(result.current.enabled).toBe(false);
  });

  it("hydrates to disabled when storage holds 'false'", async () => {
    mockGetItem.mockResolvedValueOnce("false");
    const { result } = renderHook(() => useGuideNudgesEnabled());
    await waitFor(() => expect(result.current.enabled).toBe(false));
  });

  it("setEnabled(true) writes 'true' through to storage", () => {
    const { result } = renderHook(() => useGuideNudgesEnabled());
    act(() => result.current.setEnabled(true));
    expect(AsyncStorage.setItem).toHaveBeenCalledWith("arcula.guideNudgesEnabled", "true");
  });
});

describe("useSeenGuides", () => {
  it("reports a guide as unseen until markSeen records it", () => {
    const { result } = renderHook(() => useSeenGuides());
    expect(result.current.hasSeen("import")).toBe(false);

    act(() => {
      result.current.markSeen("import");
    });
    expect(result.current.hasSeen("import")).toBe(true);
  });

  it("hydrates the seen set from a stored JSON array", async () => {
    mockGetItem.mockResolvedValueOnce(JSON.stringify(["budgets", "goals"]));
    const { result } = renderHook(() => useSeenGuides());
    await waitFor(() => expect(result.current.hasSeen("budgets")).toBe(true));
    expect(result.current.hasSeen("goals")).toBe(true);
  });

  it("ignores malformed stored JSON without throwing", async () => {
    mockGetItem.mockResolvedValueOnce("{not json");
    const { result } = renderHook(() => useSeenGuides());
    await waitFor(() => expect(result.current).toBeTruthy());
    expect(result.current.hasSeen("budgets")).toBe(false);
  });

  it("ignores stored JSON that is not an array", async () => {
    mockGetItem.mockResolvedValueOnce(JSON.stringify({ budgets: true }));
    const { result } = renderHook(() => useSeenGuides());
    await waitFor(() => expect(result.current).toBeTruthy());
    expect(result.current.hasSeen("budgets")).toBe(false);
  });

  it("does not re-persist when marking an already-seen guide", () => {
    const { result } = renderHook(() => useSeenGuides());
    act(() => result.current.markSeen("import"));
    vi.mocked(AsyncStorage.setItem).mockClear();
    act(() => result.current.markSeen("import"));
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });
});

describe("useDismissedReminders", () => {
  it("dismiss(id) marks a single id and dismissAll marks several", () => {
    const { result } = renderHook(() => useDismissedReminders());
    expect(result.current.isDismissed("bill-1")).toBe(false);

    act(() => {
      result.current.dismiss("bill-1");
    });
    expect(result.current.isDismissed("bill-1")).toBe(true);

    act(() => {
      result.current.dismissAll(["card-2", "goal-3"]);
    });
    expect(result.current.isDismissed("card-2")).toBe(true);
    expect(result.current.isDismissed("goal-3")).toBe(true);
  });

  it("hydrates dismissed ids from a stored JSON array", async () => {
    mockGetItem.mockResolvedValueOnce(JSON.stringify(["bill-9"]));
    const { result } = renderHook(() => useDismissedReminders());
    await waitFor(() => expect(result.current.isDismissed("bill-9")).toBe(true));
  });

  it("ignores malformed stored JSON without throwing", async () => {
    mockGetItem.mockResolvedValueOnce("][bad");
    const { result } = renderHook(() => useDismissedReminders());
    await waitFor(() => expect(result.current).toBeTruthy());
    expect(result.current.isDismissed("bill-9")).toBe(false);
  });
});

describe("useSeenChangelog", () => {
  it("flags unseen when nothing is stored, then markSeen clears it", async () => {
    const { result } = renderHook(() => useSeenChangelog("0.2.38-beta.1"));

    // The mount effect resolves AsyncStorage (null) before hasUnseen can be true.
    await waitFor(() => expect(result.current.hasUnseen).toBe(true));

    act(() => {
      result.current.markSeen();
    });
    expect(result.current.hasUnseen).toBe(false);
  });

  it("is not unseen when the stored version matches the current one", async () => {
    mockGetItem.mockResolvedValueOnce("0.2.40-beta.1");
    const { result } = renderHook(() => useSeenChangelog("0.2.40-beta.1"));
    await waitFor(() => expect(result.current.lastSeen).toBe("0.2.40-beta.1"));
    expect(result.current.hasUnseen).toBe(false);
  });

  it("never flags unseen when there is no current version", async () => {
    const { result } = renderHook(() => useSeenChangelog(undefined));
    await waitFor(() => expect(result.current.lastSeen).toBeNull());
    expect(result.current.hasUnseen).toBe(false);

    // markSeen is a no-op without a current version.
    act(() => result.current.markSeen());
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  });
});
