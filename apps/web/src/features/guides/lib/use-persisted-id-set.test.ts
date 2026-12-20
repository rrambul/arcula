import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createPersistedIdSet, usePersistedIdSet } from "./use-persisted-id-set";

const KEY = "test:ids";
const store = createPersistedIdSet(KEY);
const otherStore = createPersistedIdSet("test:other");

describe("usePersistedIdSet", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts empty and hydrates after mount", () => {
    const { result } = renderHook(() => usePersistedIdSet(store));
    expect(result.current.hydrated).toBe(true);
    expect(result.current.has("a")).toBe(false);
  });

  it("reads ids already in localStorage, skipping non-strings", () => {
    window.localStorage.setItem(KEY, JSON.stringify(["a", 1, null, "b"]));
    const { result } = renderHook(() => usePersistedIdSet(store));
    expect(result.current.has("a")).toBe(true);
    expect(result.current.has("b")).toBe(true);
  });

  it("treats bad JSON as an empty set", () => {
    window.localStorage.setItem(KEY, "{not json");
    expect(renderHook(() => usePersistedIdSet(store)).result.current.has("a")).toBe(false);
  });

  it("treats a non-array as an empty set", () => {
    window.localStorage.setItem(KEY, JSON.stringify({ a: true }));
    expect(renderHook(() => usePersistedIdSet(store)).result.current.has("a")).toBe(false);
  });

  it("adds an id and writes it to the storage key", () => {
    const { result } = renderHook(() => usePersistedIdSet(store));
    act(() => result.current.add("a"));

    expect(result.current.has("a")).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual(["a"]);
  });

  it("syncs other instances in the same tab", () => {
    const first = renderHook(() => usePersistedIdSet(store));
    const second = renderHook(() => usePersistedIdSet(store));

    act(() => first.result.current.add("a"));

    expect(second.result.current.has("a")).toBe(true);
  });

  it("leaves the set untouched when the id is already in it", () => {
    const { result } = renderHook(() => usePersistedIdSet(store));
    act(() => result.current.add("a"));
    const before = store.getState().value;

    act(() => result.current.add("a"));

    expect(store.getState().value).toBe(before);
    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual(["a"]);
  });

  it("keeps ids stored before an add that runs ahead of hydration", () => {
    window.localStorage.setItem(KEY, JSON.stringify(["stored"]));

    act(() => {
      store.getState().hydrate();
    });
    const { result } = renderHook(() => usePersistedIdSet(store));
    act(() => result.current.add("new"));

    expect(JSON.parse(window.localStorage.getItem(KEY)!)).toEqual(["stored", "new"]);
  });

  it("picks up writes from other tabs through the storage event", () => {
    const { result } = renderHook(() => usePersistedIdSet(store));

    act(() => {
      window.localStorage.setItem(KEY, JSON.stringify(["from-other-tab"]));
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });

    expect(result.current.has("from-other-tab")).toBe(true);
  });

  it("keeps sets under different keys apart", () => {
    const one = renderHook(() => usePersistedIdSet(store));
    const other = renderHook(() => usePersistedIdSet(otherStore));

    act(() => one.result.current.add("a"));

    expect(other.result.current.has("a")).toBe(false);
    expect(window.localStorage.getItem("test:other")).toBeNull();
  });

  it("still updates in memory when localStorage throws", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const { result } = renderHook(() => usePersistedIdSet(store));

    act(() => result.current.add("a"));

    expect(result.current.has("a")).toBe(true);
    setItem.mockRestore();
  });
});
