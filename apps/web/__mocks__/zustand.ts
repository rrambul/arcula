// Resets every zustand store to its initial state after each test, so state
// one test sets (a picked month, a seen guide) never leaks into the next.
// Activated by `vi.mock("zustand")` in vitest.setup.ts. Pattern from the
// zustand testing guide.
import { act } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import type * as Zustand from "zustand";

export * from "zustand";

const { create: actualCreate, createStore: actualCreateStore } =
  await vi.importActual<typeof Zustand>("zustand");

const storeResetFns = new Set<() => void>();

const createUncurried = <T>(stateCreator: Zustand.StateCreator<T>) => {
  const store = actualCreate(stateCreator);
  const initialState = store.getInitialState();
  storeResetFns.add(() => store.setState(initialState, true));
  return store;
};

export const create = (<T>(stateCreator: Zustand.StateCreator<T>) =>
  typeof stateCreator === "function"
    ? createUncurried(stateCreator)
    : createUncurried) as typeof Zustand.create;

const createStoreUncurried = <T>(stateCreator: Zustand.StateCreator<T>) => {
  const store = actualCreateStore(stateCreator);
  const initialState = store.getInitialState();
  storeResetFns.add(() => store.setState(initialState, true));
  return store;
};

export const createStore = (<T>(stateCreator: Zustand.StateCreator<T>) =>
  typeof stateCreator === "function"
    ? createStoreUncurried(stateCreator)
    : createStoreUncurried) as typeof Zustand.createStore;

afterEach(() => {
  act(() => {
    storeResetFns.forEach((reset) => reset());
  });
});
