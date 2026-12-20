import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createPersistedValue, usePersistedValue } from "./persisted-store";

const KEY = "test:value";
const store = createPersistedValue<number>({
  key: KEY,
  initial: 1,
  parse: (raw) => {
    const n = Number(raw);
    return Number.isInteger(n) ? n : undefined;
  },
  serialize: String,
});
const flagStore = createPersistedValue<boolean>({
  key: "test:flag",
  initial: false,
  parse: (raw) => raw === "on",
  serialize: (on) => (on ? "on" : "off"),
});

describe("createPersistedValue", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("starts on the initial value before hydration", () => {
    expect(store.getState().value).toBe(1);
    expect(store.getState().hydrated).toBe(false);
  });

  it("reads the stored value after mount", () => {
    window.localStorage.setItem(KEY, "7");
    const { result } = renderHook(() => usePersistedValue(store));
    expect(result.current[0]).toBe(7);
    expect(store.getState().hydrated).toBe(true);
  });

  it("falls back to the initial value for a value parse rejects", () => {
    window.localStorage.setItem(KEY, "seven");
    const { result } = renderHook(() => usePersistedValue(store));
    expect(result.current[0]).toBe(1);
  });

  it("writes a new value and shares it with every reader", () => {
    const a = renderHook(() => usePersistedValue(store));
    const b = renderHook(() => usePersistedValue(store));

    act(() => a.result.current[1](3));

    expect(b.result.current[0]).toBe(3);
    expect(window.localStorage.getItem(KEY)).toBe("3");
  });

  it("reads storage once: a later mount keeps the in-memory value", () => {
    const first = renderHook(() => usePersistedValue(store));
    act(() => first.result.current[1](4));
    window.localStorage.setItem(KEY, "9");

    const second = renderHook(() => usePersistedValue(store));
    expect(second.result.current[0]).toBe(4);
  });

  it("follows another tab through the storage event", () => {
    const { result } = renderHook(() => usePersistedValue(store));

    act(() => {
      window.localStorage.setItem(KEY, "5");
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });

    expect(result.current[0]).toBe(5);
  });

  it("ignores storage events for other keys", () => {
    const { result } = renderHook(() => usePersistedValue(store));

    act(() => {
      window.localStorage.setItem(KEY, "5");
      window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    });

    expect(result.current[0]).toBe(1);
  });

  it("loads every persisted store together, so one store's `hydrated` covers the others", () => {
    window.localStorage.setItem("test:flag", "on");
    window.localStorage.setItem(KEY, "6");

    renderHook(() => usePersistedValue(flagStore));

    expect(flagStore.getState().value).toBe(true);
    expect(store.getState().hydrated).toBe(true);
    expect(store.getState().value).toBe(6);
  });

  it("loads a store created after the app hydrated right away", () => {
    renderHook(() => usePersistedValue(store));
    window.localStorage.setItem("test:late", "late");

    const late = createPersistedValue<string>({
      key: "test:late",
      initial: "",
      parse: (raw) => raw,
      serialize: (v) => v,
    });

    expect(late.getState().hydrated).toBe(true);
    expect(late.getState().value).toBe("late");
  });

  it("stays on the initial value when localStorage can't be read", () => {
    const getItem = vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const { result } = renderHook(() => usePersistedValue(store));
    expect(result.current[0]).toBe(1);
    getItem.mockRestore();
  });

  it("still updates in memory when localStorage can't be written", () => {
    const setItem = vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const { result } = renderHook(() => usePersistedValue(store));

    act(() => result.current[1](8));

    expect(result.current[0]).toBe(8);
    setItem.mockRestore();
  });
});
